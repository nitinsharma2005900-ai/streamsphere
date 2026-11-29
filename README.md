# StreamSphere — OTT Video Streaming & Subscription Platform

StreamSphere is a full-stack Indian & Global OTT streaming platform featuring an Obsidian & Crimson Next.js 15 App Router frontend, an Express.js REST API, a Python FastAPI + FFmpeg media processing and recommendations service, PostgreSQL, and Redis/BullMQ.

## Architecture & Documentation
- [System Architecture, ER & Data-Flow Diagrams](docs/architecture.md)
- [Comprehensive Project & Assessment Documentation](docs/project-documentation.md)
- [OpenAPI 3.0 Specification](docs/openapi.yaml)
- [Postman Collection](docs/StreamSphere.postman_collection.json)
- [Changelog](CHANGELOG.md)

## 5-Role RBAC & Dedicated Dashboards
1. **Viewer**: `/browse`, `/movies`, `/series`, `/trending`, `/categories`, `/search`, `/title/[slug]`, `/watch/[id]`, `/continue-watching`, `/my-list`, `/playlists`, `/history`, `/plans`, `/checkout`, `/billing`, `/profile`, `/settings`, `/devices`
2. **Content Editor**: `/editor`, `/editor/catalog`, `/editor/categories`, `/editor/analytics`
3. **Media Operations Engineer**: `/media-ops`, `/media-ops/upload`, `/media-ops/jobs`, `/media-ops/incidents`
4. **Subscription Support**: `/support`, `/support/subscriptions`, `/support/billing`, `/support/tickets`
5. **Administrator**: `/admin`, `/admin/users`, `/admin/content`, `/admin/audit`, `/admin/system`

## Subscription Tiers (INR)
- **Basic**: ₹149/month
- **Standard**: ₹299/month
- **Ultra**: ₹499/month

## Environment Variables
Copy `.env.example` to `.env` (never commit `.env` or real secrets). Required variables:
- `DATABASE_URL` — PostgreSQL connection string (or `pglite://./data/streamsphere.pg` for zero-dependency local dev)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` — strong random secrets for token signing
- `SIGNED_URL_SECRET` — HMAC secret for time-limited playback URLs
- `NEXT_PUBLIC_API_URL` — Public base URL of the Express API (e.g. `http://localhost:4000/api/v1` locally, or your hosted API URL in production)
- `MEDIA_SERVICE_URL` — URL of the Python FastAPI + FFmpeg service (default `http://localhost:8000`)

## Quick Start (Zero-Dependency Local Development)
1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies & seed the database:
   ```bash
   npm install
   npm --workspace=apps/api run seed
   ```
3. Start the Python FastAPI Media Service (Port `8000`):
   ```bash
   uvicorn app.main:app --app-dir services/media-processor --port 8000
   ```
4. Start the Express API (Port `4000`) & Next.js Frontend (Port `3000`):
   ```bash
   npm run dev:api
   npm run dev:web
   ```
5. Open `http://localhost:3000` (Web) and `http://localhost:4000/api/docs` (Swagger UI).

## Running Automated Tests
- **Backend API & Security Tests**: `npm --workspace=apps/api test`
- **Python FastAPI & FFmpeg Tests**: `pytest -c services/media-processor/pytest.ini services/media-processor/tests -v`
- **Frontend Typecheck, Palette Guard & Build**: `npm --workspace=apps/web run lint && npm --workspace=apps/web test && npm --workspace=apps/web run build`
- **Playwright E2E Suite**: `npx playwright test tests/e2e/streamsphere.spec.ts`

## Hosted Demo Account Security

For staging/production configure seven distinct random passwords of at least 16 characters privately on the backend host: `DEMO_VIEWER_PASSWORD`, `DEMO_BASIC_PASSWORD`, `DEMO_EXPIRED_PASSWORD`, `DEMO_EDITOR_PASSWORD`, `DEMO_MEDIA_OPS_PASSWORD`, `DEMO_SUPPORT_PASSWORD`, and `DEMO_ADMIN_PASSWORD`. Never publish these values. Local demo passwords are not accepted by hosted seeding; rotate any legacy local demo credentials before importing the database. Existing local catalogs now backfill missing demo role accounts without replacing their existing passwords or promoting existing users.

## Production & Vercel Deployment
- **Frontend (`apps/web`) on Vercel**:
  - **Root Directory**: `apps/web`
  - **Framework Preset**: `Next.js`
  - **Install Command**: `cd ../.. && npm install` (configured in `apps/web/vercel.json`)
  - **Build Command**: `npm run build`
  - **Output Directory**: `.next`
  - **Environment Variables**:
    - `NEXT_PUBLIC_API_URL` = `https://<your-api-host>/api/v1`
    - `NEXT_PUBLIC_APP_NAME` = `StreamSphere`
- **Backend (`apps/api`) & Media Worker (`services/media-processor`)**:
  - Deploy separately using `render.yaml` (Render Blueprint with PostgreSQL + Express API + FastAPI/FFmpeg Docker worker), Railway, Fly.io, or Docker Compose (`docker compose up --build -d`), since Vercel Serverless Functions do not support long-running FFmpeg transcoding or persistent workers.
