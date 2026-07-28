import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { Subscription } from '../models';
import { createUserWithAuth } from './helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from './helpers/test-db';

const app = createApp();

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

const future = (): Date => new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);

async function seedSpend(userId: string): Promise<void> {
  // 699 + 450 + 100 (1200/12) = 1249 rupees monthly = 124900 paisa.
  await Subscription.create([
    { userId, name: 'Netflix', amount: 69900, currency: 'NPR', billingCycle: 'monthly', nextBillingDate: future(), startedAt: new Date(), category: 'Streaming', status: 'active' },
    { userId, name: 'Prime', amount: 120000, currency: 'NPR', billingCycle: 'yearly', nextBillingDate: future(), startedAt: new Date(), category: 'Streaming', status: 'active' },
    { userId, name: 'Spotify', amount: 45000, currency: 'NPR', billingCycle: 'monthly', nextBillingDate: future(), startedAt: new Date(), category: 'Music', status: 'active' },
  ]);
}

describe('GET /api/budget', () => {
  it('returns a default budget with computed usage when none is set', async () => {
    const { userId, cookie } = await createUserWithAuth();
    await seedSpend(userId);

    const res = await request(app).get('/api/budget').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.monthlyLimit).toBe(0);
    expect(res.body.data.used).toBe(124900);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.daysLeftInMonth).toBeGreaterThanOrEqual(0);
  });
});

describe('PUT /api/budget', () => {
  it('stores the limit in paisa and computes remaining/percentage/status', async () => {
    const { userId, cookie } = await createUserWithAuth();
    await seedSpend(userId);

    const res = await request(app)
      .put('/api/budget')
      .set('Cookie', cookie)
      .send({ monthlyLimit: 2000, thresholds: [80, 100] });

    expect(res.status).toBe(200);
    expect(res.body.data.monthlyLimit).toBe(200000); // 2000 rupees → paisa
    expect(res.body.data.used).toBe(124900);
    expect(res.body.data.remaining).toBe(75100);
    expect(res.body.data.status).toBe('ok'); // 62% < 80%
  });

  it('reports "over" when spend exceeds the limit', async () => {
    const { userId, cookie } = await createUserWithAuth();
    await seedSpend(userId);

    const res = await request(app)
      .put('/api/budget')
      .set('Cookie', cookie)
      .send({ monthlyLimit: 1000 }); // 100000 paisa < 124900 used

    expect(res.body.data.status).toBe('over');
    expect(res.body.data.remaining).toBeLessThan(0);
  });

  it('computes per-category budget usage and status', async () => {
    const { userId, cookie } = await createUserWithAuth();
    await seedSpend(userId);

    const res = await request(app)
      .put('/api/budget')
      .set('Cookie', cookie)
      .send({
        monthlyLimit: 2000,
        categoryBudgets: [{ category: 'Streaming', limit: 500 }],
      });

    const streaming = res.body.data.categoryBudgets.find(
      (c: { category: string }) => c.category === 'Streaming',
    );
    expect(streaming.limit).toBe(50000); // 500 rupees → paisa
    expect(streaming.used).toBe(79900); // 69900 + 10000
    expect(streaming.status).toBe('over');
  });
});
