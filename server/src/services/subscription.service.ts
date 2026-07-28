import { parse } from 'csv-parse/sync';
import { type FilterQuery, type PipelineStage, Types } from 'mongoose';
import { Notification, Subscription, type SubscriptionDocument } from '../models';
import { AppError } from '../utils/app-error';
import { type BillingCycle, normaliseToMonthly, shiftBillingDate } from '../utils/billing';
import { toCsv } from '../utils/csv';
import { formatNPR, toPaisa } from '../utils/money';
import { emitNotification } from '../utils/realtime';
import type {
  BulkActionInput,
  CreateSubscriptionInput,
  ListSubscriptionsQuery,
  UpdateSubscriptionInput,
} from '../validators/subscription.validators';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function startOfTodayUtc(): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/** Aggregation expression: monthly-equivalent amount (paisa) for any billing cycle. */
const monthlyEquivalentExpr: Record<string, unknown> = {
  $switch: {
    branches: [
      { case: { $eq: ['$billingCycle', 'monthly'] }, then: '$amount' },
      { case: { $eq: ['$billingCycle', 'quarterly'] }, then: { $divide: ['$amount', 3] } },
      { case: { $eq: ['$billingCycle', 'yearly'] }, then: { $divide: ['$amount', 12] } },
      {
        case: { $eq: ['$billingCycle', 'custom'] },
        then: {
          $divide: [
            { $multiply: ['$amount', 365.25 / 12] },
            { $ifNull: ['$customIntervalDays', 30] },
          ],
        },
      },
    ],
    default: '$amount',
  },
};

/** Build the ownership + filter query for the list endpoint. */
function buildListFilter(
  userId: string,
  query: ListSubscriptionsQuery,
): FilterQuery<SubscriptionDocument> {
  const filter: FilterQuery<SubscriptionDocument> = { userId: new Types.ObjectId(userId) };

  filter.status = query.status ?? { $ne: 'cancelled' };
  if (query.category) filter.category = query.category;
  if (query.billingCycle) filter.billingCycle = query.billingCycle;
  if (query.search) filter.name = { $regex: escapeRegex(query.search), $options: 'i' };
  if (query.minPrice != null || query.maxPrice != null) {
    filter.amount = {
      ...(query.minPrice != null ? { $gte: toPaisa(query.minPrice) } : {}),
      ...(query.maxPrice != null ? { $lte: toPaisa(query.maxPrice) } : {}),
    };
  }
  return filter;
}

const SORT_MAP: Record<ListSubscriptionsQuery['sort'], Record<string, 1 | -1>> = {
  nextRenewal: { nextBillingDate: 1 },
  amount: { amount: -1 },
  name: { name: 1 },
  created: { createdAt: -1 },
};

export interface SubscriptionAggregates {
  activeCount: number;
  monthlyTotal: number;
  yearlyTotal: number;
}

async function computeAggregates(
  userId: string,
  query: ListSubscriptionsQuery,
): Promise<SubscriptionAggregates> {
  // Aggregates always reflect *active* subscriptions matching the non-status filters.
  const match = buildListFilter(userId, query);
  match.status = 'active';

  const pipeline: PipelineStage[] = [
    { $match: match },
    {
      $group: {
        _id: null,
        activeCount: { $sum: 1 },
        monthlyTotal: { $sum: monthlyEquivalentExpr },
      },
    },
  ];

  const [row] = await Subscription.aggregate<{ activeCount: number; monthlyTotal: number }>(
    pipeline,
  );
  const monthlyTotal = Math.round(row?.monthlyTotal ?? 0);
  return {
    activeCount: row?.activeCount ?? 0,
    monthlyTotal,
    yearlyTotal: monthlyTotal * 12,
  };
}

export async function listSubscriptions(userId: string, query: ListSubscriptionsQuery) {
  const filter = buildListFilter(userId, query);
  const skip = (query.page - 1) * query.limit;

  const [items, total, aggregates] = await Promise.all([
    Subscription.find(filter).sort(SORT_MAP[query.sort]).skip(skip).limit(query.limit),
    Subscription.countDocuments(filter),
    computeAggregates(userId, query),
  ]);

  return {
    items,
    page: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
    aggregates,
  };
}

export async function getUpcoming(userId: string, days: number) {
  const start = startOfTodayUtc();
  const end = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
  const now = Date.now();

  const subs = await Subscription.find({
    userId,
    status: 'active',
    nextBillingDate: { $gte: start, $lte: end },
  }).sort({ nextBillingDate: 1 });

  return subs.map((sub) => ({
    ...sub.toJSON(),
    daysUntil: Math.max(0, Math.ceil((sub.nextBillingDate.getTime() - now) / (24 * 60 * 60 * 1000))),
  }));
}

