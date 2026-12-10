# Relay — API Mocking & Webhook Studio
## Complete A–Z Audit Report

**Project:** `C:\Users\nisha\Desktop\api-mocking-webhook-studio`
**Date:** 10 Dec 2026
**Scope:** Full source review (frontend + backend), design-PDF comparison, live backend testing, real browser E2E, build/lint/type checks, security review.

---

## 1. Verdict (Short Version)

The project is a **genuinely working, visually polished API workstation demo**. The core loop works end-to-end: login → send a proxied request → inspect the response → capture a webhook over SSE → arm a mock rule → probe it → see the 429 → export a Postman collection → reload and keep your data.

However, it is **not** the system described in the design PDF. The PDF promises a MongoDB-backed, multi-workspace, JWT-secured Postman clone with nested folders and Recharts traffic charts. What exists is a **single-workspace, localStorage-first client** with a small Express sidecar that only handles auth-token issuance, request proxying, mock rules and SSE.

**Bottom line:** excellent portfolio *frontend* + working *mock/webhook engine*; weak/partly-missing *backend persistence and security*. Do not claim "MongoDB persistence", "JWT auth" or "latency charts" on a résumé unless they are actually built.

| Area | Score |
|---|---|
| UI / UX polish | 9 / 10 |
| Feature completeness vs PDF | ~55–60 % |
| Backend correctness & security | 4 / 10 |
| Code quality & structure | 7.5 / 10 |
| Data persistence | 5 / 10 |
| Résumé-ready as-is | 7 / 10 (as a frontend demo), 5 / 10 if described as full-stack |

---

## 2. What Was Actually Built (A–Z Inventory)

### Frontend (Next.js 16.5.1, React 19.3.1, TypeScript, Tailwind 4)
44 TS/TSX files, ~10,900 lines, 31 components. Branded **“Relay — Experimental API Workstation.”**

- **Auth screen** (`components/auth/AuthScreen.tsx`) — email/password form, demo session, local fallback when the API is offline, dark/light toggle.
- **Three-pane workstation shell** (`app/page.tsx`) — nav rail, top bar, collapsible explorer, tabbed request workspace, response panel.
- **Request builder** (`RequestWorkspace.tsx`) — method selector, URL, Params, Headers, Body (JSON/text/none), Auth (none/bearer/basic/API-key), Docs tab, `{{variable}}` resolution, unresolved-token indicator.
- **Response panel** (`ResponsePanel.tsx`) — status, latency, size, Pretty/Raw, JSON structure tree, headers, copy, search-in-body.
- **Collections explorer** (`ExplorerPanel.tsx`) — create/rename/delete/duplicate collections and requests, right-click context menus, confirm dialogs, search.
- **Tabs** (`RequestTabs.tsx`) — dirty state, save, duplicate, close with unsaved-change confirmation.
- **Environments** (`EnvironmentStudio.tsx`) — 3 seeded environments (Dev/Staging/Prod), enabled/secret flags, token usage tracking, masking.
- **Webhook / Mock studio** (`WebhookStudio.tsx`) — endpoint URL display, live SSE ingress, captured-request list with body/headers/query, rule editor (header key/value → status/delay/body), “Arm rule” + “Probe”, “Simulate event”.
- **History ledger** (`HistoryView.tsx`) — full execution log, replay, clear.
- **Settings** (`SettingsView.tsx`) — storage usage, theme, density, import/export, reset.
- **Export dialog** (`ExportDialog.tsx`) — real **Postman v2.1** collection export with secret redaction, copy/download.
- **Command palette** (`CommandPalette.tsx`) — ⌘K navigation and actions.
- **UI kit** — Modal, Button, IconButton, CustomSelect, CustomCheckbox, Kbd, Toasts, Dialogs, ContextMenu, CodeViewer (syntax highlighting + search), JsonTree, EmptyState, VariableEditor.

### Backend (Node.js + Express 4)
8 JS files, ~292 lines. Routes: `auth.js`, `proxy.js`, `mock.js`. Models: `MockRule`, `RequestLog`. Services: `sse.js`. Config: `db.js`.

