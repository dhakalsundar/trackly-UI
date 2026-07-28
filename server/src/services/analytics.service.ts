import { type PipelineStage, Types } from 'mongoose';
import { Category, Subscription, User } from '../models';
import { monthlyBasePaisaExpr } from '../utils/aggregation';
import { formatNPR } from '../utils/money';

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfMonthUtc(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function startOfYearUtc(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
}

function endOfMonthUtc(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 23, 59, 59, 999));
}

function addMonthsUtc(date: Date, months: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
}

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 1000) / 10; // one decimal place
}

async function getBaseCurrency(userId: string): Promise<string> {
  const user = await User.findById(userId).select('baseCurrency');
  return user?.baseCurrency ?? 'NPR';
}

function ownerMatch(userId: string): Record<string, unknown> {
  return { userId: new Types.ObjectId(userId) };
}

/** Sum of monthly-equivalent base-currency paisa over a match, plus a count. */
async function sumMonthly(
  match: Record<string, unknown>,
  base: string,
): Promise<{ total: number; count: number }> {
  const pipeline = [
    { $match: match },
    { $group: { _id: null, total: { $sum: monthlyBasePaisaExpr(base) }, count: { $sum: 1 } } },
  ] as unknown as PipelineStage[];
  const [row] = await Subscription.aggregate<{ total: number; count: number }>(pipeline);
  return { total: Math.round(row?.total ?? 0), count: row?.count ?? 0 };
}

export async function getSummary(userId: string) {
  const base = await getBaseCurrency(userId);
  const now = new Date();
  const monthStart = startOfMonthUtc(now);
  const yearStart = startOfYearUtc(now);

  const activeMatch = { ...ownerMatch(userId), status: 'active' };

  const [current, activeCount, prevMonth, prevYear] = await Promise.all([
    sumMonthly(activeMatch, base),
    Subscription.countDocuments(activeMatch),
    // "Previous period" approximation: subscriptions that already existed at the period start.
    sumMonthly({ ...activeMatch, createdAt: { $lt: monthStart } }, base),
    sumMonthly({ ...activeMatch, createdAt: { $lt: yearStart } }, base),
  ]);

  const totalThisMonth = current.total;
  const totalThisYear = current.total * 12;

  // Soonest upcoming charge.
  const next = await Subscription.findOne({
    ...activeMatch,
    nextBillingDate: { $gte: now },
  }).sort({ nextBillingDate: 1 });

  const nextCharge = next
    ? {
        subscriptionId: next.id as string,
        name: next.name,
        amount: next.amount,
        date: next.nextBillingDate,
        daysUntil: Math.max(0, Math.ceil((next.nextBillingDate.getTime() - now.getTime()) / DAY_MS)),
      }
    : null;

  return {
    totalThisMonth,
    totalThisYear,
    activeCount,
    nextCharge,
    deltas: {
      month: pct(totalThisMonth - prevMonth.total, prevMonth.total),
      year: pct(totalThisYear - prevYear.total * 12, prevYear.total * 12),
    },
  };
}

export async function getByCategory(userId: string) {
  const base = await getBaseCurrency(userId);
  const pipeline = [
    { $match: { ...ownerMatch(userId), status: 'active' } },
    {
      $group: {
        _id: { $ifNull: ['$category', 'Uncategorised'] },
        total: { $sum: monthlyBasePaisaExpr(base) },
        count: { $sum: 1 },
      },
    },
    { $sort: { total: -1 } },
  ] as unknown as PipelineStage[];

  const rows = await Subscription.aggregate<{ _id: string; total: number; count: number }>(pipeline);
  const grandTotal = rows.reduce((sum, r) => sum + r.total, 0);

  // Attach colours from the category catalog (single lookup, not a per-doc loop).
  const categories = await Category.find({
    $or: [{ userId: null }, { userId: new Types.ObjectId(userId) }],
  }).select('name color');
  const colorByName = new Map(categories.map((c) => [c.name, c.color]));

  return rows.map((r) => ({
    category: r._id,
    total: Math.round(r.total),
    count: r.count,
    percentage: pct(r.total, grandTotal),
    color: colorByName.get(r._id) ?? '#64748B',
  }));
}

export async function getTrend(userId: string, months: number) {
  const base = await getBaseCurrency(userId);
  const now = new Date();

  const buckets = Array.from({ length: months }, (_, idx) => {
    const monthDate = addMonthsUtc(startOfMonthUtc(now), -(months - 1 - idx));
    return {
      key: `m${idx}`,
      label: `${monthDate.getUTCFullYear()}-${String(monthDate.getUTCMonth() + 1).padStart(2, '0')}`,
      end: endOfMonthUtc(monthDate),
    };
  });

  const facet: Record<string, PipelineStage.FacetPipelineStage[]> = {};
  for (const bucket of buckets) {
    facet[bucket.key] = [
      { $match: { startedAt: { $lte: bucket.end }, status: 'active' } },
      {
        $group: {
          _id: { $ifNull: ['$category', 'Uncategorised'] },
          total: { $sum: monthlyBasePaisaExpr(base) },
        },
      },
    ] as unknown as PipelineStage.FacetPipelineStage[];
  }

  const pipeline = [
    { $match: ownerMatch(userId) },
    { $facet: facet },
  ] as unknown as PipelineStage[];

  const [result] = await Subscription.aggregate<Record<string, Array<{ _id: string; total: number }>>>(
    pipeline,
  );

  const categorySet = new Set<string>();
  const monthsOut = buckets.map((bucket) => {
    const rows = result?.[bucket.key] ?? [];
    const byCategory: Record<string, number> = {};
    let total = 0;
    for (const row of rows) {
      const value = Math.round(row.total);
      byCategory[row._id] = value;
      total += value;
      categorySet.add(row._id);
    }
    return { month: bucket.label, total, byCategory };
  });

  const average =
    monthsOut.length > 0
      ? Math.round(monthsOut.reduce((sum, m) => sum + m.total, 0) / monthsOut.length)
      : 0;

  return { months: monthsOut, average, categories: [...categorySet] };
}

