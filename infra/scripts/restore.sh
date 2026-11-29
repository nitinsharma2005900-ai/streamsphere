#!/usr/bin/env bash
set -euo pipefail

DUMP_FILE="${1:?Usage: restore.sh <path-to-dump>}"
echo "[restore] Restoring PostgreSQL from $DUMP_FILE..."
pg_restore --clean --if-exists --no-owner -d "${DATABASE_URL:?DATABASE_URL must be set}" "$DUMP_FILE"
echo "[restore] Verification query:"
psql "$DATABASE_URL" -c "SELECT COUNT(*) AS content_count FROM content;"