- `POST /api/auth/login` — issues a 7-day JWT (no password check).
- `POST /api/proxy` — server-side `fetch` to bypass CORS, returns status/time/headers/size.
- `GET|PUT /api/endpoints/:endpointId/rules` — one mock rule per endpoint.
- `ALL /api/mock/:endpointId` — rule evaluation + delay + SSE broadcast + logging, rate-limited 100/min.
- `GET /api/stream/:endpointId` — SSE stream.
- MongoDB via Mongoose with **silent in-memory fallback** when Mongo is absent.
- `RequestLog` has a 24h TTL index (only effective with Mongo).

---

## 3. Blueprint vs Implementation

| Design PDF requirement | Status | Notes |
|---|---|---|
| JWT login **and signup** | ⚠️ Partial | Login issues a JWT; **signup does not exist** (404). Passwords ignored. No JWT middleware on any route. |
| Persistent **Workspaces** (MongoDB) | ❌ Missing | No workspace CRUD, no switcher. App data lives in `localStorage`. `/api/workspaces` → 404. |
| Collections & **nested Folders** | ⚠️ Partial | Collections exist (localStorage), **folders do not** (flat `requests[]` array). |
| Environments (Dev/Staging/Prod) | ✅ Done | 3 seeded, secrets, enable flags, usage tracking — client-side only. |
| Send requests via Express proxy | ✅ Done | Verified: proxied GET returned 200 in ~614 ms. |
| Response status / latency / **JSON tree** | ✅ Done | Pretty/Raw, JSON tree, headers, search. |
| Save requests into collections | ✅ Done | Persists to `localStorage`, survives reload. |
| **Generate** `/api/mock/:endpointId` | ❌ Missing | Endpoint is hardcoded `ep_9x2k1`; **any** id is accepted and returns 200. No `MockEndpoint` model/registry. |
| Mock rules (header → 429/500 + delay) | ⚠️ Partial | Works, but **one rule per endpoint** (PDF schema implies an array). Header match only. |
| Live SSE stream | ✅ Done | Verified: `connected` + `request` frames arrive. |
| Rate limiting on mock endpoints | ✅ Done | 100 req/min, standard headers. |
| 24h TTL webhook logs | ⚠️ Partial | Present when Mongo is connected; in-memory fallback has **no cap/TTL**. |
| **Latency & status charts (Recharts)** | ❌ Missing | `recharts` not installed; no charts anywhere. |
| `/login`, `/signup`, `/workspace/[id]` routes | ❌ Missing | Single-page app with an auth gate; no App Router segments. |
| Multi-user isolation | ❌ Missing | One global mock namespace; no auth checks. |

**Net:** the PDF's *frontend experience* is largely delivered (and exceeded in polish), but the *backend data layer* and *security model* are largely not.

---

## 4. Verification Evidence (What I Actually Ran)

### Build / static checks
- `npm run build` → **success** (Next 16.5.1 Turbopack, TypeScript passed, 4/4 static pages).
- `npx tsc --noEmit` standalone → only `TS6053` for missing `.next/dev/types/*.d.ts` (stale dev artifacts), **no source type errors**.
- `npm run lint` → completes with **warnings only** (e.g. `react-hooks/set-state-in-effect`, missing `useEffect` deps), no blocking errors.
- `npm audit` frontend → 0 vulnerabilities. Backend → **2 critical** (`mongodb` driver advisories pulled in by `mongoose@8.5.1`).

### Backend live tests (in-memory fallback, Mongo absent)
| Test | Result |
|---|---|
| Login with wrong password | **200 + valid JWT** (password not checked) |
| `POST /api/auth/signup` | **404** |
| `GET /api/endpoints/ep_9x2k1/rules` | 200, seeded 429/2000 ms rule |
| `GET` rules for unknown endpoint | 404 `No rule configured` |
| `PUT` rule with body `endpointId: "other"` | **200, rule stored under `other`** (URL id ignored) |
| Mock, no matching header | 200 `{ok:true,received:true}` in 13 ms |
| Mock, matching `x-mock-mode: rate-limit` | **429** after delay |
| Mock on **unknown** endpoint | **200** `{ok:true, endpointId:"unknown"}` |
| Proxy GET jsonplaceholder | 200, 614 ms, parsed JSON |
| Proxy malformed URL | 502 with error body |
| SSE `/api/stream/ep_9x2k1` | 200 `text/event-stream`; `connected` + `request` frames |
| CORS | `Access-Control-Allow-Origin: *` |
| `/api/workspaces` | 404 |

