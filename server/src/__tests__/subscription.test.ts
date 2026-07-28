import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { Notification, Subscription } from '../models';
import { createUserWithAuth } from './helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from './helpers/test-db';

const app = createApp();

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

function futureDate(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

function newSubscription(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Netflix',
    amount: 699,
    billingCycle: 'monthly',
    nextBillingDate: futureDate(10),
    category: 'Streaming',
    ...overrides,
  };
}

async function createSub(cookie: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/subscriptions')
    .set('Cookie', cookie)
    .send(newSubscription(overrides));
  return res;
}

describe('POST /api/subscriptions', () => {
  it('creates a subscription and stores the amount in paisa', async () => {
    const { cookie } = await createUserWithAuth();
    const res = await createSub(cookie);

    expect(res.status).toBe(201);
    expect(res.body.data.subscription.amount).toBe(69900);

    const stored = await Subscription.findById(res.body.data.subscription.id ?? res.body.data.subscription._id);
    expect(stored?.amount).toBe(69900);
  });

  it('rejects a past billing date for a non-trial subscription', async () => {
    const { cookie } = await createUserWithAuth();
    const res = await createSub(cookie, { nextBillingDate: futureDate(-5), isTrial: false });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_BILLING_DATE');
  });

  it('requires authentication', async () => {
    const res = await request(app).post('/api/subscriptions').send(newSubscription());
    expect(res.status).toBe(401);
  });
});

describe('GET /api/subscriptions', () => {
  it('returns items, page metadata, and aggregates', async () => {
    const { cookie } = await createUserWithAuth();
    await createSub(cookie, { name: 'Netflix', amount: 699, billingCycle: 'monthly' });
    await createSub(cookie, { name: 'Prime', amount: 1200, billingCycle: 'yearly' });

    const res = await request(app).get('/api/subscriptions').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.page.total).toBe(2);
    expect(res.body.data.aggregates.activeCount).toBe(2);
    // 699 + (1200/12 = 100) = 799 rupees monthly = 79900 paisa.
    expect(res.body.data.aggregates.monthlyTotal).toBe(79900);
    expect(res.body.data.aggregates.yearlyTotal).toBe(79900 * 12);
  });

  it('filters by name search', async () => {
    const { cookie } = await createUserWithAuth();
    await createSub(cookie, { name: 'Netflix' });
    await createSub(cookie, { name: 'Spotify' });

    const res = await request(app)
      .get('/api/subscriptions')
      .query({ search: 'net' })
      .set('Cookie', cookie);

    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].name).toBe('Netflix');
  });
});

describe('ownership scoping', () => {
  it('returns 404 (not 403) when accessing another user\'s subscription', async () => {
    const a = await createUserWithAuth();
    const b = await createUserWithAuth();
    const created = await createSub(a.cookie);
    const id = created.body.data.subscription.id ?? created.body.data.subscription._id;

    const res = await request(app).get(`/api/subscriptions/${id}`).set('Cookie', b.cookie);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('cannot update another user\'s subscription', async () => {
    const a = await createUserWithAuth();
    const b = await createUserWithAuth();
    const created = await createSub(a.cookie);
    const id = created.body.data.subscription.id ?? created.body.data.subscription._id;

    const res = await request(app)
      .patch(`/api/subscriptions/${id}`)
      .set('Cookie', b.cookie)
      .send({ amount: 999 });
    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/subscriptions/:id', () => {
  it('appends priceHistory and enqueues a priceIncrease notification when the amount rises', async () => {
    const { cookie, userId } = await createUserWithAuth();
    const created = await createSub(cookie, { amount: 699 });
    const id = created.body.data.subscription.id ?? created.body.data.subscription._id;

    const res = await request(app)
      .patch(`/api/subscriptions/${id}`)
      .set('Cookie', cookie)
      .send({ amount: 799 });

    expect(res.status).toBe(200);
    expect(res.body.data.subscription.amount).toBe(79900);
    expect(res.body.data.subscription.priceHistory).toHaveLength(1);
    expect(res.body.data.subscription.priceHistory[0].amount).toBe(69900);

    const notifications = await Notification.find({ userId, type: 'priceIncrease' });
    expect(notifications).toHaveLength(1);
  });
});

describe('pause / resume / delete', () => {
  it('pauses and resumes a subscription', async () => {
    const { cookie } = await createUserWithAuth();
    const created = await createSub(cookie);
    const id = created.body.data.subscription.id ?? created.body.data.subscription._id;

    const paused = await request(app)
      .patch(`/api/subscriptions/${id}/pause`)
      .set('Cookie', cookie);
    expect(paused.body.data.subscription.status).toBe('paused');

    const resumed = await request(app)
      .patch(`/api/subscriptions/${id}/resume`)
      .set('Cookie', cookie);
    expect(resumed.body.data.subscription.status).toBe('active');
  });

  it('soft-deletes by default and hard-deletes with ?permanent=true', async () => {
    const { cookie } = await createUserWithAuth();
    const created = await createSub(cookie);
    const id = created.body.data.subscription.id ?? created.body.data.subscription._id;

    await request(app).delete(`/api/subscriptions/${id}`).set('Cookie', cookie);
    expect((await Subscription.findById(id))?.status).toBe('cancelled');

    await request(app).delete(`/api/subscriptions/${id}?permanent=true`).set('Cookie', cookie);
    expect(await Subscription.findById(id)).toBeNull();
  });
});

describe('POST /api/subscriptions/bulk', () => {
  it('pauses multiple subscriptions', async () => {
    const { cookie } = await createUserWithAuth();
    const a = await createSub(cookie, { name: 'A' });
    const b = await createSub(cookie, { name: 'B' });
    const ids = [
      a.body.data.subscription.id ?? a.body.data.subscription._id,
      b.body.data.subscription.id ?? b.body.data.subscription._id,
    ];

    const res = await request(app)
      .post('/api/subscriptions/bulk')
      .set('Cookie', cookie)
      .send({ action: 'pause', ids });

    expect(res.status).toBe(200);
    expect(res.body.data.modified).toBe(2);
  });
});