export async function getTop(userId: string, limit: number) {
  const base = await getBaseCurrency(userId);
  const pipeline = [
    { $match: { ...ownerMatch(userId), status: 'active' } },
    {
      $facet: {
        top: [
          { $project: { name: 1, category: 1, monthly: monthlyBasePaisaExpr(base) } },
          { $sort: { monthly: -1 } },
          { $limit: limit },
        ],
        total: [{ $group: { _id: null, sum: { $sum: monthlyBasePaisaExpr(base) } } }],
      },
    },
  ] as unknown as PipelineStage[];

  const [result] = await Subscription.aggregate<{
    top: Array<{ _id: Types.ObjectId; name: string; category?: string; monthly: number }>;
    total: Array<{ sum: number }>;
  }>(pipeline);

  const grandTotal = result?.total[0]?.sum ?? 0;
  return (result?.top ?? []).map((row) => ({
    subscriptionId: row._id.toString(),
    name: row.name,
    category: row.category ?? 'Uncategorised',
    monthly: Math.round(row.monthly),
    share: pct(row.monthly, grandTotal),
  }));
}

export interface Insight {
  type: 'duplicate' | 'priceIncrease' | 'yearlySaving' | 'unused';
  message: string;
  actionable: boolean;
  subscriptionId?: string;
}

export async function getInsights(userId: string, maxInsights = 12): Promise<Insight[]> {
  const insights: Insight[] = [];
  const ninetyDaysAgo = new Date(Date.now() - 90 * DAY_MS);
  const sixtyDaysAgo = new Date(Date.now() - 60 * DAY_MS);

  // 1. Duplicate services within one category.
  const dupPipeline = [
    { $match: { ...ownerMatch(userId), status: 'active' } },
    { $group: { _id: { $ifNull: ['$category', 'Uncategorised'] }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $sort: { count: -1 } },
  ] as unknown as PipelineStage[];
  const dupes = await Subscription.aggregate<{ _id: string; count: number }>(dupPipeline);
  for (const d of dupes) {
    insights.push({
      type: 'duplicate',
      message: `You have ${d.count} active subscriptions in ${d._id}. It may be worth reviewing the overlap.`,
      actionable: true,
    });
  }

  // 2. Price increase in the last 90 days.
  const increased = await Subscription.find({
    ...ownerMatch(userId),
    status: 'active',
    'priceHistory.changedAt': { $gte: ninetyDaysAgo },
  });
  for (const sub of increased) {
    const recent = sub.priceHistory
      .filter((p) => p.changedAt >= ninetyDaysAgo)
      .sort((a, b) => b.changedAt.getTime() - a.changedAt.getTime())[0];
    if (recent && sub.amount > recent.amount) {
      insights.push({
        type: 'priceIncrease',
        message: `${sub.name} went from ${formatNPR(recent.amount)} to ${formatNPR(sub.amount)} in the last 90 days.`,
        actionable: false,
        subscriptionId: sub.id as string,
      });
    }
  }

  // 3. Monthly → yearly switch that would save money (assume 15% where no yearly price is known).
  const monthlySubs = await Subscription.find({
    ...ownerMatch(userId),
    status: 'active',
    billingCycle: 'monthly',
  });
  const yearlyCandidates = monthlySubs
    .map((sub) => {
      const yearlyNow = sub.amount * 12;
      const saving = Math.round(yearlyNow * 0.15);
      return { sub, saving };
    })
    .filter((c) => c.saving > 0)
    .sort((a, b) => b.saving - a.saving)
    .slice(0, 5);
  for (const { sub, saving } of yearlyCandidates) {
    insights.push({
      type: 'yearlySaving',
      message: `Switching ${sub.name} to a yearly plan could save around ${formatNPR(saving)} a year.`,
      actionable: true,
      subscriptionId: sub.id as string,
    });
  }

  // 4. Active over 60 days with no recent interaction (proxy: no edits since creation).
  const stale = await Subscription.find({
    ...ownerMatch(userId),
    status: 'active',
    createdAt: { $lt: sixtyDaysAgo },
    $expr: { $lt: ['$updatedAt', sixtyDaysAgo] },
  }).limit(5);
  for (const sub of stale) {
    const days = Math.floor((Date.now() - sub.createdAt.getTime()) / DAY_MS);
    insights.push({
      type: 'unused',
      message: `You've tracked ${sub.name} for ${days} days without changes. Still getting value from it?`,
      actionable: true,
      subscriptionId: sub.id as string,
    });
  }

  return insights.slice(0, maxInsights);
}

/** Shared helper: current monthly recurring spend (base paisa) for a user's active subs. */
export async function currentMonthlySpend(userId: string, base: string): Promise<number> {
  const { total } = await sumMonthly({ ...ownerMatch(userId), status: 'active' }, base);
  return total;
}
