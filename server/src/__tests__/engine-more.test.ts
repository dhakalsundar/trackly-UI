import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Budget, Notification, Subscription, User, type UserDocument } from '../models';
import {
  processBillingRolls,
  processBudgets,
  processTrials,
  processWeeklySummary,
} from '../services/notification-engine.service';
import { clearTestDb, connectTestDb, disconnectTestDb } from './helpers/test-db';

const DAY_MS = 24 * 60 * 60 * 1000;

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

async function makeUser(overrides: Partial<UserDocument> = {}): Promise<UserDocument> {
  return User.create({
    name: 'Engine',
    email: `e-${Date.now()}-${Math.random()}@test.com`,
    passwordHash: await bcrypt.hash('Password1', 10),
    emailVerified: true,
    channels: { email: false, push: false, sms: false },
    ...overrides,
  });
}

describe('processBillingRolls', () => {
  it('advances a past billing date and records a charged notification', async () => {
    const user = await makeUser();
    const past = new Date(Date.now() - 2 * DAY_MS);
    await Subscription.create({ userId: user._id, name: 'Netflix', amount: 69900, currency: 'NPR', billingCycle: 'monthly', nextBillingDate: past, startedAt: new Date(Date.now() - 100 * DAY_MS), status: 'active' });

    const rolled = await processBillingRolls(new Date());
    expect(rolled).toBe(1);

    const sub = await Subscription.findOne({ userId: user._id });
    expect(sub!.nextBillingDate.getTime()).toBeGreaterThan(Date.now());
    expect(await Notification.countDocuments({ userId: user._id, type: 'renewal' })).toBe(1);
  });
});

describe('processTrials', () => {
  it('notifies about a trial ending within 2 days', async () => {
    const user = await makeUser();
    await Subscription.create({ userId: user._id, name: 'YouTube', amount: 39900, currency: 'NPR', billingCycle: 'monthly', nextBillingDate: new Date(Date.now() + DAY_MS), startedAt: new Date(), status: 'active', isTrial: true, trialEndsAt: new Date(Date.now() + DAY_MS) });

    const created = await processTrials(new Date());
    expect(created).toBeGreaterThanOrEqual(1);
    expect(await Notification.countDocuments({ userId: user._id, type: 'trialEnding' })).toBe(1);
  });
});

describe('processWeeklySummary', () => {
  it('creates one summary when the user has upcoming renewals', async () => {
    const user = await makeUser({ notifyOn: { renewal: true, trialEnding: true, priceIncrease: true, budget: true, weeklySummary: true, productUpdates: false } });
    await Subscription.create({ userId: user._id, name: 'Spotify', amount: 45000, currency: 'NPR', billingCycle: 'monthly', nextBillingDate: new Date(Date.now() + 3 * DAY_MS), startedAt: new Date(), status: 'active' });

    const created = await processWeeklySummary(new Date());
    expect(created).toBe(1);
    expect(await Notification.countDocuments({ userId: user._id, type: 'weeklySummary' })).toBe(1);
  });
});

describe('processBudgets', () => {
  it('fires when spend crosses a threshold', async () => {
    const user = await makeUser();
    await Subscription.create({ userId: user._id, name: 'Adobe', amount: 240000, currency: 'NPR', billingCycle: 'monthly', nextBillingDate: new Date(Date.now() + DAY_MS), startedAt: new Date(), status: 'active' });
    await Budget.create({ userId: user._id, monthlyLimit: 100000, currency: 'NPR', thresholds: [80, 100] });

    const created = await processBudgets(new Date());
    expect(created).toBeGreaterThanOrEqual(1);
    expect(await Notification.countDocuments({ userId: user._id, type: 'budget' })).toBeGreaterThanOrEqual(1);
  });
});
