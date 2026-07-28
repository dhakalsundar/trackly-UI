import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { Notification, Subscription, User, type UserDocument } from '../models';
import { deliverQueued, processReminders } from '../services/notification-engine.service';
import { createUserWithAuth } from './helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from './helpers/test-db';

const app = createApp();
const DAY_MS = 24 * 60 * 60 * 1000;

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

async function makeUser(overrides: Partial<UserDocument> = {}): Promise<UserDocument> {
  return User.create({
    name: 'Engine User',
    email: `engine-${Date.now()}-${Math.random()}@test.com`,
    passwordHash: await bcrypt.hash('Password1', 10),
    emailVerified: true,
    ...overrides,
  });
}

async function makeSub(userId: unknown, nextBillingDate: Date): Promise<void> {
  await Subscription.create({
    userId,
    name: 'Netflix',
    amount: 69900,
    currency: 'NPR',
    billingCycle: 'monthly',
    nextBillingDate,
    startedAt: new Date(Date.now() - 100 * DAY_MS),
    category: 'Streaming',
    status: 'active',
  });
}

describe('reminder dedupe', () => {
  it('creates exactly one notification even when the job runs three times', async () => {
    const user = await makeUser({
      timezone: 'UTC',
      reminderDays: [7, 1],
      channels: { email: false, push: false, sms: false },
    });
    const now = new Date();
    await makeSub(user._id, new Date(now.getTime() + 7 * DAY_MS));

    await processReminders(now);
    await processReminders(now);
    await processReminders(now);

    const count = await Notification.countDocuments({ userId: user._id });
    expect(count).toBe(1);
  });
});

describe('timezone boundary', () => {
  it('fires based on the user local date, not UTC', async () => {
    // 20:00 UTC → still the 16th in UTC, but the 17th in Kathmandu (UTC+5:45).
    const now = new Date('2026-07-16T20:00:00.000Z');
    const nextBillingDate = new Date('2026-07-18T00:00:00.000Z');

    const kathmandu = await makeUser({
      timezone: 'Asia/Kathmandu',
      reminderDays: [1],
      channels: { email: false, push: false, sms: false },
    });
    const utc = await makeUser({
      timezone: 'UTC',
      reminderDays: [1],
      channels: { email: false, push: false, sms: false },
    });
    await makeSub(kathmandu._id, nextBillingDate);
    await makeSub(utc._id, nextBillingDate);

    await processReminders(now);

    // Kathmandu: today is the 17th → billing on the 18th is 1 day away → fires.
    expect(await Notification.countDocuments({ userId: kathmandu._id })).toBe(1);
    // UTC: today is the 16th → billing is 2 days away → does not fire.
    expect(await Notification.countDocuments({ userId: utc._id })).toBe(0);
  });
});

describe('quiet hours', () => {
  it('queues the email during quiet hours and delivers it after the window', async () => {
    const now = new Date('2026-07-16T20:00:00.000Z'); // 20:00 UTC
    const user = await makeUser({
      timezone: 'UTC',
      reminderDays: [7],
      channels: { email: true, push: false, sms: false },
      quietHours: { enabled: true, start: '19:00', end: '07:00' },
    });
    await makeSub(user._id, new Date(now.getTime() + 7 * DAY_MS));

    await processReminders(now);

    const inApp = await Notification.findOne({ userId: user._id, channel: 'inApp' });
    const email = await Notification.findOne({ userId: user._id, channel: 'email' });
    expect(inApp?.status).toBe('sent');
    expect(email?.status).toBe('queued');
    expect(email?.scheduledFor).toBeDefined();

    // After the window ends, deliverQueued sends it.
    const delivered = await deliverQueued(new Date(now.getTime() + 12 * 60 * 60 * 1000));
    expect(delivered).toBeGreaterThanOrEqual(1);
    const after = await Notification.findById(email?._id);
    expect(after?.status).toBe('sent');
  });
});

describe('notification center', () => {
  it('lists grouped notifications and marks one read', async () => {
    const { userId, cookie } = await createUserWithAuth();
    const created = await Notification.create({
      userId,
      type: 'renewal',
      title: 'Netflix renews in 3 days',
      body: 'Rs 699 will be charged on 22 July.',
      channel: 'inApp',
      status: 'sent',
      sentAt: new Date(),
    });

    const listRes = await request(app).get('/api/notifications').set('Cookie', cookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.unreadCount).toBe(1);
    expect(listRes.body.data.groups.today).toHaveLength(1);

    const readRes = await request(app)
      .patch(`/api/notifications/${created.id}/read`)
      .set('Cookie', cookie);
    expect(readRes.body.data.notification.status).toBe('read');

    const afterList = await request(app).get('/api/notifications').set('Cookie', cookie);
    expect(afterList.body.data.unreadCount).toBe(0);
  });
});
