#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "[backup] Dumping PostgreSQL database..."
pg_dump "${DATABASE_URL:?DATABASE_URL must be set}" -Fc -f "$BACKUP_DIR/streamsphere_${TIMESTAMP}.dump"

echo "[backup] Archiving media storage metadata..."
tar -czf "$BACKUP_DIR/storage_${TIMESTAMP}.tar.gz" -C "${MEDIA_STORAGE_DIR:-./storage}" .

echo "[backup] Completed: $BACKUP_DIR/streamsphere_${TIMESTAMP}.dump"