/** Find a subscription owned by the user, or throw 404 (never leak existence). */
async function findOwned(userId: string, id: string): Promise<SubscriptionDocument> {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(404, 'NOT_FOUND', 'Subscription not found.');
  }
  const sub = await Subscription.findOne({ _id: id, userId });
  if (!sub) {
    throw new AppError(404, 'NOT_FOUND', 'Subscription not found.');
  }
  return sub;
}

/** Amount effective at date `d`, using priceHistory (entries hold the *old* amount until changedAt). */
function amountAt(sub: SubscriptionDocument, d: Date): number {
  const past = [...sub.priceHistory].sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime());
  for (const entry of past) {
    if (d < entry.changedAt) return entry.amount;
  }
  return sub.amount;
}

/** Derive recent past charges from the cycle + priceHistory. */
function derivePaymentHistory(sub: SubscriptionDocument, maxEntries = 6) {
  const entries: Array<{ date: Date; amount: number; description: string; status: 'successful' }> =
    [];
  const cycle: BillingCycle = sub.billingCycle;
  for (let i = 1; i <= maxEntries; i += 1) {
    const date = shiftBillingDate(sub.nextBillingDate, cycle, -i, sub.customIntervalDays);
    if (sub.startedAt && date < sub.startedAt) break;
    entries.push({
      date,
      amount: amountAt(sub, date),
      description: `${sub.name}${sub.planName ? ` ${sub.planName}` : ''} — ${cycle} charge`,
      status: 'successful',
    });
  }
  return entries;
}

export async function getSubscription(userId: string, id: string) {
  const sub = await findOwned(userId, id);
  return { ...sub.toJSON(), paymentHistory: derivePaymentHistory(sub) };
}

export async function createSubscription(userId: string, input: CreateSubscriptionInput) {
  if (!input.isTrial && input.nextBillingDate < startOfTodayUtc()) {
    throw new AppError(
      400,
      'INVALID_BILLING_DATE',
      'Next billing date cannot be in the past for a non-trial subscription.',
    );
  }

  const sub = await Subscription.create({
    userId,
    serviceId: input.serviceId,
    name: input.name,
    planName: input.planName,
    amount: toPaisa(input.amount),
    currency: input.currency,
    billingCycle: input.billingCycle,
    customIntervalDays: input.customIntervalDays,
    nextBillingDate: input.nextBillingDate,
    startedAt: input.startedAt ?? new Date(),
    category: input.category,
    paymentMethod: input.paymentMethod,
    isTrial: input.isTrial ?? false,
    trialEndsAt: input.trialEndsAt,
    reminderDaysOverride: input.reminderDaysOverride,
    notes: input.notes,
    isShared: input.isShared ?? false,
    splitCount: input.splitCount ?? 1,
  });

  return sub.toJSON();
}

async function enqueuePriceIncrease(
  sub: SubscriptionDocument,
  oldAmount: number,
  newAmount: number,
): Promise<void> {
  const notification = await Notification.create({
    userId: sub.userId,
    type: 'priceIncrease',
    channel: 'inApp',
    status: 'queued',
    title: `${sub.name} price changed`,
    body: `${sub.name} increased from ${formatNPR(oldAmount)} to ${formatNPR(newAmount)} per ${sub.billingCycle} cycle.`,
    subscriptionId: sub._id,
  });
  emitNotification(notification);
}

export async function updateSubscription(
  userId: string,
  id: string,
  input: UpdateSubscriptionInput,
) {
  const sub = await findOwned(userId, id);
  const oldAmount = sub.amount;

  // Apply provided fields (amount converts to paisa; the model appends priceHistory on change).
  const { amount, ...rest } = input;
  Object.assign(sub, rest);
  if (amount != null) sub.amount = toPaisa(amount);

  await sub.save();

  if (amount != null && sub.amount > oldAmount) {
    await enqueuePriceIncrease(sub, oldAmount, sub.amount);
  }

  return sub.toJSON();
}

export async function setStatus(userId: string, id: string, status: 'active' | 'paused') {
  const sub = await findOwned(userId, id);
  sub.status = status;
  await sub.save();
  return sub.toJSON();
}

