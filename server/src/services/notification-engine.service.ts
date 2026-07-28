import { Types } from 'mongoose';
import {
  Budget,
  Notification,
  Subscription,
  User,
  type NotificationChannel,
  type NotificationStatus,
  type NotificationType,
  type UserDocument,
} from '../models';
import { emitNotification } from '../utils/realtime';
import { advanceBillingDate } from '../utils/billing';
import { formatNPR } from '../utils/money';
import {
  daysBetweenKeys,
  formatLocalDate,
  isInQuietHours,
  localDateKey,
  quietHoursEnd,
} from '../utils/timezone';
import { currentMonthlySpend } from './analytics.service';
import { notificationEmail, sendEmail } from './email.service';

const DAY_MS = 24 * 60 * 60 * 1000;

type NotifyKey = keyof UserDocument['notifyOn'];

interface NewNotification {
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  channel: NotificationChannel;
  status: NotificationStatus;
  sentAt?: Date;
  subscriptionId?: Types.ObjectId;
  dedupeKey: string;
  scheduledFor?: Date;
}

interface EventInput {
  user: UserDocument;
  now: Date;
  type: NotificationType;
  notifyKey: NotifyKey;
  dedupeBase: string;
  title: string;
  body: string;
  subscriptionId?: Types.ObjectId;
}

/**
 * Creates notifications for one event, honouring notifyOn flags, channel prefs,
 * quiet hours, and dedupe. Idempotent: a re-run for the same `dedupeBase` is a no-op.
 */
async function dispatchEvent(event: EventInput): Promise<number> {
  const { user, now, type, notifyKey, dedupeBase, title, body, subscriptionId } = event;
  if (!user.notifyOn[notifyKey]) return 0;

  const already = await Notification.exists({ dedupeKey: dedupeBase });
  if (already) return 0;

  const inQuiet = isInQuietHours(user.quietHours, now, user.timezone);
  const scheduledFor = inQuiet ? quietHoursEnd(user.quietHours, now, user.timezone) : undefined;

  const docs: NewNotification[] = [
    // In-app feed row is always created and immediately visible.
    { userId: user._id, type, title, body, channel: 'inApp', status: 'sent', sentAt: now, subscriptionId, dedupeKey: dedupeBase },
  ];
  if (user.channels.email) {
    docs.push({
      userId: user._id, type, title, body, channel: 'email',
      status: inQuiet ? 'queued' : 'sent',
      sentAt: inQuiet ? undefined : now,
      subscriptionId, dedupeKey: `${dedupeBase}:email`, scheduledFor,
    });
  }
  if (user.channels.push) {
    docs.push({
      userId: user._id, type, title, body, channel: 'push',
      status: inQuiet ? 'queued' : 'sent',
      sentAt: inQuiet ? undefined : now,
      subscriptionId, dedupeKey: `${dedupeBase}:push`, scheduledFor,
    });
  }
  // SMS is intentionally disabled.

  try {
    const inserted = await Notification.insertMany(docs, { ordered: false });
    for (const notification of inserted) emitNotification(notification);
  } catch {
    // A concurrent run may hit the unique dedupeKey index — safe to ignore.
  }

  if (!inQuiet && user.channels.email) {
    const { subject, html } = notificationEmail(title, body);
    await sendEmail({ to: user.email, subject, html });
  }
  return docs.length;
}

/** Create a plain in-app notification with dedupe (used for informational "charged" rows). */
async function createInApp(
  userId: Types.ObjectId,
  type: NotificationType,
  title: string,
  body: string,
  dedupeKey: string,
  now: Date,
  subscriptionId?: Types.ObjectId,
): Promise<void> {
  if (await Notification.exists({ dedupeKey })) return;
  try {
    const notification = await Notification.create({
      userId, type, title, body, channel: 'inApp', status: 'sent', sentAt: now, dedupeKey, subscriptionId,
    });
    emitNotification(notification);
  } catch {
    // Duplicate dedupeKey — ignore.
  }
}

function renewsPhrase(daysUntil: number): string {
  if (daysUntil <= 0) return 'renews today';
  if (daysUntil === 1) return 'renews in 1 day';
  return `renews in ${daysUntil} days`;
}

/** Hourly: queue/send renewal reminders that fall due today in each user's timezone. */
export async function processReminders(now: Date = new Date()): Promise<number> {
  let created = 0;
  const users = await User.find({ status: 'active' });
  for (const user of users) {
    const subs = await Subscription.find({ userId: user._id, status: 'active' });
    const todayKey = localDateKey(now, user.timezone);

    for (const sub of subs) {
      const reminderDays =
        sub.reminderDaysOverride && sub.reminderDaysOverride.length > 0
          ? sub.reminderDaysOverride
          : user.reminderDays;
      const billingKey = localDateKey(sub.nextBillingDate, user.timezone);
      const daysUntil = daysBetweenKeys(todayKey, billingKey);

      if (daysUntil < 0 || !reminderDays.includes(daysUntil)) continue;

      const title = `${sub.name} ${renewsPhrase(daysUntil)}`;
      const body = `${sub.name} ${renewsPhrase(daysUntil)} — ${formatNPR(sub.amount)} will be charged on ${formatLocalDate(sub.nextBillingDate, user.timezone)}.`;
      created += await dispatchEvent({
        user, now, type: 'renewal', notifyKey: 'renewal',
        dedupeBase: `${sub.id}:${billingKey}:${daysUntil}`,
        title, body, subscriptionId: sub._id,
      });
    }
  }
  return created;
}

