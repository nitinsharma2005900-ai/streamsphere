import crypto from 'crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'memory://';
process.env.REDIS_URL = '';

import { createApp } from '../src/app';
import { closeDatabase, query } from '../src/db';
import { runSeed } from '../src/db/seed';
import { env } from '../src/config/env';

const app = createApp();

let viewerToken = '';
let basicToken = '';
let expiredToken = '';
let editorToken = '';
let mediaOpsToken = '';
let supportToken = '';
let adminToken = '';
let ultraContentId = '';
let basicContentId = '';

beforeAll(async () => {
  await runSeed();

  const login = async (email: string) => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'StreamSphere#2026' });
    expect(res.status).toBe(200);
    return res.body.data.accessToken as string;
  };

  viewerToken = await login('viewer@streamsphere.local');
  basicToken = await login('basic@streamsphere.local');
  expiredToken = await login('expired@streamsphere.local');
  editorToken = await login('editor@streamsphere.local');
  mediaOpsToken = await login('mediaops@streamsphere.local');
  supportToken = await login('support@streamsphere.local');
  adminToken = await login('admin@streamsphere.local');

  const ultraRes = await query<{ id: string }>(
    `SELECT id FROM content WHERE required_plan_code = 'ultra' LIMIT 1`
  );
  ultraContentId = ultraRes.rows[0].id;

  const basicRes = await query<{ id: string }>(
    `SELECT id FROM content WHERE required_plan_code = 'basic' LIMIT 1`
  );
  basicContentId = basicRes.rows[0].id;
});

afterAll(async () => {
  await closeDatabase();
});

