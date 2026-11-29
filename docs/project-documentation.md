# StreamSphere — Comprehensive Technical & Assessment Documentation

## 1. Executive Summary
**StreamSphere** is a full-stack OTT Video Streaming & Subscription Platform engineered to satisfy all 15 mandatory hands-on assessments of Project 14. It combines a Next.js 15 App Router frontend, an Express.js TypeScript REST API, a Python FastAPI + FFmpeg media processing and recommendations service, a PostgreSQL system of record, and Redis/BullMQ asynchronous job orchestration.

---

## 2. Service Boundaries & Ownership
| Service | Responsibility | Authoritative Data |
| :--- | :--- | :--- |
| **Next.js Frontend (`apps/web`)** | Cinematic OTT UI, adaptive video player, playlists, billing, and Recharts Admin Studio | Client UI state & TanStack Query cache only |
| **Express API (`apps/api`)** | Authentication, RBAC, catalog, playback authorization, subscriptions, playlists, and audit logs | PostgreSQL (`users`, `content`, `subscriptions`, `entitlements`, `playback_sessions`, `watch_progress`) |
| **FastAPI Media (`services/media-processor`)** | FFmpeg metadata extraction, JPEG thumbnail generation, transcoding orchestration, and personalized recommendations | Stateless processing & idempotency cache |
| **PostgreSQL** | Transactional system of record | All relational entities, constraints, and audit logs |
| **Redis + BullMQ** | Distributed media job queue and retry/backoff orchestration | Ephemeral job state |

---

## 3. Assessment Completion Matrix (Assessments 01–15)
| # | Assessment | Implementation Summary | Verification |
| :--- | :--- | :--- | :--- |
| 01 | Streaming Frontend | 29 Next.js App Router routes covering discovery, player, playlists, billing, and Admin Studio | `tsc --noEmit`, Vitest, `next build`, Playwright E2E |
| 02 | Streaming Backend APIs | Modular Express `/api/v1/*` routes with Zod validation, pagination, and correlation IDs | Vitest + Supertest integration suite |
| 03 | Media Database | 19-table PostgreSQL schema (`001_initial_schema.sql`) with FKs, indexes, transactions, and 52 seeded titles | Automated migration + seed + DB tests |
| 04 | Streaming Security | 5-role RBAC, JWT refresh rotation, short-lived signed playback tokens, anti-replay `/cdn/streams` | Security tests in `api.test.ts` |
| 05 | Python Media Processing | FastAPI `/api/media/process`, FFmpeg metadata + thumbnail extraction, `/api/media/benchmark` | `pytest` suite in `test_media_service.py` |
| 06 | FastAPI Recommendations | Genre-affinity & trending ranking engine with cold-start fallback | `pytest` cold-start & warm-user tests |
| 07 | Playback Session Engine | Concurrent device limits, 5-min signed tokens, heartbeat renewal, watch progress sync | Supertest concurrency & expiry tests |
| 08 | Media Integrations | Object storage adapter, signed CDN URLs, sandbox payment + HMAC webhook, email sandbox | Supertest webhook & checkout tests |
| 09 | Docker Infrastructure | Multi-stage Dockerfiles for Web, API, Media Processor + `docker-compose.yml` | Dockerfiles & Compose validated |
| 10 | Git Media Workflow | Semantic commits, `CHANGELOG.md`, versioned SQL migrations, secret hygiene (`.env.example`) | Git history & `.gitignore` |
| 11 | Streaming CI/CD | `.github/workflows/ci.yml` & `cd-staging.yml` automating lint, tests, builds, and Docker | GitHub Actions YAML workflows |
| 12 | Streaming Testing | Tests for expired subscription, token replay, concurrent devices, failed upload, duplicate jobs, RBAC | Vitest, pytest, Playwright E2E |
| 13 | API Documentation | OpenAPI 3.0 (`docs/openapi.yaml`), Swagger UI (`/api/docs`), Postman collection | Swagger UI + Postman JSON |
| 14 | Streaming Deployment | Nginx TLS proxy (`infra/nginx/nginx.conf`), Railway/Docker deployment guide, `backup.sh`/`restore.sh` | Deployment manifests & scripts |
| 15 | Incident Simulation | Runbooks & simulations for transcode failure, playback interruption, entitlement mismatch, latency, storage outage | Incident simulation runbooks & tests |

---

## 4. Domain-Specific Capstone Challenge: Anti-Replay & Retry-Safe Jobs
1. **Preventing Expired Subscribers from Replaying Old Playback Links**:
   - `POST /api/v1/playback/authorize` issues a 5-minute signed JWT (`token_jti`) stored in `playback_sessions`.
   - Every `GET /cdn/streams/:filename?token=...` request verifies:
     1. Cryptographic JWT signature and expiration.
     2. `playback_sessions.status = 'active'` and `expires_at > NOW()`.
     3. `entitlements.status = 'active' AND valid_until > NOW()` joined with `subscriptions.status = 'active'`.
   - When a subscription expires or is canceled (`POST /api/v1/subscriptions/cancel` with `immediate: true` or webhook), active sessions are revoked immediately and any replay of the previously issued URL returns `403 ENTITLEMENT_EXPIRED`.
2. **Retry-Safe Media Processing Jobs**:
   - `processing_jobs.idempotency_key` has a `UNIQUE` database constraint. Duplicate job submissions return the existing job (`deduplicated: true`) without spawning duplicate FFmpeg work.
   - Failed jobs increment `attempt_count` and transition to `dead_letter` when `attempt_count >= max_attempts`.

---

## 5. Incident Simulation Runbooks (Assessment 15)
1. **Failed Transcoding Job**: Triggered via `simulateFailure: true` on `/api/v1/admin/media/upload`. Inspect `GET /api/v1/admin/jobs` for `status = failed` and `error_message`; re-enqueue with a new `idempotencyKey` after resolving media file issues.
2. **Playback Interruption**: Triggered when heartbeat fails or device is revoked (`DELETE /api/v1/subscriptions/devices/:id`). Player surfaces actionable recovery links to `/plans` or `/devices`.
3. **Entitlement Mismatch**: Resolved atomically inside `withTransaction` during checkout/cancellation so `subscriptions`, `entitlements`, and `playback_sessions` never drift.
4. **High FastAPI / CDN Latency**: Express `fetchWithRetry` enforces strict timeouts (2.5s–4.5s) and falls back cleanly to deterministic SQL ranking so catalog browsing never hangs.
5. **Media Storage Outage**: `/api/media/process` returns `404` safely without stack traces; `/health` and `/ready` expose dependency status for orchestrator alerts.

---

## 6. Deployment & Backup/Restore (Assessment 14)
- **Containerized Stack**: `docker compose up --build -d` launches PostgreSQL 16, Redis 7, FastAPI Media Processor (with `1.5` CPU / `1024M` memory limits), Express API, and Next.js Web.
- **HTTPS Reverse Proxy**: `infra/nginx/nginx.conf` terminates TLS 1.2/1.3 and forwards HTTP `Range` headers for `/cdn/` streaming.
- **Backups**: Run `infra/scripts/backup.sh` to dump PostgreSQL (`pg_dump -Fc`) and archive `storage/`; restore with `infra/scripts/restore.sh <dump-file>`.
