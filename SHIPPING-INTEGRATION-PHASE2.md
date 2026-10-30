# Shipping Integration Phase 2 — Standalone Mock Carrier + E2E Contract

**PASS.** Current branch `nguyentrang3`, 17 October 2026. **No commit or push.** Stop after backend/integration Phase 2; no frontend Phase 3.

## Architecture and persistence

Inspection confirmed Phase 1's contract, root/backend scripts and the existing PostgreSQL 16 Docker service. Architecture decision before implementation: reuse this infrastructure with a separate carrier-owned schema and migration ledger, rather than add another persistence system. No Docker change is necessary.

`mock-carrier` is an independent Node 22 HTTP application/package with its own `pg`/`dotenv` dependencies, configuration, process and default port **4010**. It has no BlueBook imports, OrdersService calls or BlueBook-table queries. Only the test driver provisions fixtures in BlueBook. Runtime communication is HTTP in both directions:

`BlueBook HTTP adapter → carrier POST /shipments`; `carrier status/retry → BlueBook webhook`.

Own migration **`001_mock_carrier`**, executed under an advisory transaction lock, creates `mock_shipments`, `mock_shipment_events` and the carrier's `schema_migrations` in its configured schema. BlueBook migrations remain through **019**, unchanged. Carrier startup requires ownership of its schema; a provisioned restricted role does not need database-wide CREATE permission. Local Docker's owner connection can create the default schema on first start; use a dedicated role/database outside a local demo.

Shipments persist external/internal IDs, BB tracking ID, reference order ID, unique idempotency key, canonical payload hash, destination snapshot, integer COD amount, current status and timestamps. Events persist immutable ID/status/description/occurredAt plus delivery state, attempt count/time, HTTP status, safe error code and acknowledgment time. A shipment/sequence index serves ordered timeline and predecessor checks. No cross-schema FK or data coupling exists.

## Files changed in Phase 2

- `mock-carrier/package.json`, `package-lock.json`, `.env.example`, `README.md`.
- `mock-carrier/src/main.cjs`, `config.cjs`, `database.cjs`, `domain.cjs`, `carrier.cjs`, `server.cjs`.
- `mock-carrier/test/carrier.spec.cjs`.
- `integration-tests/shipping.e2e.cjs`: reproducible test driver, separate from both applications.
- Root `package.json`: backend/carrier startup and carrier/E2E test commands.
- `SHIPPING-INTEGRATION-PHASE2.md`: this report.

No Phase 1 production/test files, Orders/Payments logic, existing frontend, Docker configuration or tracked env credentials were edited. Local verification logs/harnesses remain ignored in `.tmp/shipping-phase2/`.

## Routes and auth

| Carrier route | Contract |
|---|---|
| `GET /health` | Public readiness; no configuration/DB credentials returned |
| `POST /shipments` | X-API-Key + Idempotency-Key; unchanged Phase 1 body/creation response; 201 |
| `GET /shipments/:trackingCode` | X-API-Key; physical state and ordered event/delivery timeline |
| `PATCH /shipments/:trackingCode/status` | X-API-Key; status and optional description; commit physical event, then callback; 200 |
| `POST /shipments/:trackingCode/events/:eventId/retry` | X-API-Key; replay immutable event to BlueBook; 200 |

BlueBook's routes and guards remain unchanged. Carrier invalid API key is 401, invalid body/transition 400, unknown shipment/event 404, changed idempotent payload 409. Unexpected internal errors are sanitized. Reads never expose API keys, webhook secrets, database URLs, idempotency keys, request hashes or raw callback response bodies. Carrier snapshots are visible only through authenticated carrier endpoints.

## Idempotency

Create normalizes recognized fields into fixed order: integer orderId/codAmount, trimmed destination strings and absent optional destination strings as empty strings. Unknown extra fields are ignored. A SHA-256 hash identifies this canonical request. Transaction/advisory locking and a unique idempotency key serialize concurrent creates.

