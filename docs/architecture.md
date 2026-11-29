# StreamSphere — System Architecture, ER & Data-Flow Diagrams

## 1. High-Level System Architecture

```mermaid
flowchart LR
  User["Viewer / Admin Browser (Next.js 15)"] -->|"HTTPS / REST"| Nginx["Nginx Reverse Proxy"]
  Nginx -->|"SSR & Static UI"| Web["Next.js App Router (:3000)"]
  Nginx -->|"REST /api/v1 & /cdn"| API["Express.js Core API (:4000)"]
  API -->|"SQL / Transactions"| PG["PostgreSQL 16 (System of Record)"]
  API -->|"BullMQ / Cache"| Redis["Redis 7"]
  API -->|"HTTP + X-Internal-Key"| Media["FastAPI Media & Recommendations (:8000)"]
  Media -->|"FFmpeg Metadata & Thumbnails"| Storage["Object Storage / Media Volume"]
  API -->|"HTTP 206 Byte-Range + Signed Token"| Storage
```

## 2. PostgreSQL Entity-Relationship (ER) Diagram

```mermaid
erDiagram
  USERS ||--o{ SUBSCRIPTIONS : holds
  SUBSCRIPTION_PLANS ||--o{ SUBSCRIPTIONS : defines
  SUBSCRIPTIONS ||--o{ ENTITLEMENTS : grants
  USERS ||--o{ DEVICES : registers
  USERS ||--o{ PLAYBACK_SESSIONS : starts
  DEVICES ||--o{ PLAYBACK_SESSIONS : runs
  CONTENT ||--o{ PLAYBACK_SESSIONS : streams
  USERS ||--o{ WATCH_PROGRESS : tracks
  CONTENT ||--o{ WATCH_PROGRESS : measured_by
  USERS ||--o{ PLAYLISTS : owns
  PLAYLISTS ||--o{ PLAYLIST_ITEMS : contains
  CONTENT ||--o{ PLAYLIST_ITEMS : referenced_in
  CONTENT ||--o{ MEDIA_ASSETS : owns
  MEDIA_ASSETS ||--o{ MEDIA_RENDITIONS : produces
  MEDIA_ASSETS ||--o{ PROCESSING_JOBS : schedules
  CONTENT ||--o{ CONTENT_CATEGORIES : tagged_with
  CATEGORIES ||--o{ CONTENT_CATEGORIES : groups
```

## 3. Playback Authorization & Anti-Replay Data Flow

```mermaid
sequenceDiagram
  participant V as Viewer Browser
  participant A as Express API
  participant DB as PostgreSQL
  participant CDN as Protected /cdn/streams

  V->>A: POST /api/v1/playback/authorize (contentId, deviceFingerprint)
  A->>DB: BEGIN TRANSACTION
  A->>DB: Check entitlements (status='active' AND valid_until > NOW())
  A->>DB: Check active playback_sessions <= max_devices
  A->>DB: Insert playback_sessions (token_jti, expires_at = +5m)
  A->>DB: COMMIT
  A-->>V: 200 OK { streamUrl: "/cdn/streams/...?token=JWT" }
  V->>CDN: GET /cdn/streams/sample.mp4?token=JWT (Range: bytes=0-)
  CDN->>DB: Verify JWT + session active + entitlement active
  alt Subscription Expired or Revoked
    CDN-->>V: 403 ENTITLEMENT_EXPIRED (Blocks replay!)
  else Active Entitlement
    CDN-->>V: 206 Partial Content (Video stream)
  end
```
