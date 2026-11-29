import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';
import { query } from '../db';

/**
 * 1. Object Storage Adapter (Local Sandbox / S3-compatible interface)
 */
export function resolveStoragePath(storageKey: string): string {
  const safeKey = storageKey.replace(/^\/+/, '').replace(/\.\./g, '');
  return path.resolve(env.MEDIA_STORAGE_DIR, safeKey);
}

export function saveToObjectStorage(storageKey: string, buffer: Buffer): { key: string; sha256: string; size: number } {
  const fullPath = resolveStoragePath(storageKey);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, buffer);
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return { key: storageKey, sha256, size: buffer.length };
}

/**
 * 2. CDN Signed URL Generator (Short-lived token binding)
 */
export function buildSignedStreamUrl(storageKey: string, playbackToken: string): string {
  const cleanKey = storageKey.replace(/^\/+/, '');
  return `${env.CDN_BASE_URL}/${cleanKey}?token=${encodeURIComponent(playbackToken)}`;
}

/**
 * 3. Payment Sandbox Integration with Idempotency & Webhook HMAC Verification
 */
export interface SandboxPaymentRequest {
  userId: string;
  amountCents: number;
  idempotencyKey: string;
  cardLast4?: string;
  simulateFailure?: boolean;
}

export interface SandboxPaymentResult {
  providerTxId: string;
  status: 'succeeded' | 'failed';
  amountCents: number;
}

export function verifyWebhookSignature(payloadBody: string, signatureHeader: string | undefined): boolean {
  if (!signatureHeader) return false;
  const expected = crypto
    .createHmac('sha256', env.WEBHOOK_HMAC_SECRET)
    .update(payloadBody)
    .digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf-8');
  const actualBuf = Buffer.from(signatureHeader, 'utf-8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function processSandboxPayment(req: SandboxPaymentRequest): Promise<SandboxPaymentResult> {
  if (req.simulateFailure || req.cardLast4 === '0000') {
    return {
      providerTxId: `sp_fail_${uuidv4().slice(0, 12)}`,
      status: 'failed',
      amountCents: req.amountCents,
    };
  }
  return {
    providerTxId: `sp_tx_${uuidv4().slice(0, 12)}`,
    status: 'succeeded',
    amountCents: req.amountCents,
  };
}

/**
 * 4. Email Notification Sandbox (Persisted to email_notifications table)
 */
export async function sendSandboxEmail(
  recipientEmail: string,
  subject: string,
  template: string,
  payload: Record<string, unknown>
): Promise<void> {
  await query(
    `INSERT INTO email_notifications (id, recipient_email, subject, template, status, payload)
     VALUES ($1, $2, $3, $4, 'sent', $5::jsonb)`,
    [uuidv4(), recipientEmail, subject, template, JSON.stringify(payload)]
  );
}

/**
 * 5. Python FastAPI Media & Recommendations Client (Timeouts + Retries + Fallback)
 */
async function fetchWithRetry(url: string, init: RequestInit, retries = 2, timeoutMs = 4500): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        ...init,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Key': env.MEDIA_SERVICE_API_KEY,
          ...(init.headers ?? {}),
        },
      });
      clearTimeout(timer);
      if (res.ok || res.status < 500) {
        return res;
      }
      lastErr = new Error(`Upstream status ${res.status}`);
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
    }
  }
  throw lastErr;
}

export async function callPythonMediaProcess(payload: {
  assetId: string;
  storageKey: string;
  idempotencyKey: string;
}): Promise<{
  ok: boolean;
  metadata?: { duration_seconds: number; width: number; height: number; video_codec: string; audio_codec: string };
  thumbnailKey?: string;
  renditions?: Array<{ quality: string; bitrate_kbps: number; storage_key: string }>;
  error?: string;
}> {
  try {
    const res = await fetchWithRetry(`${env.MEDIA_SERVICE_URL}/api/media/process`, {
      method: 'POST',
      body: JSON.stringify({
        asset_id: payload.assetId,
        storage_key: payload.storageKey,
        idempotency_key: payload.idempotencyKey,
      }),
    });
    if (!res.ok) {
      return { ok: false, error: `Media service returned ${res.status}` };
    }
    const data = (await res.json()) as {
      metadata: { duration_seconds: number; width: number; height: number; video_codec: string; audio_codec: string };
      thumbnail_key: string;
      renditions: Array<{ quality: string; bitrate_kbps: number; storage_key: string }>;
    };
    return {
      ok: true,
      metadata: data.metadata,
      thumbnailKey: data.thumbnail_key,
      renditions: data.renditions,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Media processor unreachable',
    };
  }
}

export async function callPythonRecommendations(payload: {
  userId: string;
  watchedContentIds: string[];
  watchedCategories: string[];
  catalog: Array<{ id: string; title: string; categories: string[]; trending_score: number; imdb_rating: number }>;
  limit: number;
}): Promise<{ items: Array<{ content_id: string; score: number; reason: string }>; source: 'fastapi' | 'fallback' }> {
  try {
    const res = await fetchWithRetry(
      `${env.MEDIA_SERVICE_URL}/api/recommendations/rank`,
      {
        method: 'POST',
        body: JSON.stringify({
          user_id: payload.userId,
          watched_content_ids: payload.watchedContentIds,
          watched_categories: payload.watchedCategories,
          catalog: payload.catalog,
          limit: payload.limit,
        }),
      },
      1,
      2500
    );
    if (res.ok) {
      const data = (await res.json()) as {
        recommendations: Array<{ content_id: string; score: number; reason: string }>;
      };
      return { items: data.recommendations, source: 'fastapi' };
    }
  } catch {
    // Graceful fallback below
  }

  // Deterministic safe fallback if FastAPI is temporarily unavailable
  const watchedSet = new Set(payload.watchedContentIds);
  const catSet = new Set(payload.watchedCategories);
  const ranked = payload.catalog
    .filter((c) => !watchedSet.has(c.id))
    .map((c) => {
      const catBoost = c.categories.some((cat) => catSet.has(cat)) ? 20 : 0;
      return {
        content_id: c.id,
        score: Number((c.trending_score + c.imdb_rating * 2 + catBoost).toFixed(2)),
        reason: catBoost > 0 ? 'Matches your recently watched genres' : 'Popular on StreamSphere',
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, payload.limit);

  return { items: ranked, source: 'fallback' };
}