Same key + identical logical input returns the same external ID/tracking code; changed recognized data returns 409. Different keys represent separate carrier requests. Creation returns the **immutable original CREATED receipt**, even after physical state advances or process restarts, preserving Phase 1 recovery semantics. The E2E test simulates an accepted remote create without a local shipment, then verifies BlueBook create recovers that remote identity. The independent carrier test proves concurrent identical creates persist exactly one shipment/event.

## Callback delivery and retry

After an accepted operator transition, carrier commits physical status and its unique UUID event first, then POSTs that event to the configured BlueBook URL with `X-Shipping-Webhook-Secret`. Callback failure never reverses physical state. Accepted PATCH still returns 200; inspect `delivery.state` and timeline metadata for FAILED/PENDING.

CREATED has delivery state NOT_REQUIRED: BlueBook already creates its local CREATED event and rejects a second CREATED transition. Operator-generated events use PENDING → SUCCEEDED/FAILED. Retry reuses the exact event ID, status, description and timestamp; acknowledged events can also be replayed to demonstrate BlueBook idempotency.

Deliveries serialize per shipment. A later event waits if an earlier event is PENDING/FAILED; response includes `blockedByEventId`. Retry earliest unacknowledged event, then later ones in order. No automatic scheduler/queue or physical-status timer was introduced. Callback timeout defaults to 5 seconds, redirects are rejected, and only safe transport/HTTP result metadata is stored.

## Exact transition table

| From | Allowed next |
|---|---|
| CREATED | PICKED_UP |
| PICKED_UP | IN_TRANSIT |
| IN_TRANSIT | OUT_FOR_DELIVERY |
| OUT_FOR_DELIVERY | DELIVERED, DELIVERY_FAILED |
| DELIVERY_FAILED | OUT_FOR_DELIVERY, RETURNED |
| DELIVERED | None |
| RETURNED | None |

Invalid/skipped/repeated transitions create no event and transmit no callback. DELIVERY_FAILED/RETURNED do not automatically cancel/refund/restock a BlueBook order.

## Configuration and startup

Copy `mock-carrier/.env.example` to ignored `.env`, populate local values, then use the existing PostgreSQL container. All credential examples are blank.

| Carrier variable | Purpose/default |
|---|---|
| MOCK_PORT / MOCK_HOST | 4010 / 127.0.0.1 |
| MOCK_DATABASE_URL | Own persistence connection; required |
| MOCK_DATABASE_SCHEMA | `mock_carrier`; must be owned by configured role |
| MOCK_API_KEY | Required; matches BlueBook SHIPPING_API_KEY |
| MOCK_BLUEBOOK_WEBHOOK_URL | Example points to `http://127.0.0.1:3000/api/integrations/shipping/webhook`; explicitly configurable |
| MOCK_BLUEBOOK_WEBHOOK_SECRET | Required; matches SHIPPING_WEBHOOK_SECRET |
| MOCK_WEBHOOK_TIMEOUT_MS | 5000; configurable 100–30000 |
| MOCK_TEST_DATABASE_URL | Local test connection with temporary-schema privileges |

Configure BlueBook `SHIPPING_PROVIDER=standalone-mock`, `SHIPPING_API_URL=http://127.0.0.1:4010`, and matching local `SHIPPING_API_KEY`/`SHIPPING_WEBHOOK_SECRET` in its ignored env file. No secret/env file was generated or modified by this task.

From root: `npm install --prefix mock-carrier`; `docker compose up -d db`. In separate terminals: **`npm run dev:backend`** and **`npm run dev:carrier`**. See [carrier README](mock-carrier/README.md) for setup and role boundaries.

## Manual Thunder Client/Postman demo

