import { v4 as uuidv4 } from 'uuid';
import { query } from '../db';

export interface AuditInput {
  actorId?: string | null;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  requestId?: string;
  ipAddress?: string;
  metadata?: Record<string, unknown>;
}

export async function recordAuditLog(input: AuditInput): Promise<void> {
  try {
    await query(
      `INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, request_id, ip_address, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
      [
        uuidv4(),
        input.actorId ?? null,
        input.actorRole ?? 'anonymous',
        input.action,
        input.entityType,
        input.entityId ?? null,
        input.requestId ?? null,
        input.ipAddress ?? null,
        JSON.stringify(input.metadata ?? {}),
      ]
    );
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('Failed to record audit log:', err);
    }
  }
}
