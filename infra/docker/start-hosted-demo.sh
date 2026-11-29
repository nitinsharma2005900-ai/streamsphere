#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?A dedicated PostgreSQL connection is required}"
: "${CORS_ORIGIN:?Configure the Vercel frontend origin}"
: "${JWT_ACCESS_SECRET:?Required}"
: "${JWT_REFRESH_SECRET:?Required}"
: "${PLAYBACK_SIGNING_SECRET:?Required}"
: "${WEBHOOK_HMAC_SECRET:?Required}"
: "${MEDIA_SERVICE_API_KEY:?Required}"
export CDN_BASE_URL="${CDN_BASE_URL:-${RENDER_EXTERNAL_URL:?Public API URL required}/cdn}"
export NODE_ENV=production
export PORT="${PORT:-4000}"
pids=()
cleanup() { for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done; wait || true; }
trap cleanup EXIT
trap 'exit 143' TERM INT
redis-server --bind 127.0.0.1 --save '' --appendonly no --maxmemory 64mb --maxmemory-policy noeviction &
pids+=("$!")
cd /app
/opt/media-venv/bin/uvicorn main:app --app-dir /app/media-app --host 127.0.0.1 --port 8000 &
pids+=("$!")
ready=0
for _ in $(seq 1 40); do
  if redis-cli ping >/dev/null 2>&1 && node -e "fetch('http://127.0.0.1:8000/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"; then
    ready=1
    break
  fi
  sleep 1
done
if [ "$ready" != 1 ]; then echo 'Media or Redis service not ready' >&2; exit 1; fi
cd /app/apps/api
node dist/server.js &
pids+=("$!")
wait -n "${pids[@]}"
