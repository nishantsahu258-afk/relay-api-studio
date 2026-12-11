# Relay - API Mocking & Webhook Studio

**[Live demo](https://frontend-nishant-sahu1.vercel.app)** &nbsp;·&nbsp; **[Portfolio](https://portfolio-nishant-sahu1.vercel.app)**

A full-stack API workstation: a Postman-style request builder, a live webhook
inspector, a fault-injection mock server, and an execution ledger - backed by
JWT auth and MongoDB (with a self-contained in-memory fallback).

![Relay workbench](e2e-screenshots/e2e-01-workbench.png)

## What it does

- **Request workbench** - method + URL, headers, JSON/text body, auth
  (bearer / basic / API key), `{{variable}}` interpolation against environments,
  params editor, dirty tabs, keyboard shortcuts.
- **Response inspector** - status, latency, size, pretty/raw JSON, JSON tree,
  response headers, in-body search.
- **Collections & nested folders** - create, rename, delete, drag requests into
  folders or other collections, duplicate, context menus, confirmation dialogs.
- **Workspaces** - multiple persistent workspaces per account, switch, rename,
  create and delete; a workspace snapshot contains its collections and
  environments.
- **Environments** - dev/staging/prod variables, secret masking, token usage
  tracking, active-environment switching in the top bar.
- **Webhook ingress** - real SSE stream, captured request list, payload/headers/
  query inspection, simulated events.
- **Mock endpoints & fault rules** - generate persistent `/api/mock/:id`
  endpoints, attach multiple ordered rules (header match -> status + delay +
  body), enable/disable rules, probe them from the UI.
- **Execution ledger** - replay any recorded request; Recharts latency and
  status-mix panels.
- **Postman v2.1 export** - copy/download a collection with secrets redacted.
- **Demo mode** - a browser-only session that works with the API offline.

## Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind 4, Recharts, CodeMirror |
| Backend | Node.js, Express 4, Mongoose 9, JWT (`jsonwebtoken`), bcrypt, `express-rate-limit` |
| Database | MongoDB (optional; in-memory fallback for local/dev/test) |
| Tests | Node test runner + Supertest; headless-Chrome E2E smoke script |

## Quick start

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env        # optional; defaults work without Mongo
npm run dev                 # http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
npm install
cp .env.example .env.local  # optional; defaults to localhost:5000
npm run dev                 # http://localhost:3000
```

Open http://localhost:3000, create an account (or use **Open demo session**).

### Environment variables

Backend (`backend/.env`):

```ini
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/relay   # unreachable -> memory fallback
JWT_SECRET=change-me-in-production          # required when NODE_ENV=production
JWT_EXPIRES_IN=7d
CORS_ORIGINS=http://localhost:3000          # required allowlist in production
PROXY_ALLOW_PRIVATE=false                   # true only for trusted local proxying
PROXY_TIMEOUT_MS=30000
NODE_ENV=development
```

Copy `backend/.env.example` to `backend/.env` and
`frontend/.env.example` to `frontend/.env.local` to start from a known state.

Frontend (`frontend/.env.local`):

```ini
NEXT_PUBLIC_API_URL=http://localhost:5000
```

If MongoDB is not reachable, users, workspaces, endpoints and logs live in
process memory and reset when the backend restarts. `GET /api/health` reports
which mode is active. The demo endpoint (`ep_9x2k1`) is seeded in both modes so
the offline demo keeps working.

## API

| Method | Route | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | - | Service status + persistence mode |
| `POST` | `/api/auth/signup` | - | Create account, return JWT |
| `POST` | `/api/auth/login` | - | Password check, return JWT |
| `GET` | `/api/auth/me` | JWT | Current user |
| `GET/POST` | `/api/workspaces` | JWT | List / create workspace snapshots |
| `GET/PUT/DELETE` | `/api/workspaces/:id` | JWT | Read / update / delete a workspace |
| `GET/POST` | `/api/endpoints` | JWT* | List / create mock endpoints |
| `GET/PUT/DELETE` | `/api/endpoints/:endpointId` | JWT* | Endpoint + multi-rule CRUD |
| `ALL` | `/api/mock/:endpointId` | public | Mock receiver (404 for unknown ids) |
| `GET` | `/api/stream/:endpointId` | public | SSE event stream |
| `POST` | `/api/proxy` | public | SSRF-guarded request proxy |

\* Listing includes the seeded demo endpoint; editing another user's endpoint is
rejected. The demo endpoint is intentionally writable so the offline demo works.

The legacy single-rule routes (`GET/PUT /api/endpoints/:id/rules`) are retained
for backwards compatibility and force the URL `endpointId`.

## Data model

The backend stores a **workspace snapshot**: each `Workspace` document embeds
`collections[]` (which embed `folders[]` and `requests[]`) and `environments[]`.
`MockEndpoint` is a separate collection with an ordered `rules[]` array and an
optional owner (`userId: null` for the shared demo endpoint). This keeps writes
atomic and simple while matching the product's workspace-scoped UX.

## Security notes

- Passwords are bcrypt-hashed; JWTs expire in 7 days.
- Protected routes verify the bearer token; workspace access is owner-scoped.
- Proxy: method allowlist, URL/protocol validation, private-target blocking in
  production, 30 s timeout, 5 MB response cap, redirect re-validation,
  120 req/min limit.
- Mock receiver: endpoint-existence check, status clamping, 30 s max delay,
  100 req/min limit.
- CORS is permissive in development and requires `CORS_ORIGINS` in production.
- SSE has heartbeats, a per-endpoint client cap, and dead-client cleanup.

## Deploying the backend to Render

A `render.yaml` blueprint is included at the repo root. It deploys the
backend (`rootDir: backend`) with the env vars the production build requires:

- `NODE_ENV=production`
- `JWT_SECRET` (generated; required in production)
- `CORS_ORIGINS=https://frontend-nishant-sahu1.vercel.app`
- `MONGO_URI` (optional — without it the backend uses the in-memory store)

Deploy with *New + > Blueprint* in the Render dashboard (or push to GitHub
and use the Render blueprint button). Then set the frontend env var
`NEXT_PUBLIC_API_URL` in the Vercel project settings to the new backend URL
(e.g. `https://relay-backend-dmm8.onrender.com`). Remember that
`NEXT_PUBLIC_*` values are inlined at build time, so redeploying the
frontend is needed after changing it.

If `NEXT_PUBLIC_API_URL` is missing or still points at the retired
`relay-api-backend.onrender.com` host, production builds fall back to
`https://relay-backend-dmm8.onrender.com` and local dev falls back to
`http://localhost:5000`, so a stale deployment variable cannot break the app.

## Tests

```bash
cd backend
npm test        # 6 Supertest suites: auth, workspace isolation, multi-rule mocks,
                # unknown endpoints, proxy validation, SSE 404s
```

Frontend type/lint/build:

```bash
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

The headless-Chrome smoke script reproduces the full UI flow (signup, nested
folders, proxied request, charts, SSE capture, multi-rule probe, workspace
switch, reload persistence). Start the backend and `next dev` first, then:

```bash
cd frontend
npm run test:e2e
```

Screenshots land in `e2e-screenshots/`.

## Project structure

```
backend/
  server.js              Express app, CORS/security wiring, JSON errors
  config/db.js           MongoDB connection with memory fallback
  middleware/auth.js     optional + required JWT guards
  models/                User, Workspace, MockEndpoint, RequestLog
  routes/                auth, workspaces, endpoints, mock, proxy
  services/sse.js        SSE hub (heartbeat + client cap)
  store/memory.js        In-memory fallback store + demo seed
  test/api.test.js       Supertest integration suite
frontend/
  app/                   Next.js shell and page
  components/            auth, shell, workspace, UI kit
  lib/                   API client, workspace store, storage, export
  types/relay.ts         Shared types
  e2e/smoke.js           Headless-Chrome E2E smoke script (npm run test:e2e)
e2e-screenshots/         Verified UI screenshots
AUDIT_REPORT.md          Original gap analysis
```

## Limitations

- The frontend keeps a local cache (`localStorage`) so demo mode and reloads
  work without the API; remote workspaces sync to MongoDB with a short debounce.
- `/login`, `/signup` and `/workspace/:id` are state transitions inside the SPA
  rather than separate App Router URLs.
- Binary proxy responses are returned as base64 instead of being rendered.
- Rate-limit counters are per-process when Mongo is absent.
