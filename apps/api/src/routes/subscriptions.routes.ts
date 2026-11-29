import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { query, withTransaction } from '../db';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/requestContext';
import { recordAuditLog } from '../services/auditService';
import {
  processSandboxPayment,
  sendSandboxEmail,
  verifyWebhookSignature,
} from '../services/integrationsService';

const router = Router();

const checkoutSchema = z.object({
  planCode: z.enum(['basic', 'standard', 'ultra']),
  idempotencyKey: z.string().min(4).max(128).optional(),
  cardLast4: z.string().length(4).default('4242'),
  simulateFailure: z.boolean().optional(),
});

router.get('/plans', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, code, name, description, price_cents, billing_interval, max_concurrent_devices, max_quality, features
       FROM subscription_plans WHERE is_active = TRUE ORDER BY price_cents ASC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/current', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const subRes = await query(
      `SELECT s.id, s.status, s.current_period_start, s.current_period_end, s.cancel_at_period_end,
              p.code AS plan_code, p.name AS plan_name, p.price_cents, p.max_concurrent_devices, p.max_quality, p.features
       FROM subscriptions s
       JOIN subscription_plans p ON p.id = s.plan_id
       WHERE s.user_id = $1
       ORDER BY s.created_at DESC
       LIMIT 1`,
      [req.user!.id]
    );

    const entRes = await query(
      `SELECT id, max_devices, max_quality, status, valid_from, valid_until
       FROM entitlements WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`,
      [req.user!.id]
    );

    const txRes = await query(
      `SELECT id, amount_cents, currency, status, provider, provider_tx_id, created_at
       FROM payment_transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
      [req.user!.id]
    );

    res.json({
      success: true,
      data: {
        subscription: subRes.rows[0] ?? null,
        entitlement: entRes.rows[0] ?? null,
        transactions: txRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/checkout', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = checkoutSchema.parse(req.body);
    const idempotencyKey = body.idempotencyKey ?? `chk-${req.user!.id}-${uuidv4()}`;
    const userId = req.user!.id;

    // Idempotency check
    const existing = await query('SELECT id, status FROM subscriptions WHERE idempotency_key = $1', [
      idempotencyKey,
    ]);
    if (existing.rows[0]) {
      res.json({ success: true, data: existing.rows[0], deduplicated: true });
      return;
    }

    const planRes = await query<{
      id: string;
      code: string;
      name: string;
      price_cents: number;
      max_concurrent_devices: number;
      max_quality: string;
    }>('SELECT id, code, name, price_cents, max_concurrent_devices, max_quality FROM subscription_plans WHERE code = $1', [
      body.planCode,
    ]);
    const plan = planRes.rows[0];
    if (!plan) {
      throw new AppError(404, 'PLAN_NOT_FOUND', 'Subscription plan not found');
    }

    const payment = await processSandboxPayment({
      userId,
      amountCents: plan.price_cents,
      idempotencyKey,
      cardLast4: body.cardLast4,
      simulateFailure: body.simulateFailure,
    });

    if (payment.status === 'failed') {
      await query(
        `INSERT INTO payment_transactions (id, user_id, amount_cents, status, provider_tx_id, idempotency_key)
         VALUES ($1, $2, $3, 'failed', $4, $5)`,
        [uuidv4(), userId, plan.price_cents, payment.providerTxId, `pay-${idempotencyKey}`]
      );
      throw new AppError(402, 'PAYMENT_FAILED', 'Sandbox payment was declined');
    }

    const subId = uuidv4();
    await withTransaction(async (tx) => {
      // Expire any previous active subscriptions/entitlements for this user
      await tx.query(
        `UPDATE subscriptions SET status = 'canceled', updated_at = NOW() WHERE user_id = $1 AND status = 'active'`,
        [userId]
      );
      await tx.query(
        `UPDATE entitlements SET status = 'revoked', updated_at = NOW() WHERE user_id = $1 AND status = 'active'`,
        [userId]
      );

      await tx.query(
        `INSERT INTO subscriptions (id, user_id, plan_id, status, current_period_start, current_period_end, idempotency_key)
         VALUES ($1, $2, $3, 'active', NOW(), NOW() + INTERVAL '30 days', $4)`,
        [subId, userId, plan.id, idempotencyKey]
      );

      await tx.query(
        `INSERT INTO entitlements (id, user_id, subscription_id, max_devices, max_quality, status, valid_from, valid_until)
         VALUES ($1, $2, $3, $4, $5, 'active', NOW(), NOW() + INTERVAL '30 days')`,
        [uuidv4(), userId, subId, plan.max_concurrent_devices, plan.max_quality]
      );

      await tx.query(
        `INSERT INTO payment_transactions (id, user_id, subscription_id, amount_cents, currency, status, provider_tx_id, idempotency_key)
         VALUES ($1, $2, $3, $4, 'INR', 'succeeded', $5, $6)`,
        [uuidv4(), userId, subId, plan.price_cents, payment.providerTxId, `pay-${idempotencyKey}`]
      );
    });

    await sendSandboxEmail(req.user!.email, `Welcome to ${plan.name}`, 'subscription_activated', {
      planCode: plan.code,
      amountCents: plan.price_cents,
      providerTxId: payment.providerTxId,
    });

    await recordAuditLog({
      actorId: userId,
      actorRole: req.user!.role,
      action: 'SUBSCRIPTION_ACTIVATED',
      entityType: 'subscription',
      entityId: subId,
      requestId: req.requestId,
      metadata: { planCode: plan.code, providerTxId: payment.providerTxId },
    });

    res.status(201).json({
      success: true,
      data: {
        subscriptionId: subId,
        planCode: plan.code,
        status: 'active',
        providerTxId: payment.providerTxId,
      },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid checkout payload', err.flatten()));
      return;
    }
    next(err);
  }
});

router.post('/cancel', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const immediate = Boolean(req.body?.immediate);
    const userId = req.user!.id;

    await withTransaction(async (tx) => {
      if (immediate) {
        await tx.query(
          `UPDATE subscriptions SET status = 'expired', cancel_at_period_end = TRUE, current_period_end = NOW(), updated_at = NOW()
           WHERE user_id = $1 AND status = 'active'`,
          [userId]
        );
        await tx.query(
          `UPDATE entitlements SET status = 'expired', valid_until = NOW(), updated_at = NOW()
           WHERE user_id = $1 AND status = 'active'`,
          [userId]
        );
        await tx.query(
          `UPDATE playback_sessions SET status = 'revoked', ended_at = NOW()
           WHERE user_id = $1 AND status = 'active'`,
          [userId]
        );
      } else {
        await tx.query(
          `UPDATE subscriptions SET cancel_at_period_end = TRUE, updated_at = NOW()
           WHERE user_id = $1 AND status = 'active'`,
          [userId]
        );
      }
    });

    await recordAuditLog({
      actorId: userId,
      actorRole: req.user!.role,
      action: immediate ? 'SUBSCRIPTION_EXPIRED_IMMEDIATE' : 'SUBSCRIPTION_CANCEL_SCHEDULED',
      entityType: 'subscription',
      requestId: req.requestId,
    });

    res.json({ success: true, data: { canceled: true, immediate } });
  } catch (err) {
    next(err);
  }
});

router.post('/webhook', async (req, res, next) => {
  try {
    const sig = req.header('x-streamsphere-signature');
    const rawBody = JSON.stringify(req.body ?? {});
    if (!verifyWebhookSignature(rawBody, sig)) {
      throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Webhook HMAC signature verification failed');
    }

    const eventType = String(req.body?.event ?? '');
    const userId = String(req.body?.userId ?? '');
    if (eventType === 'subscription.expired' && userId) {
      await withTransaction(async (tx) => {
        await tx.query(
          `UPDATE subscriptions SET status = 'expired', updated_at = NOW() WHERE user_id = $1 AND status = 'active'`,
          [userId]
        );
        await tx.query(
          `UPDATE entitlements SET status = 'expired', valid_until = NOW(), updated_at = NOW() WHERE user_id = $1 AND status = 'active'`,
          [userId]
        );
        await tx.query(
          `UPDATE playback_sessions SET status = 'revoked', ended_at = NOW() WHERE user_id = $1 AND status = 'active'`,
          [userId]
        );
      });
    }

    res.json({ success: true, received: true });
  } catch (err) {
    next(err);
  }
});

router.get('/devices', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { rows } = await query(
      `SELECT d.id, d.device_fingerprint, d.device_name, d.device_type, d.os_name, d.browser_name,
              d.last_ip, d.last_seen_at, d.is_revoked,
              (SELECT COUNT(*)::int FROM playback_sessions ps WHERE ps.device_id = d.id AND ps.status = 'active' AND ps.expires_at > NOW()) AS active_sessions
       FROM devices d
       WHERE d.user_id = $1
       ORDER BY d.last_seen_at DESC`,
      [req.user!.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.delete('/devices/:deviceId', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    await withTransaction(async (tx) => {
      const updated = await tx.query(
        `UPDATE devices SET is_revoked = TRUE WHERE id = $1 AND user_id = $2 RETURNING id`,
        [req.params.deviceId, req.user!.id]
      );
      if (!updated.rows[0]) {
        throw new AppError(404, 'DEVICE_NOT_FOUND', 'Device not found');
      }
      await tx.query(
        `UPDATE playback_sessions SET status = 'revoked', ended_at = NOW()
         WHERE device_id = $1 AND user_id = $2 AND status = 'active'`,
        [req.params.deviceId, req.user!.id]
      );
    });
    res.json({ success: true, data: { revoked: true } });
  } catch (err) {
    next(err);
  }
});

export default router;
