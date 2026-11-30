# Deploying QRStudio

QRStudio is a FastAPI service with a Vite/React frontend. The API renders QR art
with Pillow, OpenCV, pyzbar, zxing-cpp, CairoSVG and (for PDF export checks)
Poppler, so it is a long-running Python process with native libraries.

## Why not Cloudflare Workers / Sites

The managed Workers runtime executes a JavaScript/WASM fetch handler. It cannot
run this stack: there is no Python process, no native OpenCV/zbar/cairo/Poppler
libraries, no persistent filesystem for SQLite, and request CPU time is bounded.
Deploying this app there is not an option; use a container host.

## Recommended topology

| Piece | Target | Notes |
| --- | --- | --- |
| API | Single-instance container (Railway, Render, Fly, or a small VPS) | `Dockerfile` builds it; health check `/api/health` |
| Database | Managed PostgreSQL | `DATABASE_URL=postgresql+psycopg://...` |
| Frontend | Static host (Netlify, Cloudflare Pages, S3+CDN) or the API itself | Built with `VITE_API_BASE` set to the API origin |
| Email | Resend API or SMTP relay | Registration returns 503 until one is configured |

The container image does **not** contain the frontend (`frontend` is in
`.dockerignore`) and does **not** contain a database (`data` is excluded). A
container redeploy therefore never overwrites data.

### Frontend

```bash
cd frontend
VITE_API_BASE=https://api.example.com npm run build   # writes dist/
```

`VITE_API_BASE` is baked into the bundle and into `dist/_redirects`. The
template at `frontend/public/_redirects` proxies `/api/*` and `/q/*` to that
origin and falls back to `/index.html`. When `VITE_API_BASE` is empty, the
proxy lines are dropped and the bundle expects to be served by the API on the
same origin (the API mounts `frontend/dist` at `/` when it exists).

`/q/*` is required for dynamic QR codes: every printed code points at
`{API_ORIGIN}/q/{slug}`, and `/q/{slug}/contact.vcf` serves vCard downloads.

## Required configuration

Copy `.env.example` and set values as platform secrets. The ones that matter
most in production:

| Variable | Why |
| --- | --- |
| `DATABASE_URL` | Postgres DSN. Leaving it unset uses SQLite, which is only for local dev. |
| `FRONTEND_URL` | Public frontend origin; verification emails link here, so a localhost default locks out new signups. |
| `QRSTUDIO_PUBLIC_BASE_URL` | Origin used to build short/scan URLs in bulk and vCard exports. |
| `CORS_ORIGINS` | Exact comma-separated browser origins. Wildcards are no longer used. |
| `RESEND_API_KEY` or `SMTP_HOST`/`SMTP_*` | Verification email delivery. |
| `QRSTUDIO_ENABLE_DEMO_SEED=false` | Otherwise `demo@qrstudio.com` / `password123` exists with a known API key. |
| `QRSTUDIO_ALLOW_TIER_SELF_UPGRADE=false` | Keeps paid tiers from being self-assigned until billing exists. |
| `QRSTUDIO_MANAGEMENT_TOKEN` | Optional single-operator token for local administration. |
| `QRSTUDIO_TRUSTED_PROXY_IPS` | Required for correct client IPs behind the platform proxy. |

Demo seeding defaults to on only for a local SQLite database, and startup logs
a warning whenever it runs.

## Single-instance constraints

These are in-process and therefore assume one API worker. Run uvicorn with a
single worker (the Dockerfile default) or move them to shared services first:

- `app/engine/artifacts.py` keeps generated artifacts in a bounded in-memory
  store with a 30-minute TTL. Artifact IDs do not survive a restart or a second
  worker; exports return `410` in that case.
- `app/services/redirect_service.py` keeps a per-process slug cache. A slug
  updated on worker A keeps serving the old destination from worker B's cache.
- `app/services/bulk_jobs.py` runs one in-process thread pool with two slots.
- `app/api/rate_limit.py` keeps per-process sliding windows.
- SQLite (local default) allows a single writer; production should use Postgres.

Scale out only after replacing the artifact store (object storage), the slug
cache and the rate-limit buckets with shared services.

## Database

Schema creation is `Base.metadata.create_all` plus `_sync_legacy_columns()` in
`app/db/database.py`, which issues portable `ALTER TABLE ... ADD COLUMN`
statements for columns added after the first release (SQLite and PostgreSQL
type variants). `app/db/phase3_migrations.py` creates and stamps the phase-3
tables. There is no Alembic history yet, so treat schema changes as manual
reviews until migrations are introduced.

Smoke check a database without starting the API:

```bash
DATABASE_URL=postgresql+psycopg://user:pass@host:5432/db python scripts/smoke_db.py
```

## Verification steps for a release

```bash
pytest -v
cd frontend && npm run build
docker build -t qrstudio .
docker run --rm -p 8000:8000 -e DATABASE_URL=... -e CORS_ORIGINS=... qrstudio
```

Then exercise `/api/health`, register → verification link → login → `/api/auth/me`,
a dynamic QR create plus its `/q/{slug}` redirect, project save/reopen through the
management API with a session token, and free-plan quota enforcement.

## Known gaps

- **Billing**: no payment provider. `POST /api/auth/upgrade-tier` refuses paid
  tiers unless `QRSTUDIO_ALLOW_TIER_SELF_UPGRADE` is set or an operator token is
  supplied.
- **Artifact storage**: in-memory; move to S3-compatible storage for restarts
  and multiple workers.
- **Artwork storage**: PNG artwork lives in the database (`studio_artwork`),
  bounded at 32 assets / 128 MiB per owner. Object storage is the follow-up.
- **Horizontal scaling**: blocked by the in-process state listed above.
- **Email failures after configuration**: delivery errors are logged and
  returned as `sent_real: false` in the dispatcher result, but the registration
  response stays `pending_verification`; there is no retry queue.
