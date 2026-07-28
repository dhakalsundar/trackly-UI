import { type PipelineStage, Types } from 'mongoose';
import { env } from '../config/env';
import {
  AuditLog,
  Budget,
  Notification,
  Service,
  Subscription,
  User,
  type UserRole,
} from '../models';
import { AppError } from '../utils/app-error';
import { monthlyBasePaisaExpr } from '../utils/aggregation';
import { emitNotification } from '../utils/realtime';
import { randomToken, sha256 } from '../utils/token';
import { passwordResetEmail, sendEmail } from './email.service';
import { currentMonthlySpend } from './analytics.service';
import type {
  AuditLogsQuery,
  BroadcastInput,
  ListUsersQuery,
  ServiceCreateInput,
  ServiceUpdateInput,
} from '../validators/admin.validators';

const DAY_MS = 24 * 60 * 60 * 1000;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ── Stats ───────────────────────────────────────────────
export async function getStats() {
  const now = new Date();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * DAY_MS);
  const twelveMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));

  const [totalUsers, activeUsers30d, totalSubscriptions, notificationsToday] = await Promise.all([
    User.countDocuments({ status: { $ne: 'deleted' } }),
    User.countDocuments({ lastActiveAt: { $gte: thirtyDaysAgo } }),
    Subscription.countDocuments({ status: 'active' }),
    Notification.countDocuments({ createdAt: { $gte: startOfToday } }),
  ]);

  const deliveryAgg = await Notification.aggregate<{ _id: string; count: number }>([
    { $match: { channel: { $in: ['email', 'push'] } } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  const sent = deliveryAgg.find((d) => d._id === 'sent')?.count ?? 0;
  const failed = deliveryAgg.find((d) => d._id === 'failed')?.count ?? 0;
  const deliverySuccessRate = sent + failed > 0 ? Math.round((sent / (sent + failed)) * 1000) / 10 : 100;

  const signupTrend = await User.aggregate<{ _id: { y: number; m: number }; count: number }>([
    { $match: { createdAt: { $gte: twelveMonthsAgo } } },
    {
      $group: {
        _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.y': 1, '_id.m': 1 } },
  ]);

  const mostTracked = await Subscription.aggregate<{ _id: string; count: number }>([
    { $match: { status: 'active' } },
    { $group: { _id: '$name', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 5 },
  ]);

  return {
    totalUsers,
    activeUsers30d,
    totalSubscriptions,
    notificationsToday,
    deliverySuccessRate,
    signupTrend: signupTrend.map((s) => ({
      month: `${s._id.y}-${String(s._id.m).padStart(2, '0')}`,
      count: s.count,
    })),
    mostTrackedServices: mostTracked.map((m) => ({ name: m._id, count: m.count })),
  };
}

// ── Users ───────────────────────────────────────────────
const USER_SORT: Record<ListUsersQuery['sort'], Record<string, 1 | -1>> = {
  created: { createdAt: -1 },
  lastActive: { lastActiveAt: -1 },
  name: { name: 1 },
};

export async function listUsers(query: ListUsersQuery) {
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  if (query.role) filter.role = query.role;
  if (query.verified !== undefined) filter.emailVerified = query.verified;
  if (query.search) {
    const rx = { $regex: escapeRegex(query.search), $options: 'i' };
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    User.find(filter).sort(USER_SORT[query.sort]).skip(skip).limit(query.limit),
    User.countDocuments(filter),
  ]);

  return {
    items, // passwordHash is select:false, never serialised
    page: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getUserDetail(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'NOT_FOUND', 'User not found.');
  const user = await User.findById(id);
  if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found.');

  const [subscriptionCount, monthlyAgg, recentNotifications] = await Promise.all([
    Subscription.countDocuments({ userId: user._id, status: 'active' }),
    Subscription.aggregate<{ total: number }>([
      { $match: { userId: user._id, status: 'active' } },
      { $group: { _id: null, total: { $sum: monthlyBasePaisaExpr(user.baseCurrency) } } },
    ] as unknown as PipelineStage[]),
    Notification.find({ userId: user._id }).sort({ createdAt: -1 }).limit(10),
  ]);

  return {
    user,
    subscriptionSummary: {
      activeCount: subscriptionCount,
      monthlyTotal: Math.round(monthlyAgg[0]?.total ?? 0),
    },
    recentNotifications,
  };
}

async function findUserOr404(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'NOT_FOUND', 'User not found.');
  const user = await User.findById(id);
  if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found.');
  return user;
}

export async function suspendUser(id: string) {
  const user = await findUserOr404(id);
  user.status = 'suspended';
  await user.save();
  return user;
}

export async function reactivateUser(id: string) {
  const user = await findUserOr404(id);
  user.status = 'active';
  await user.save();
  return user;
}

export async function changeRole(actorId: string, id: string, role: UserRole) {
  const user = await findUserOr404(id);

  if (user.id === actorId && user.role === 'superadmin' && role !== 'superadmin') {
    throw new AppError(400, 'SELF_DEMOTE', 'You cannot demote yourself.');
  }
  if (user.role === 'superadmin' && role !== 'superadmin') {
    const superadmins = await User.countDocuments({ role: 'superadmin', status: { $ne: 'deleted' } });
    if (superadmins <= 1) {
      throw new AppError(400, 'LAST_SUPERADMIN', 'The last superadmin cannot be demoted.');
    }
  }

  user.role = role;
  await user.save();
  return user;
}

export async function deleteUser(actorId: string, id: string) {
  const user = await findUserOr404(id);

  if (user.id === actorId) {
    throw new AppError(400, 'SELF_DELETE', 'You cannot delete your own account.');
  }
  if (user.role === 'superadmin') {
    const superadmins = await User.countDocuments({ role: 'superadmin', status: { $ne: 'deleted' } });
    if (superadmins <= 1) {
      throw new AppError(400, 'LAST_SUPERADMIN', 'The last superadmin cannot be removed.');
    }
  }

  user.status = 'deleted';
  await user.save();
  await Subscription.updateMany({ userId: user._id }, { $set: { status: 'cancelled' } });
  return { deleted: true };
}

export async function sendUserResetLink(id: string) {
  const user = await findUserOr404(id);
  const raw = randomToken(32);
  user.passwordResetToken = sha256(raw);
  user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  const { subject, html } = passwordResetEmail(user.name, `${env.APP_URL}/reset-password/${raw}`);
  await sendEmail({ to: user.email, subject, html });
  return { sent: true };
}

// ── Services (catalog CRUD) ─────────────────────────────
export async function listAdminServices() {
  return Service.find().sort({ name: 1 });
}

export async function createService(input: ServiceCreateInput) {
  const exists = await Service.findOne({ slug: input.slug });
  if (exists) throw new AppError(409, 'SLUG_IN_USE', 'A service with this slug already exists.');
  return Service.create(input);
}

export async function updateService(id: string, input: ServiceUpdateInput) {
  if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'NOT_FOUND', 'Service not found.');
  if (input.slug) {
    const clash = await Service.findOne({ slug: input.slug, _id: { $ne: id } });
    if (clash) throw new AppError(409, 'SLUG_IN_USE', 'A service with this slug already exists.');
  }
  const service = await Service.findByIdAndUpdate(id, { $set: input }, { new: true });
  if (!service) throw new AppError(404, 'NOT_FOUND', 'Service not found.');
  return service;
}

export async function deleteService(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'NOT_FOUND', 'Service not found.');
  const res = await Service.deleteOne({ _id: id });
  if (res.deletedCount === 0) throw new AppError(404, 'NOT_FOUND', 'Service not found.');
  return { deleted: true };
}

// ── Broadcast ───────────────────────────────────────────
async function resolveAudience(audience: BroadcastInput['audience']): Promise<Types.ObjectId[]> {
  if (audience === 'inactive30d') {
    const cutoff = new Date(Date.now() - 30 * DAY_MS);
    const users = await User.find({
      status: 'active',
      $or: [{ lastActiveAt: { $lt: cutoff } }, { lastActiveAt: { $exists: false } }],
    }).select('_id');
    return users.map((u) => u._id);
  }

  if (audience === 'overBudget') {
    const budgets = await Budget.find({ monthlyLimit: { $gt: 0 } });
    const result: Types.ObjectId[] = [];
    for (const budget of budgets) {
      const user = await User.findById(budget.userId).select('baseCurrency status');
      if (!user || user.status !== 'active') continue;
      const used = await currentMonthlySpend(user.id as string, user.baseCurrency);
      if (used >= budget.monthlyLimit) result.push(user._id);
    }
    return result;
  }

  const users = await User.find({ status: 'active' }).select('_id');
  return users.map((u) => u._id);
}

export async function broadcast(input: BroadcastInput, dryRun: boolean) {
  const targets = await resolveAudience(input.audience);
  if (dryRun) return { reach: targets.length, queued: 0 };

  const BATCH = 500;
  let queued = 0;
  for (let i = 0; i < targets.length; i += BATCH) {
    const chunk = targets.slice(i, i + BATCH);
    const inserted = await Notification.insertMany(
      chunk.map((userId) => ({
        userId,
        type: 'system' as const,
        title: input.title,
        body: input.body,
        channel: 'inApp' as const,
        status: 'sent' as const,
        sentAt: new Date(),
      })),
    );
    for (const notification of inserted) emitNotification(notification);
    queued += chunk.length;
  }
  return { reach: targets.length, queued };
}

// ── Audit logs ──────────────────────────────────────────
export async function listAuditLogs(query: AuditLogsQuery) {
  const filter: Record<string, unknown> = {};
  if (query.action) filter.action = { $regex: escapeRegex(query.action), $options: 'i' };
  if (query.actorId && Types.ObjectId.isValid(query.actorId)) filter.adminId = query.actorId;
  if (query.from || query.to) {
    filter.createdAt = {
      ...(query.from ? { $gte: query.from } : {}),
      ...(query.to ? { $lte: query.to } : {}),
    };
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items,
    page: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

// ── Reports ─────────────────────────────────────────────
export async function getReports() {
  const now = new Date();
  const twelveMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));

  const cohorts = await User.aggregate<{ _id: { y: number; m: number }; size: number; active: number }>([
    { $match: { createdAt: { $gte: twelveMonthsAgo } } },
    {
      $group: {
        _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } },
        size: { $sum: 1 },
        active: {
          $sum: {
            $cond: [
              { $gte: ['$lastActiveAt', new Date(now.getTime() - 30 * DAY_MS)] },
              1,
              0,
            ],
          },
        },
      },
    },
    { $sort: { '_id.y': 1, '_id.m': 1 } },
  ]);

  const categoryDistribution = await Subscription.aggregate<{ _id: string; count: number }>([
    { $match: { status: 'active' } },
    { $group: { _id: { $ifNull: ['$category', 'Uncategorised'] }, count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);

  const [userCount, subCount] = await Promise.all([
    User.countDocuments({ status: { $ne: 'deleted' } }),
    Subscription.countDocuments({ status: 'active' }),
  ]);

  return {
    cohorts: cohorts.map((c) => ({
      cohort: `${c._id.y}-${String(c._id.m).padStart(2, '0')}`,
      size: c.size,
      activeLast30d: c.active,
      retention: c.size > 0 ? Math.round((c.active / c.size) * 1000) / 10 : 0,
    })),
    categoryDistribution: categoryDistribution.map((c) => ({ category: c._id, count: c.count })),
    averages: {
      subscriptionsPerUser: userCount > 0 ? Math.round((subCount / userCount) * 10) / 10 : 0,
    },
  };
}

export async function auditLogsCsvRows(query: AuditLogsQuery) {
  const { items } = await listAuditLogs({ ...query, limit: 1000, page: 1 });
  return items;
}