### Real browser E2E (headless Chrome, built app on :3100, API on :5000)
- Auth screen renders; “Open demo session” enters workbench.
- Seeded collections (Payments & Checkout, Auth & Users, Webhook Payloads) render.
- Send seeded `GET List Customers` → **200** response with body.
- Webhook tab: endpoint shown, SSE connects, “Simulate event” delivers a captured request, “Arm rule” + “Probe” → **429** confirmed in UI.
- Environments, History, Settings views render; light theme and 390 px mobile layout render.
- Remote login path (`mode: "remote"`) works against the backend.
- Export produces real **Postman v2.1** JSON with secrets redacted.
- Reload keeps history and collections (localStorage).
- **No uncaught JS exceptions** during the flows.

Screenshots: `audit-screenshots/01…09` (workbench dark/light, webhook live, rule probe, environments, history, settings, mobile, remote login).

---

## 5. Bugs Found (with locations)

| # | Severity | Bug | Location | Fix |
|---|---|---|---|---|
| 1 | **High** | **“Close all tabs” / “Close other tabs” closes only one tab.** Each `closeTab` call closes over the same stale `tabs` array, so the last `setTabs` wins. Verified: 3 tabs → “Close all” → 2 tabs remain. | `RequestTabs.tsx:70–82`, `workspace-store.tsx:560` | Add `closeTabs(ids)` that filters once and sets active tab in a single update; or use functional `setTabs(prev => …)`. |
| 2 | Medium | **Rename collection opens an empty field** (not pre-filled). `PromptDialog` supports `initialValue`, but `ExplorerPanel` never passes it. | `ExplorerPanel.tsx` rename prompt | Pass `initialValue={collection.name}`. |
| 3 | Medium | **Rule endpointId can be overridden by request body.** `{ endpointId, ...req.body }` lets a client write a rule under a different endpoint than the URL; subsequent GET for the URL id then 404s. | `routes/mock.js:53` | Whitelist fields and force `endpointId` last: `{ ...validated, endpointId }`. |
| 4 | Medium | **Any endpoint id “works”** on the mock receiver — no endpoint registry, no 404. Undermines “generate an endpoint” feature and lets traffic be logged under arbitrary ids. | `routes/mock.js` `router.all("/mock/:endpointId")` | Add a `MockEndpoint` registry (or at least known-id check); return 404 for unknown ids. |
| 5 | Medium | **Auth is decorative.** Wrong password accepted; no signup; JWT never verified; all routes public; hardcoded fallback secret. | `routes/auth.js`, `server.js` | bcrypt password check + `User` model + signup + JWT middleware; require secret from env in production. |
| 6 | Medium | **CORS is wildcard** on auth, proxy, rules and mock. Any website can rewrite your mock rules or use your proxy. | `server.js:14` `app.use(cors())` | Restrict origins via env allowlist. |
| 7 | Medium | **Proxy is an open SSRF relay** — arbitrary URL, no scheme/host allowlist, no timeout, no redirect policy, no response-size cap; binary responses are decoded as text and corrupted. | `routes/proxy.js` | Allowlist schemes/hosts, block private ranges, add `AbortSignal.timeout`, cap size, handle `arrayBuffer`. |
| 8 | Medium | **No server-side app data.** Workspaces/collections/folders/requests/environments exist only in `localStorage`; another browser/device sees nothing. PDF's “re-login resumes exactly” is only same-browser. | frontend `lib/storage.ts`, `workspace-store.tsx` | Implement the PDF CRUD APIs + Mongo models, or explicitly position the app as client-only. |
| 9 | Low | **In-memory fallback is lossy/leaky:** mock rules reset on restart; `memoryLogs` grows without bound (no cap/TTL). | `routes/mock.js` | Cap array length; persist fallback to a JSON file; warn in UI. |
| 10 | Low | **SSE hardening gaps:** no heartbeat/keep-alive comment, no per-endpoint client cap, no auth, no error cleanup on write failure. | `services/sse.js` | Send `: ping` every ~15 s; drop dead clients; cap connections. |
| 11 | Low | **Lint warnings** (`setState` directly in effects, missing effect deps) — e.g. `ExportDialog.tsx:35`. | multiple | Fix effect patterns; move resets into open handlers. |
| 12 | Low | **Warnings only, no tests** — zero unit/integration/E2E suite despite non-trivial state logic. | repo | Add Vitest + Playwright smoke tests for the core loop. |
| 13 | Low | **Repo hygiene:** duplicate `frontend-oc/` (~10.9k lines, near-identical, only styling/auth-config diffs), `frontend-code.zip` snapshot, `generate_pdf.py` pointing at an old scratch path, empty `README.md`. | repo root | Delete duplicates/archives, write a real README, or move them to `legacy/`. |
| 14 | Low | Backend dependency advisories (**2 critical** via `mongodb`/`mongoose`). | `backend/package.json` | Upgrade mongoose (breaking) or document the risk. |
| 15 | Low | `fireMockWebhook` derives the path with `endpointUrl.replace(API_BASE_URL, "")`; brittle if the configured base URL is not an exact prefix. | `lib/api.ts` | Parse with `new URL()` and use `pathname + search`. |

