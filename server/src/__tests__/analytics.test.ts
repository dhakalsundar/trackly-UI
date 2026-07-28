import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { Category, Subscription } from '../models';
import { createUserWithAuth } from './helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from './helpers/test-db';

const app = createApp();

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

const future = (): Date => new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
const past = (): Date => new Date(Date.now() - 100 * 24 * 60 * 60 * 1000);

async function seedCategories(): Promise<void> {
  await Category.insertMany([
    { name: 'Streaming', color: '#4338CA', isDefault: true, userId: null },
    { name: 'Music', color: '#059669', isDefault: true, userId: null },
    { name: 'Design', color: '#F97316', isDefault: true, userId: null },
  ]);
}

async function seedSubs(userId: string): Promise<void> {
  await Subscription.create([
    { userId, name: 'Netflix', amount: 69900, currency: 'NPR', billingCycle: 'monthly', nextBillingDate: future(), startedAt: past(), category: 'Streaming', status: 'active' },
    { userId, name: 'Spotify', amount: 45000, currency: 'NPR', billingCycle: 'monthly', nextBillingDate: future(), startedAt: past(), category: 'Music', status: 'active' },
    { userId, name: 'Prime', amount: 120000, currency: 'NPR', billingCycle: 'yearly', nextBillingDate: future(), startedAt: past(), category: 'Streaming', status: 'active' },
    { userId, name: 'Adobe', amount: 240000, currency: 'NPR', billingCycle: 'monthly', nextBillingDate: future(), startedAt: past(), category: 'Design', status: 'paused' },
  ]);
}

describe('GET /api/analytics/summary', () => {
  it('sums monthly-equivalent spend for active subs and counts them', async () => {
    const { userId, cookie } = await createUserWithAuth();
    await seedSubs(userId);

    const res = await request(app).get('/api/analytics/summary').set('Cookie', cookie);

    expect(res.status).toBe(200);
    // 699 + 450 + (1200/12 = 100) = 1249 rupees = 124900 paisa. Adobe is paused → excluded.
    expect(res.body.data.totalThisMonth).toBe(124900);
    expect(res.body.data.totalThisYear).toBe(124900 * 12);
    expect(res.body.data.activeCount).toBe(3);
    expect(res.body.data.nextCharge).not.toBeNull();
  });
});

describe('GET /api/analytics/by-category', () => {
  it('groups active spend by category with percentage and colour', async () => {
    const { userId, cookie } = await createUserWithAuth();
    await seedCategories();
    await seedSubs(userId);

    const res = await request(app).get('/api/analytics/by-category').set('Cookie', cookie);
    const items: Array<{ category: string; total: number; percentage: number; color: string }> =
      res.body.data.items;

    const streaming = items.find((i) => i.category === 'Streaming');
    const music = items.find((i) => i.category === 'Music');

    expect(streaming?.total).toBe(79900); // 69900 + 10000
    expect(music?.total).toBe(45000);
    expect(streaming?.color).toBe('#4338CA');
    expect(items.find((i) => i.category === 'Design')).toBeUndefined(); // paused excluded
    expect(Math.round((streaming?.percentage ?? 0) + (music?.percentage ?? 0))).toBe(100);
  });
});

describe('GET /api/analytics/top', () => {
  it('ranks subscriptions by monthly cost with a share of total', async () => {
    const { userId, cookie } = await createUserWithAuth();
    await seedSubs(userId);

    const res = await request(app)
      .get('/api/analytics/top')
      .query({ limit: 2 })
      .set('Cookie', cookie);
    const items = res.body.data.items;

    expect(items).toHaveLength(2);
    expect(items[0].name).toBe('Netflix');
    expect(items[0].monthly).toBe(69900);
    expect(items[0].share).toBeCloseTo((69900 / 124900) * 100, 0);
  });
});

describe('GET /api/analytics/trend', () => {
  it('returns one bucket per month with an average', async () => {
    const { userId, cookie } = await createUserWithAuth();
    await seedSubs(userId);

    const res = await request(app)
      .get('/api/analytics/trend')
      .query({ months: 3 })
      .set('Cookie', cookie);

    expect(res.body.data.months).toHaveLength(3);
    // All subs started >100 days ago, so every month includes the active total.
    expect(res.body.data.months.at(-1).total).toBe(124900);
    expect(res.body.data.average).toBe(124900);
  });
});

describe('GET /api/analytics/insights', () => {
  it('flags duplicate services in a category and yearly-switch savings', async () => {
    const { userId, cookie } = await createUserWithAuth();
    await seedSubs(userId);

    const res = await request(app).get('/api/analytics/insights').set('Cookie', cookie);
    const items: Array<{ type: string; message: string }> = res.body.data.items;

    expect(items.some((i) => i.type === 'duplicate' && i.message.includes('Streaming'))).toBe(true);
    expect(items.some((i) => i.type === 'yearlySaving')).toBe(true);
  });
});
