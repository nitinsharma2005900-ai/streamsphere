import fs from 'fs';
import path from 'path';
import { Pool, PoolClient, QueryResult } from 'pg';
import { PGlite } from '@electric-sql/pglite';
import { env } from '../config/env';

export interface DbQueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

export interface DbClient {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<DbQueryResult<T>>;
}

let pgPool: Pool | null = null;
let pgliteInstance: PGlite | null = null;
let initPromise: Promise<void> | null = null;

function isPgliteUrl(url: string): boolean {
  return url.startsWith('pglite://') || url.startsWith('memory://');
}

async function ensureInitialized(): Promise<void> {
  if (pgPool || pgliteInstance) return;
  if (!initPromise) {
    initPromise = (async () => {
      if (isPgliteUrl(env.DATABASE_URL)) {
        if (env.DATABASE_URL === 'memory://') {
          pgliteInstance = new PGlite();
        } else {
          const rawDir = env.DATABASE_URL.replace('pglite://', '');
          const resolvedDir = path.isAbsolute(rawDir)
            ? rawDir
            : path.resolve(process.cwd(), rawDir);
          fs.mkdirSync(path.dirname(resolvedDir), { recursive: true });
          pgliteInstance = new PGlite(resolvedDir);
        }
        await pgliteInstance.waitReady;
      } else {
        pgPool = new Pool({
          connectionString: env.DATABASE_URL,
          max: 20,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 5000,
        });
      }
    })();
  }
  await initPromise;
}

export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<DbQueryResult<T>> {
  await ensureInitialized();
  if (pgliteInstance) {
    const res = await pgliteInstance.query<T>(sql, params);
    return {
      rows: res.rows,
      rowCount: res.affectedRows ?? res.rows.length,
    };
  }
  const res: QueryResult<T & Record<string, unknown>> = await pgPool!.query(sql, params);
  return {
    rows: res.rows,
    rowCount: res.rowCount ?? res.rows.length,
  };
}

export async function execSql(sql: string): Promise<void> {
  await ensureInitialized();
  if (pgliteInstance) {
    await pgliteInstance.exec(sql);
    return;
  }
  await pgPool!.query(sql);
}

export async function withTransaction<T>(fn: (client: DbClient) => Promise<T>): Promise<T> {
  await ensureInitialized();
  if (pgliteInstance) {
    return pgliteInstance.transaction(async (tx) => {
      const wrapped: DbClient = {
        async query<R = Record<string, unknown>>(sql: string, params: unknown[] = []) {
          const res = await tx.query<R>(sql, params);
          return {
            rows: res.rows,
            rowCount: res.affectedRows ?? res.rows.length,
          };
        },
      };
      return fn(wrapped);
    });
  }

  const client: PoolClient = await pgPool!.connect();
  try {
    await client.query('BEGIN');
    const wrapped: DbClient = {
      async query<R = Record<string, unknown>>(sql: string, params: unknown[] = []) {
        const res = await client.query(sql, params);
        return {
          rows: res.rows as R[],
          rowCount: res.rowCount ?? res.rows.length,
        };
      },
    };
    const result = await fn(wrapped);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function checkDatabaseHealth(): Promise<{ ok: boolean; engine: string; latencyMs: number }> {
  const start = Date.now();
  try {
    await query('SELECT 1 AS ok');
    return {
      ok: true,
      engine: pgliteInstance ? 'pglite-postgres' : 'postgresql',
      latencyMs: Date.now() - start,
    };
  } catch {
    return {
      ok: false,
      engine: pgliteInstance ? 'pglite-postgres' : 'postgresql',
      latencyMs: Date.now() - start,
    };
  }
}

export async function closeDatabase(): Promise<void> {
  if (pgliteInstance) {
    await pgliteInstance.close();
    pgliteInstance = null;
  }
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
  initPromise = null;
}