1. Customer session: use existing `POST /api/orders` with COD, fresh UUID idempotencyKey, shipping snapshot and an in-stock item.
2. Admin session: `PATCH /api/admin/orders/:id` with `{"status":"approved"}`, then `POST /api/admin/orders/:id/shipment`; copy trackingCode.
3. Carrier `X-API-Key` requests: PATCH `/shipments/:trackingCode/status` successively with PICKED_UP, IN_TRANSIT, OUT_FOR_DELIVERY, DELIVERED. Body is `{"status":"PICKED_UP"}` etc. Callbacks are automatic; no manual BlueBook webhook request is needed.
4. Inspect carrier GET, customer `GET /api/orders/:id/shipping` and admin order GET. Final shipment is DELIVERED, order completed.
5. Optional failure demo: DELIVERY_FAILED leaves approved; follow retry branch or RETURNED. Optional outage: stop backend, PATCH a valid status, restart backend, retry the failed event through the carrier's event retry route. Repeating retry is harmless to BlueBook side effects.

## Automated verification

| Check | Exact result |
|---|---|
| Mock domain + real PostgreSQL/HTTP tests (`npm run test:carrier`, local test env) | **13/13 PASS**, 0 skipped |
| True two-process E2E (`npm run test:shipping:e2e`, includes backend build) | **12/12 PASS**, 0 skipped |
| Shipping Phase 1 tests (`npm --prefix backend run test:shipping`) | **21/21 PASS**, 0 skipped |
| Existing backend default test file set in isolated schema | **59/59 PASS**, 0 skipped |
| Relevant checkout-rules, voucher-validation, Bluk checkout, Notifications regression | **58/58 PASS**, 0 skipped |
| Backend production build / explicit typecheck | **PASS / PASS** |
| Final source/diff and artifact hygiene | No Phase 1/frontend source change, no detected introduced credential values; `.tmp` remains untracked |

E2E launches actual `backend/dist/main.js` and `mock-carrier/src/main.cjs` on random ports, uses real JWT/session guards and only HTTP across the service boundary. Disposable BlueBook/mock schemas and a temporary restricted carrier DB login are cleaned afterward. Test driver needs a local connection that can create/drop schemas and roles; it loads TEST_DATABASE_URL or backend DATABASE_URL. The carrier child is not given BlueBook's database URL/session/payment secrets. An explicit permission-denied check proves its role cannot read BlueBook orders.

Coverage includes all twelve requested acceptance conditions: COD and paid-PayOS-zero-COD contracts; duplicate/ambiguous creates and changed-payload conflict; automatic pickup and full delivery completion; both failure branches; committed outage state; **actual carrier and backend process restart** and same-ID replay; no duplicate BlueBook event/completion/recommendation/notification; invalid transition before callback. Paid PayOS uses a controlled successful payment fixture, not a real PayOS transaction. Phase 1 production logic is exercised unchanged.

One initial E2E startup exposed CREATE SCHEMA permission behavior for a restricted role. Initialization now checks existing schema ownership under its migration lock and only creates absent schemas. The final runs above pass; no unrelated tests were rewritten.

Local evidence: `.tmp/shipping-phase2/carrier-tests.txt`, `e2e-tests.txt`, `phase1-tests.txt`, `existing-tests.txt`, `relevant-tests.txt`, `backend-typecheck.txt`, `regression-summary.json` and source/hygiene verification. Build output is included in the E2E log. No raw credentials or confidential callback payloads are recorded.

## Deferred production concerns

Real-carrier certification, signed/rotatable webhook credentials, rate limits, monitoring, delivery backoff/leases and reconciliation remain separate production tasks. State survives crashes and explicit retry is supported; there is no background retry worker. If BlueBook cannot accept DELIVERED because an order-domain rule blocks completion, carrier remains physically DELIVERED and its event remains retryable until that conflict is resolved. Strict predecessor ordering requires explicit ordered replay after multiple missed events.

Carrier shared-secret auth and local HTTP are for this mock/demo boundary; deploy trusted HTTPS endpoints and dedicated DB credentials for external environments. Different idempotency keys intentionally allow distinct remote requests; BlueBook supplies its existing stable order key. No frontend, shipper/GPS model, automatic return cancellation, payment rewrite or production queue was added.

**Phase 2 PASS. Commit/push NOT PERFORMED. No automatic Phase 3.**
