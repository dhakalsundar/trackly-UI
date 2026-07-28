import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { Notification, Service, User } from '../models';
import { getHealthStatus } from '../services/health.service';
import { listServices } from '../services/catalog.service';
import * as authService from '../services/auth.service';
import * as notifications from '../services/notification.service';
import { runJob, startScheduler, stopScheduler } from '../jobs/scheduler';
import { createUserWithAuth } from './helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from './helpers/test-db';

const app = createApp();

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

describe('health + catalog services', () => {
  it('reports health status', () => {
    const status = getHealthStatus();
    expect(status).toHaveProperty('status');
    expect(status).toHaveProperty('uptime');
  });

  it('lists catalog services with search', async () => {
    await Service.create({ name: 'Netflix', slug: 'netflix', category: 'Streaming', defaultPrice: 69900 });
    await Service.create({ name: 'Spotify', slug: 'spotify', category: 'Music', defaultPrice: 45000 });
    const all = await listServices();
    expect(all.length).toBe(2);
    const filtered = await listServices('net');
    expect(filtered).toHaveLength(1);
  });
});

describe('auth.service flows', () => {
  it('registers a verified user directly and resets the password', async () => {
    await authService.register({ name: 'Ada', email: 'ada@test.com', password: 'Password1' });
    const user = await User.findOne({ email: 'ada@test.com' });
    expect(user?.emailVerified).toBe(true);

    await authService.forgotPassword({ email: 'ada@test.com' });
    const withToken = await User.findOne({ email: 'ada@test.com' }).select('+passwordResetToken');
    expect(withToken?.passwordResetToken).toBeTruthy();
  });

  it('resends a code and verifies a legacy unverified account', async () => {
    await User.create({
      name: 'Legacy',
      email: 'legacy@test.com',
      passwordHash: 'x',
      emailVerified: false,
    });
    await authService.resendCode({ email: 'legacy@test.com' });
    const user = await User.findOne({ email: 'legacy@test.com' }).select('+verificationCode');
    expect(user?.verificationCode).toBeTruthy();

    await authService.verifyEmail({ email: 'legacy@test.com', code: user!.verificationCode as string });
    const verified = await User.findOne({ email: 'legacy@test.com' });
    expect(verified?.emailVerified).toBe(true);
  });
});

describe('notification.service center', () => {
  it('handles preferences, read-all, delete, and test', async () => {
    const { userId, cookie } = await createUserWithAuth();

    const prefs = await notifications.getPreferences(userId);
    expect(prefs.reminderDays).toEqual([7, 1]);
    await notifications.updatePreferences(userId, { reminderDays: [3], channels: { email: false } });
    const after = await notifications.getPreferences(userId);
    expect(after.reminderDays).toEqual([3]);
    expect(after.channels.email).toBe(false);

    const created = await notifications.sendTest(userId);
    expect(created.title).toBe('Test notification');

    await request(app).post('/api/notifications/read-all').set('Cookie', cookie);
    const list = await notifications.listNotifications(userId, {});
    expect(list.unreadCount).toBe(0);

    const del = await request(app).delete(`/api/notifications/${created.id}`).set('Cookie', cookie);
    expect(del.status).toBe(200);
    expect(await Notification.countDocuments({ userId })).toBe(0);
  });
});

describe('scheduler', () => {
  it('starts and stops without error', () => {
    expect(() => startScheduler()).not.toThrow();
    expect(() => stopScheduler()).not.toThrow();
  });

  it('runJob logs success and swallows failures', async () => {
    await expect(runJob('ok', async () => 3)).resolves.toBeUndefined();
    await expect(runJob('boom', async () => { throw new Error('fail'); })).resolves.toBeUndefined();
  });
});