describe('StreamSphere Backend APIs & Security Suite', () => {
  it('returns health and readiness probes', async () => {
    const h = await request(app).get('/health');
    expect(h.status).toBe(200);
    expect(h.body.ok).toBe(true);

    const r = await request(app).get('/ready');
    expect(r.status).toBe(200);
    expect(r.body.database.ok).toBe(true);
  });

  it('lists seeded catalog with pagination and categories', async () => {
    const cats = await request(app).get('/api/v1/catalog/categories');
    expect(cats.status).toBe(200);
    expect(cats.body.data.length).toBeGreaterThanOrEqual(10);

    const list = await request(app).get('/api/v1/catalog/content?page=1&limit=10');
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBe(10);
    expect(list.body.pagination.total).toBeGreaterThanOrEqual(52);
  });

  it('enforces RBAC across viewer, content_editor, and admin roles', async () => {
    const viewerAdminAttempt = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(viewerAdminAttempt.status).toBe(403);

    const editorContent = await request(app)
      .get('/api/v1/admin/content')
      .set('Authorization', `Bearer ${editorToken}`);
    expect(editorContent.status).toBe(200);

    const adminUsers = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminUsers.status).toBe(200);
    expect(adminUsers.body.data.length).toBeGreaterThanOrEqual(7);
  });

  it('blocks expired subscribers and blocks replay of old signed playback URLs', async () => {
    // 1. Expired user cannot authorize playback
    const denied = await request(app)
      .post('/api/v1/playback/authorize')
      .set('Authorization', `Bearer ${expiredToken}`)
      .send({ contentId: basicContentId, deviceFingerprint: 'dev-exp-1' });
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('SUBSCRIPTION_REQUIRED');

    // 2. Active viewer authorizes playback & receives signed stream URL
    const authRes = await request(app)
      .post('/api/v1/playback/authorize')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ contentId: basicContentId, deviceFingerprint: 'dev-replay-test' });
    expect(authRes.status).toBe(200);
    const streamUrl = new URL(authRes.body.data.streamUrl);
    const pathWithQuery = `${streamUrl.pathname}${streamUrl.search}`;

    // 3. Stream works while active
    const streamOk = await request(app).get(pathWithQuery);
    expect([200, 206]).toContain(streamOk.status);

    // 4. Viewer cancels/expires subscription immediately
    const cancelRes = await request(app)
      .post('/api/v1/subscriptions/cancel')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ immediate: true });
    expect(cancelRes.status).toBe(200);

    // 5. Replaying the old signed playback URL MUST fail with 403
    const replayRes = await request(app).get(pathWithQuery);
    expect(replayRes.status).toBe(403);

    // Restore viewer subscription via checkout for subsequent tests
    const restoreRes = await request(app)
      .post('/api/v1/subscriptions/checkout')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ planCode: 'ultra', idempotencyKey: `restore-${Date.now()}` });
    expect(restoreRes.status).toBe(201);
  });

  it('enforces plan tier and concurrent device limits', async () => {
    // Basic user blocked from Ultra content
    const tierBlocked = await request(app)
      .post('/api/v1/playback/authorize')
      .set('Authorization', `Bearer ${basicToken}`)
      .send({ contentId: ultraContentId, deviceFingerprint: 'basic-dev-1' });
    expect(tierBlocked.status).toBe(403);
    expect(tierBlocked.body.error.code).toBe('PLAN_UPGRADE_REQUIRED');

    // Basic user allowed 1st device on Basic content
    const dev1 = await request(app)
      .post('/api/v1/playback/authorize')
      .set('Authorization', `Bearer ${basicToken}`)
      .send({ contentId: basicContentId, deviceFingerprint: 'basic-dev-1' });
    expect(dev1.status).toBe(200);

    // Basic user blocked on 2nd concurrent device
    const dev2 = await request(app)
      .post('/api/v1/playback/authorize')
      .set('Authorization', `Bearer ${basicToken}`)
      .send({ contentId: basicContentId, deviceFingerprint: 'basic-dev-2' });
    expect(dev2.status).toBe(409);
    expect(dev2.body.error.code).toBe('CONCURRENT_DEVICE_LIMIT');
  });

  it('syncs watch progress and manages playlists', async () => {
    const prog = await request(app)
      .post('/api/v1/playback/progress')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ contentId: basicContentId, positionSeconds: 420, durationSeconds: 1200 });
    expect(prog.status).toBe(200);
    expect(prog.body.data.progress_percent).toBe(35);

    const pl = await request(app)
      .post('/api/v1/playlists')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'QA Test Playlist', description: 'Integration test list' });
    expect(pl.status).toBe(201);
    const playlistId = pl.body.data.id;

    const addItem = await request(app)
      .post(`/api/v1/playlists/${playlistId}/items`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ contentId: basicContentId });
    expect(addItem.status).toBe(201);
  });

  it('deduplicates duplicate processing jobs and rejects invalid upload types', async () => {
    const badUpload = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('contentId', basicContentId)
      .attach('file', Buffer.from('not-a-video'), { filename: 'bad.txt', contentType: 'text/plain' });
    expect(badUpload.status).toBe(400);
    expect(badUpload.body.error.code).toBe('INVALID_MEDIA_TYPE');

    const uploadOk = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('contentId', basicContentId)
      .field('idempotencyKey', 'dedupe-job-key-001')
      .attach('file', Buffer.from('0000001866747970', 'hex'), { filename: 'clip.mp4', contentType: 'video/mp4' });
    expect(uploadOk.status).toBe(202);
    const assetId = uploadOk.body.data.assetId;

    const dupJob = await request(app)
      .post('/api/v1/admin/jobs/enqueue')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assetId, jobType: 'transcode', idempotencyKey: 'dedupe-job-key-001' });
    expect(dupJob.status).toBe(200);
    expect(dupJob.body.data.deduplicated).toBe(true);
  });

  it('verifies webhook HMAC signature', async () => {
    const payload = { event: 'ping' };
    const badSig = await request(app)
      .post('/api/v1/subscriptions/webhook')
      .set('x-streamsphere-signature', 'invalid-sig')
      .send(payload);
    expect(badSig.status).toBe(401);

    const validSig = crypto
      .createHmac('sha256', env.WEBHOOK_HMAC_SECRET)
      .update(JSON.stringify(payload))
      .digest('hex');
    const okSig = await request(app)
      .post('/api/v1/subscriptions/webhook')
      .set('x-streamsphere-signature', validSig)
      .send(payload);
    expect(okSig.status).toBe(200);
  });

  it('enforces role-specific module permissions across all 5 roles', async () => {
    // Content Editor: allowed categories, blocked from support tickets & admin settings
    const editorCat = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ name: `QA Genre ${Date.now()}`, description: 'Test genre' });
    expect(editorCat.status).toBe(201);

    const editorTickets = await request(app)
      .get('/api/v1/admin/tickets')
      .set('Authorization', `Bearer ${editorToken}`);
    expect(editorTickets.status).toBe(403);

    // Media Ops: allowed assets & playback monitoring, blocked from payments
    const mediaAssets = await request(app)
      .get('/api/v1/admin/assets')
      .set('Authorization', `Bearer ${mediaOpsToken}`);
    expect(mediaAssets.status).toBe(200);

    const mediaPayments = await request(app)
      .get('/api/v1/admin/payments')
      .set('Authorization', `Bearer ${mediaOpsToken}`);
    expect(mediaPayments.status).toBe(403);

    // Subscription Support: allowed tickets & payments, blocked from platform settings
    const supportTickets = await request(app)
      .get('/api/v1/admin/tickets')
      .set('Authorization', `Bearer ${supportToken}`);
    expect(supportTickets.status).toBe(200);
    expect(supportTickets.body.data.length).toBeGreaterThanOrEqual(1);

    const supportSettings = await request(app)
      .get('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${supportToken}`);
    expect(supportSettings.status).toBe(403);

    // Admin: allowed settings & backup verification
    const adminSettings = await request(app)
      .get('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminSettings.status).toBe(200);

    const adminBackup = await request(app)
      .post('/api/v1/admin/backups/trigger')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminBackup.status).toBe(200);
    expect(adminBackup.body.data.snapshotId).toContain('snap_');
  });
});