export async function deleteSubscription(userId: string, id: string, permanent: boolean) {
  const sub = await findOwned(userId, id);
  if (permanent) {
    await sub.deleteOne();
    return { deleted: true, permanent: true };
  }
  sub.status = 'cancelled';
  await sub.save();
  return { deleted: true, permanent: false };
}

export async function bulkAction(userId: string, input: BulkActionInput) {
  const ownerFilter = { _id: { $in: input.ids }, userId };
  switch (input.action) {
    case 'pause': {
      const r = await Subscription.updateMany(ownerFilter, { $set: { status: 'paused' } });
      return { matched: r.matchedCount, modified: r.modifiedCount };
    }
    case 'resume': {
      const r = await Subscription.updateMany(ownerFilter, { $set: { status: 'active' } });
      return { matched: r.matchedCount, modified: r.modifiedCount };
    }
    case 'delete': {
      const r = await Subscription.updateMany(ownerFilter, { $set: { status: 'cancelled' } });
      return { matched: r.matchedCount, modified: r.modifiedCount };
    }
    case 'changeCategory': {
      const r = await Subscription.updateMany(ownerFilter, {
        $set: { category: input.category },
      });
      return { matched: r.matchedCount, modified: r.modifiedCount };
    }
  }
}

interface ImportRow {
  name?: string;
  amount?: string;
  currency?: string;
  billingCycle?: string;
  nextBillingDate?: string;
  category?: string;
  planName?: string;
  paymentMethod?: string;
}

export interface ImportResult {
  imported: number;
  skipped: number;
  errors: Array<{ row: number; message: string }>;
}

export async function importCsv(userId: string, buffer: Buffer): Promise<ImportResult> {
  let rows: ImportRow[];
  try {
    rows = parse(buffer, { columns: true, skip_empty_lines: true, trim: true }) as ImportRow[];
  } catch {
    throw new AppError(400, 'INVALID_CSV', 'Could not parse the CSV file.');
  }

  const result: ImportResult = { imported: 0, skipped: 0, errors: [] };
  const validCycles: BillingCycle[] = ['monthly', 'quarterly', 'yearly', 'custom'];

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const rowNumber = i + 2; // + header + 1-based
    const amount = Number(row.amount);
    const cycle = (row.billingCycle ?? 'monthly').toLowerCase() as BillingCycle;
    const date = row.nextBillingDate ? new Date(row.nextBillingDate) : null;

    if (!row.name || !Number.isFinite(amount) || amount <= 0) {
      result.skipped += 1;
      result.errors.push({ row: rowNumber, message: 'Missing name or invalid amount.' });
      continue;
    }
    if (!validCycles.includes(cycle)) {
      result.skipped += 1;
      result.errors.push({ row: rowNumber, message: `Invalid billing cycle "${row.billingCycle}".` });
      continue;
    }
    if (!date || Number.isNaN(date.getTime())) {
      result.skipped += 1;
      result.errors.push({ row: rowNumber, message: 'Invalid or missing nextBillingDate.' });
      continue;
    }

    await Subscription.create({
      userId,
      name: row.name,
      planName: row.planName || undefined,
      amount: toPaisa(amount),
      currency: row.currency || 'NPR',
      billingCycle: cycle,
      customIntervalDays: cycle === 'custom' ? 30 : undefined,
      nextBillingDate: date,
      startedAt: new Date(),
      category: row.category || undefined,
      paymentMethod: row.paymentMethod || undefined,
      status: 'active',
    });
    result.imported += 1;
  }

  return result;
}

export async function exportCsv(userId: string): Promise<string> {
  const subs = await Subscription.find({ userId, status: { $ne: 'cancelled' } }).sort({
    nextBillingDate: 1,
  });

  const headers = [
    'name',
    'planName',
    'amount',
    'currency',
    'billingCycle',
    'nextBillingDate',
    'category',
    'status',
    'paymentMethod',
  ];
  const rows = subs.map((s) => [
    s.name,
    s.planName ?? '',
    (s.amount / 100).toFixed(2),
    s.currency,
    s.billingCycle,
    s.nextBillingDate.toISOString().slice(0, 10),
    s.category ?? '',
    s.status,
    s.paymentMethod ?? '',
  ]);

  return toCsv(headers, rows);
}

/** Convenience for other modules (e.g. analytics later): monthly equivalent in paisa. */
export function monthlyEquivalentPaisa(
  amount: number,
  cycle: BillingCycle,
  customIntervalDays?: number,
): number {
  return Math.round(normaliseToMonthly(amount, cycle, customIntervalDays));
}