/** Hourly: roll past billing dates forward and record a "charged" confirmation. */
export async function processBillingRolls(now: Date = new Date()): Promise<number> {
  let rolled = 0;
  const subs = await Subscription.find({ status: 'active', nextBillingDate: { $lt: now } });
  for (const sub of subs) {
    const user = await User.findById(sub.userId).select('timezone');
    const tz = user?.timezone ?? 'UTC';
    const chargedKey = localDateKey(sub.nextBillingDate, tz);

    await createInApp(
      sub.userId,
      'renewal',
      `${sub.name} renewed`,
      `${sub.name} renewed — ${formatNPR(sub.amount)} was charged on ${formatLocalDate(sub.nextBillingDate, tz)}.`,
      `${sub.id}:charged:${chargedKey}`,
      now,
      sub._id,
    );

    let next = sub.nextBillingDate;
    while (next < now) {
      next = advanceBillingDate(next, sub.billingCycle, sub.customIntervalDays);
    }
    sub.nextBillingDate = next;
    if (sub.isTrial) sub.isTrial = false;
    await sub.save();
    rolled += 1;
  }
  return rolled;
}

/** Daily: notify about trials ending within 2 days. */
export async function processTrials(now: Date = new Date()): Promise<number> {
  let created = 0;
  const windowEnd = new Date(now.getTime() + 2 * DAY_MS);
  const subs = await Subscription.find({
    status: 'active',
    isTrial: true,
    trialEndsAt: { $gte: now, $lte: windowEnd },
  });
  for (const sub of subs) {
    const user = await User.findById(sub.userId);
    if (!user || !sub.trialEndsAt) continue;
    const trialKey = localDateKey(sub.trialEndsAt, user.timezone);
    const daysUntil = Math.max(0, Math.ceil((sub.trialEndsAt.getTime() - now.getTime()) / DAY_MS));
    const title = `${sub.name} trial ends soon`;
    const body = `Your ${sub.name} trial ends in ${daysUntil === 1 ? '1 day' : `${daysUntil} days`} — ${formatNPR(sub.amount)} will be charged on ${formatLocalDate(sub.trialEndsAt, user.timezone)}.`;
    created += await dispatchEvent({
      user, now, type: 'trialEnding', notifyKey: 'trialEnding',
      dedupeBase: `${sub.id}:trial:${trialKey}`,
      title, body, subscriptionId: sub._id,
    });
  }
  return created;
}

function isoWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Weekly: one summary of the coming week's renewals per user. */
export async function processWeeklySummary(now: Date = new Date()): Promise<number> {
  let created = 0;
  const weekEnd = new Date(now.getTime() + 7 * DAY_MS);
  const weekKey = isoWeekKey(now);
  const users = await User.find({ status: 'active' });
  for (const user of users) {
    const upcoming = await Subscription.find({
      userId: user._id,
      status: 'active',
      nextBillingDate: { $gte: now, $lte: weekEnd },
    });
    if (upcoming.length === 0) continue;
    const total = upcoming.reduce((sum, s) => sum + s.amount, 0);
    const title = 'Your week ahead';
    const body = `You have ${upcoming.length} renewal${upcoming.length === 1 ? '' : 's'} coming up this week, totaling ${formatNPR(total)}.`;
    created += await dispatchEvent({
      user, now, type: 'weeklySummary', notifyKey: 'weeklySummary',
      dedupeBase: `${user.id}:weekly:${weekKey}`,
      title, body,
    });
  }
  return created;
}

/** Fires once per month per crossed threshold when spend passes it. */
export async function processBudgets(now: Date = new Date()): Promise<number> {
  let created = 0;
  const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const budgets = await Budget.find({ monthlyLimit: { $gt: 0 } });
  for (const budget of budgets) {
    const user = await User.findById(budget.userId);
    if (!user) continue;
    const used = await currentMonthlySpend(user.id as string, user.baseCurrency);
    const percentUsed = (used / budget.monthlyLimit) * 100;

    for (const threshold of budget.thresholds) {
      if (percentUsed < threshold) continue;
      const title = 'Budget update';
      const body = `You've used ${threshold}% of your monthly budget — ${formatNPR(used)} of ${formatNPR(budget.monthlyLimit)}.`;
      created += await dispatchEvent({
        user, now, type: 'budget', notifyKey: 'budget',
        dedupeBase: `${user.id}:budget:${monthKey}:${threshold}`,
        title, body,
      });
    }
  }
  return created;
}

/** Sends notifications that were queued during quiet hours and are now due. */
export async function deliverQueued(now: Date = new Date()): Promise<number> {
  let delivered = 0;
  const due = await Notification.find({ status: 'queued', scheduledFor: { $lte: now } });
  for (const notification of due) {
    if (notification.channel === 'email') {
      const user = await User.findById(notification.userId).select('email');
      if (user) {
        const { subject, html } = notificationEmail(notification.title, notification.body);
        await sendEmail({ to: user.email, subject, html });
      }
    }
    notification.status = 'sent';
    notification.sentAt = now;
    await notification.save();
    delivered += 1;
  }
  return delivered;
}
