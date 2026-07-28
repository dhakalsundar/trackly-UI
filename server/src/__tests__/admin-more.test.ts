import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuditLog, Service, Subscription, User } from '../models';
import * as admin from '../services/admin.service';
import { clearTestDb, connectTestDb, disconnectTestDb } from './helpers/test-db';

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

async function seedUser(role: 'user' | 'admin' | 'superadmin' = 'user') {
  return User.create({ name: `U${Math.random()}`, email: `u-${Date.now()}-${Math.random()}@t.com`, passwordHash: await bcrypt.hash('Password1', 10), emailVerified: true, role, lastActiveAt: new Date() });
}

describe('admin.service coverage', () => {
  it('computes stats and reports', async () => {
    const u = await seedUser();
    await Subscription.create({ userId: u._id, name: 'Netflix', amount: 69900, currency: 'NPR', billingCycle: 'monthly', nextBillingDate: new Date(Date.now() + 86400000), startedAt: new Date(), category: 'Streaming', status: 'active' });

    const stats = await admin.getStats();
    expect(stats.totalUsers).toBeGreaterThanOrEqual(1);
    expect(stats.totalSubscriptions).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(stats.mostTrackedServices)).toBe(true);

    const reports = await admin.getReports();
    expect(reports.averages.subscriptionsPerUser).toBeGreaterThan(0);
    expect(Array.isArray(reports.categoryDistribution)).toBe(true);
  });

  it('lists, details, suspends, reactivates users', async () => {
    const u = await seedUser();
    await Subscription.create({ userId: u._id, name: 'A', amount: 1000, currency: 'NPR', billingCycle: 'monthly', nextBillingDate: new Date(Date.now() + 86400000), startedAt: new Date(), status: 'active' });

    const list = await admin.listUsers({ page: 1, limit: 20, sort: 'created' });
    expect(list.items.length).toBeGreaterThanOrEqual(1);

    const detail = await admin.getUserDetail(u.id as string);
    expect(detail.subscriptionSummary.activeCount).toBe(1);

    await admin.suspendUser(u.id as string);
    expect((await User.findById(u.id))?.status).toBe('suspended');
    await admin.reactivateUser(u.id as string);
    expect((await User.findById(u.id))?.status).toBe('active');
  });

  it('changes a role and sends a reset link', async () => {
    await seedUser('superadmin'); // keep a superadmin so guard passes
    const target = await seedUser('user');
    const actor = await seedUser('superadmin');
    const updated = await admin.changeRole(actor.id as string, target.id as string, 'admin');
    expect(updated.role).toBe('admin');

    const res = await admin.sendUserResetLink(target.id as string);
    expect(res.sent).toBe(true);
    expect((await User.findById(target.id).select('+passwordResetToken'))?.passwordResetToken).toBeTruthy();
  });

  it('soft-deletes a user and cascades to subscriptions', async () => {
    const actor = await seedUser('superadmin');
    const target = await seedUser('user');
    await Subscription.create({ userId: target._id, name: 'X', amount: 1000, currency: 'NPR', billingCycle: 'monthly', nextBillingDate: new Date(Date.now() + 86400000), startedAt: new Date(), status: 'active' });

    await admin.deleteUser(actor.id as string, target.id as string);
    expect((await User.findById(target.id))?.status).toBe('deleted');
    expect(await Subscription.countDocuments({ userId: target._id, status: 'active' })).toBe(0);
  });

  it('creates, updates, and deletes services with slug guards', async () => {
    const created = await admin.createService({ name: 'Hulu', slug: 'hulu', category: 'Streaming', defaultPrice: 50000, defaultCurrency: 'NPR', defaultCycle: 'monthly' });
    await expect(admin.createService({ name: 'Hulu2', slug: 'hulu', category: 'Streaming', defaultPrice: 0, defaultCurrency: 'NPR', defaultCycle: 'monthly' })).rejects.toThrow();

    const updated = await admin.updateService(created.id as string, { name: 'Hulu Plus' });
    expect(updated.name).toBe('Hulu Plus');

    await admin.deleteService(created.id as string);
    expect(await Service.countDocuments()).toBe(0);
  });

  it('lists and exports audit logs', async () => {
    const actor = await seedUser('admin');
    await AuditLog.create({ adminId: actor._id, action: 'user.suspend', targetType: 'user', targetId: 'x' });
    const logs = await admin.listAuditLogs({ page: 1, limit: 50 });
    expect(logs.items.length).toBe(1);
    const rows = await admin.auditLogsCsvRows({ page: 1, limit: 50 });
    expect(rows.length).toBe(1);
  });
});
