import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { User } from '../models';
import { clearTestDb, connectTestDb, disconnectTestDb } from './helpers/test-db';

const app = createApp();

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

function getCookie(res: { headers: Record<string, unknown> }, name: string): string | undefined {
  const raw = res.headers['set-cookie'];
  if (!Array.isArray(raw)) return undefined;
  const found = (raw as string[]).find((c) => c.startsWith(`${name}=`));
  return found?.split(';')[0];
}

async function register(email: string): Promise<request.Response> {
  return request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'Password1' });
}

describe('POST /api/auth/register', () => {
  it('creates a verified account and logs in directly', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'ada@test.com', password: 'Password1' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('ada@test.com');
    expect(getCookie(res, 'accessToken')).toBeDefined();
    expect(getCookie(res, 'refreshToken')).toBeDefined();

    const user = await User.findOne({ email: 'ada@test.com' });
    expect(user).toBeTruthy();
    expect(user?.emailVerified).toBe(true);
  });

  it('rejects an invalid password with a validation error', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'ada2@test.com', password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a duplicate email with EMAIL_IN_USE', async () => {
    await register('dup@test.com');
    const res = await register('dup@test.com');

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_IN_USE');
  });
});

describe('POST /api/auth/login', () => {
  it('logs in a registered user', async () => {
    await register('login@test.com');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@test.com', password: 'Password1' });

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('login@test.com');
    expect(getCookie(res, 'accessToken')).toBeDefined();
  });

  it('rejects a wrong password with INVALID_CREDENTIALS', async () => {
    await register('wrongpw@test.com');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'wrongpw@test.com', password: 'Wrongpass1' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects login for an unverified account with EMAIL_NOT_VERIFIED', async () => {
    await User.create({
      name: 'Legacy User',
      email: 'unverified@test.com',
      passwordHash: await bcrypt.hash('Password1', 10),
      emailVerified: false,
    });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'unverified@test.com', password: 'Password1' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });
});

describe('POST /api/auth/verify-email', () => {
  it('verifies a legacy unverified account and issues auth cookies', async () => {
    const user = await User.create({
      name: 'Legacy User',
      email: 'legacy@test.com',
      passwordHash: await bcrypt.hash('Password1', 10),
      emailVerified: false,
      verificationCode: '123456',
      verificationExpiresAt: new Date(Date.now() + 60_000),
    });

    const res = await request(app)
      .post('/api/auth/verify-email')
      .send({ email: user.email, code: '123456' });

    expect(res.status).toBe(200);
    expect(getCookie(res, 'accessToken')).toBeDefined();
    expect(getCookie(res, 'refreshToken')).toBeDefined();

    const updated = await User.findOne({ email: 'legacy@test.com' });
    expect(updated?.emailVerified).toBe(true);
  });
});

describe('POST /api/auth/refresh', () => {
  it('rotates the refresh token', async () => {
    const registerRes = await register('rotate@test.com');
    const refresh1 = getCookie(registerRes, 'refreshToken');
    expect(refresh1).toBeDefined();

    const res = await request(app).post('/api/auth/refresh').set('Cookie', refresh1 as string);
    expect(res.status).toBe(200);

    const refresh2 = getCookie(res, 'refreshToken');
    expect(refresh2).toBeDefined();
    expect(refresh2).not.toBe(refresh1);
  });

  it('detects reuse of a rotated refresh token and invalidates the family', async () => {
    const registerRes = await register('reuse@test.com');
    const refresh1 = getCookie(registerRes, 'refreshToken') as string;

    const rotated = await request(app).post('/api/auth/refresh').set('Cookie', refresh1);
    const refresh2 = getCookie(rotated, 'refreshToken') as string;

    // Reusing the old (already-rotated) token is detected.
    const reuse = await request(app).post('/api/auth/refresh').set('Cookie', refresh1);
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe('TOKEN_REUSE_DETECTED');

    // The whole family is invalidated: even the valid rotated token no longer works.
    const after = await request(app).post('/api/auth/refresh').set('Cookie', refresh2);
    expect(after.status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns the current user with a valid token', async () => {
    const registerRes = await register('me@test.com');
    const access = getCookie(registerRes, 'accessToken') as string;

    const res = await request(app).get('/api/auth/me').set('Cookie', access);
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('me@test.com');
  });
});
