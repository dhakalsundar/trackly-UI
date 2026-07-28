import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { AuditLog, Service, User } from '../models';
import * as adminService from '../services/admin.service';
import { createUserWithAuth } from './helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from './helpers/test-db';

const app = createApp();

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

describe('admin access control', () => {
  it('rejects non-admin users with 403', async () => {
    const { cookie } = await createUserWithAuth('user');
    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(res.status).toBe(403);
  });

  it('allows an admin and never returns passwordHash', async () => {
    const { cookie } = await createUserWithAuth('admin');
    await createUserWithAuth('user');
    const res = await request(app).get('/api/admin/users').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBeGreaterThan(0);
    expect(res.body.data.items[0].passwordHash).toBeUndefined();
  });
});

describe('suspend', () => {
  it('requires a reason and writes an audit log', async () => {
    const admin = await createUserWithAuth('admin');
    const target = await createUserWithAuth('user');

    const noReason = await request(app)
      .patch(`/api/admin/users/${target.userId}/suspend`)
      .set('Cookie', admin.cookie)
      .send({});
    expect(noReason.status).toBe(400);

    const res = await request(app)
      .patch(`/api/admin/users/${target.userId}/suspend`)
      .set('Cookie', admin.cookie)
      .send({ reason: 'Spam activity' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.status).toBe('suspended');

    const log = await AuditLog.findOne({ action: 'user.suspend' });
    expect(log).toBeTruthy();
    expect((log?.meta as { reason?: string })?.reason).toBe('Spam activity');
  });
});

describe('superadmin guardrails', () => {
  it('prevents a superadmin from deleting themselves', async () => {
    const superadmin = await createUserWithAuth('superadmin');
    const res = await request(app)
      .delete(`/api/admin/users/${superadmin.userId}`)
      .set('Cookie', superadmin.cookie);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('SELF_DELETE');
  });

  it('prevents demoting the last superadmin (service guard)', async () => {
    const sole = await User.create({
      name: 'Sole Super',
      email: 'sole@test.com',
      passwordHash: 'x',
      role: 'superadmin',
      emailVerified: true,
    });
    const actor = await User.create({
      name: 'Actor',
      email: 'actor@test.com',
      passwordHash: 'x',
      role: 'admin',
      emailVerified: true,
    });

    await expect(
      adminService.changeRole(actor.id as string, sole.id as string, 'admin'),
    ).rejects.toThrow(/last superadmin/i);

    await expect(
      adminService.deleteUser(actor.id as string, sole.id as string),
    ).rejects.toThrow(/last superadmin/i);
  });
});

describe('services CRUD', () => {
  it('creates a service and rejects a duplicate slug', async () => {
    const { cookie } = await createUserWithAuth('admin');

    const created = await request(app)
      .post('/api/admin/services')
      .set('Cookie', cookie)
      .send({ name: 'Hulu', slug: 'hulu', category: 'Streaming', defaultPrice: 500 });
    expect(created.status).toBe(201);
    expect(created.body.data.service.defaultPrice).toBe(50000); // paisa

    const dup = await request(app)
      .post('/api/admin/services')
      .set('Cookie', cookie)
      .send({ name: 'Hulu 2', slug: 'hulu', category: 'Streaming' });
    expect(dup.status).toBe(409);
    expect(await Service.countDocuments()).toBe(1);
  });
});

describe('broadcast', () => {
  it('estimates reach on dryRun and queues notifications otherwise', async () => {
    const { cookie } = await createUserWithAuth('admin');
    await createUserWithAuth('user');
    await createUserWithAuth('user');

    const dry = await request(app)
      .post('/api/admin/broadcast?dryRun=true')
      .set('Cookie', cookie)
      .send({ audience: 'all', title: 'Hello', body: 'Update' });
    expect(dry.body.data.reach).toBeGreaterThanOrEqual(3);
    expect(dry.body.data.queued).toBe(0);

    const send = await request(app)
      .post('/api/admin/broadcast')
      .set('Cookie', cookie)
      .send({ audience: 'all', title: 'Hello', body: 'Update' });
    expect(send.body.data.queued).toBe(send.body.data.reach);
  });
});