---

## 6. Security & Production-Readiness

- **No authentication/authorization on APIs.** The JWT is issued but never checked; the frontend stores it in `localStorage` and never sends it.
- **Open proxy + wildcard CORS** = classic SSRF/abuse combination; should be locked down before any public deploy.
- **Mock rule takeover:** anyone who can reach the API can overwrite the rule (and, with bug #3, write to other endpoint ids).
- **Secrets** are masked in the UI and redacted on export (good), but stored in plaintext in `localStorage`.
- **No input validation** on rule fields (status code, delay, body) beyond a client-side clamp; server accepts negative/oversized values.
- **Error handling:** Express default HTML error pages leak `x-powered-by: Express`; no global JSON error handler or 404 handler for `/api/*`.
- **No Helmet, no HSTS, no rate limit on auth/proxy** (only on mock).

---

## 7. Architecture Reality Check

**What the README/résumé could honestly claim:**
- Next.js 16 + React 19 + TypeScript + Tailwind 4 SPA with a custom design system.
- Postman-style request builder with `{{variable}}` resolution and environment switching.
- Express proxy for CORS-free requests with latency measurement.
- Real SSE webhook inspector with mock-rule fault injection (header match → status/delay/body).
- Postman v2.1 export with secret redaction; localStorage-backed offline-first persistence; command palette; dark/light themes; responsive layout.

**What it must NOT claim yet:**
- MongoDB persistence of workspaces/collections/requests.
- JWT-secured multi-user auth / signup.
- Nested folders, workspace switching, Recharts latency/status charts.
- “Production-ready” backend.

---

## 8. Recommended Fix Order (if you want to strengthen it)

1. **Fix tab bulk-close** (bug #1) — small, high-visibility.
2. **Lock down the backend**: JWT middleware + signup/login with bcrypt, CORS allowlist, proxy SSRF guards.
3. **Add the missing data layer**: `Workspace`, `Collection`, `Folder`, `ApiRequest`, `Environment`, `MockEndpoint` models + CRUD, then sync the store to the API (keep localStorage as cache).
4. **Rule/endpoint integrity**: whitelist rule fields, force `endpointId`, add endpoint registry + 404.
5. **Charts**: add Recharts latency + status distribution to History/Webhook views (matches PDF and looks great in a demo).
6. **Hygiene**: remove `frontend-oc`, zip, stale script; write README with screenshots and run instructions; add Playwright smoke test.
7. **Polish bugs**: prefill rename, SSE heartbeat, memory caps, lint warnings.

---

## 9. How to Run (as verified)

```bash
# Terminal 1 — backend (in-memory fallback if Mongo is absent)
cd backend
npm install
npm run dev          # or: node server.js   → http://localhost:5000

# Terminal 2 — frontend
cd frontend
npm install
npm run dev          # → http://localhost:3000
```

Optional: set `MONGO_URI` (backend) and `NEXT_PUBLIC_API_URL` (frontend). Without Mongo, mock rules/logs are in memory and reset on restart.

---

*Report generated from direct source review, live API calls, and headless-Chrome E2E runs. Screenshots in `audit-screenshots/`.*
