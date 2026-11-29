import fs from 'fs';
import path from 'path';
import { execSql, query, closeDatabase } from './index';

export async function runMigrations(): Promise<string[]> {
  await execSql(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(64) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const distMigrations = path.resolve(__dirname, 'migrations');
  const srcMigrations = path.resolve(__dirname, '../../src/db/migrations');
  const migrationsDir = fs.existsSync(distMigrations) ? distMigrations : srcMigrations;
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const { rows: appliedRows } = await query<{ version: string }>(
    'SELECT version FROM schema_migrations'
  );
  const applied = new Set(appliedRows.map((r) => r.version));

  const newlyApplied: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    await execSql(sql);
    await query('INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT DO NOTHING', [
      file,
    ]);
    newlyApplied.push(file);
  }

  return newlyApplied;
}

if (require.main === module) {
  runMigrations()
    .then((applied) => {
      console.log('Migrations completed:', applied.length ? applied : 'up to date');
      return closeDatabase();
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}
