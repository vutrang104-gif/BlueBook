# Standalone mock carrier

Node 22+, PostgreSQL, its own process/config/package/schema. It communicates with BlueBook only by HTTP and does not import or query BlueBook domain code/tables. This is a local integration/demo service, not a real carrier.

From repository root:

```powershell
npm install --prefix mock-carrier
Copy-Item mock-carrier/.env.example mock-carrier/.env
docker compose up -d db
```

Fill the ignored `mock-carrier/.env`: `MOCK_DATABASE_URL` connects to the local PostgreSQL instance, `MOCK_DATABASE_SCHEMA=mock_carrier`; set your own `MOCK_API_KEY` and `MOCK_BLUEBOOK_WEBHOOK_SECRET`. Do not commit these values. Default `MOCK_PORT=4010`, `MOCK_HOST=127.0.0.1`. `MOCK_BLUEBOOK_WEBHOOK_URL` in the example points to `http://127.0.0.1:3000/api/integrations/shipping/webhook`; adjust it if backend port changes. Callback timeout is configurable with `MOCK_WEBHOOK_TIMEOUT_MS` (default 5000).

The service initializes only its configured schema and own `001_mock_carrier` migration ledger. It requires ownership of the schema. With the existing local Docker owner connection, it may create `mock_carrier` on first start. For a restricted carrier role, provision a schema owned by that role first and use that login's URL. A dedicated database/role is recommended outside a local demo; no cross-schema grants to BlueBook are needed. Never set MOCK_DATABASE_SCHEMA to BlueBook's schema/public.

Configure ignored `backend/.env` to match:

```dotenv
SHIPPING_PROVIDER=standalone-mock
SHIPPING_API_URL=http://127.0.0.1:4010
SHIPPING_API_KEY=
SHIPPING_WEBHOOK_SECRET=
```

Use the same local key in SHIPPING_API_KEY/MOCK_API_KEY and the same local secret in SHIPPING_WEBHOOK_SECRET/MOCK_BLUEBOOK_WEBHOOK_SECRET. Blank values are intentional placeholders; startup/requests fail closed until configured. Neither tracked env example contains usable credentials.

Run in two terminals, from root:

```powershell
npm run dev:backend
```

```powershell
npm run dev:carrier
```

BlueBook applies its existing migrations on startup, including Phase 1 shipping 019; the carrier applies only its independent migration. Defaults do not require a Docker compose edit. Services run on the host and reuse the existing PostgreSQL container.

All carrier routes except `GET /health` require `X-API-Key`:

| Route | Behavior |
|---|---|
| `POST /shipments` | Phase 1 request; require `Idempotency-Key`; return immutable creation receipt (201) |
| `GET /shipments/:trackingCode` | Current physical state, snapshot, ordered events and safe delivery metadata |
| `PATCH /shipments/:trackingCode/status` | `{ "status": "PICKED_UP", "description": "Optional text" }`; commit event, then automatically attempt callback |
| `POST /shipments/:trackingCode/events/:eventId/retry` | Replay exact event payload/ID; supports acknowledged-event replay for idempotency demos |

Status PATCH returns 200 for an accepted physical transition even when `delivery.state` is FAILED/PENDING. Check `delivery` and `shipment.events`. A blocked callback includes `blockedByEventId`; retry earliest failed/pending event before later events. No automatic retry worker or auto-advance timer exists. A callback failure never rolls physical state back. CREATED event is local receipt metadata with NOT_REQUIRED callback, because BlueBook already owns creation handling.

Idempotency hashes canonical request fields: trimmed destination strings, absent optional strings normalized to empty, integer orderId/codAmount, fixed field order. Unknown extra fields are ignored. Same key+same normalized request returns original receipt even after state advances/restart; changed recognized data returns 409. Different keys are distinct carrier requests. Validation errors are 400; invalid API key 401; missing shipment/event 404. Skipped/repeated status transitions are rejected. Internal unexpected errors are sanitized.

Normal flow: CREATED → PICKED_UP → IN_TRANSIT → OUT_FOR_DELIVERY → DELIVERED. Failure branch: OUT_FOR_DELIVERY → DELIVERY_FAILED → OUT_FOR_DELIVERY or RETURNED. DELIVERED/RETURNED are terminal.

## Postman / Thunder Client demo

1. Sign in to BlueBook as a customer through the existing login API and retain its `bluebook_session` cookie. `POST http://127.0.0.1:3000/api/orders` with `paymentMethod: "cod"`, a fresh UUID `idempotencyKey`, shipping fields and an in-stock item. Use the existing checkout request shape. Alternatively use an existing approved disposable demo order.
2. In an admin session, `PATCH /api/admin/orders/:id` with `{ "status": "approved" }`.
3. In the admin session, `POST /api/admin/orders/:id/shipment`. Save `trackingCode`. Repeating this POST safely returns the same shipment.
4. Against `http://127.0.0.1:4010`, add `X-API-Key` and `Content-Type: application/json`. `PATCH /shipments/:trackingCode/status` successively with `{ "status": "PICKED_UP" }`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, then `DELIVERED`. Each accepted PATCH automatically sends the BlueBook callback; do not call the BlueBook webhook manually.
5. Inspect carrier `GET /shipments/:trackingCode`, customer `GET /api/orders/:id/shipping` and admin `GET /api/admin/orders/:id`. Final BlueBook shipment is DELIVERED and order completed.
6. Optional failure demo: another order, advance through OUT_FOR_DELIVERY, then DELIVERY_FAILED. Order stays approved. Retry with OUT_FOR_DELIVERY → DELIVERED, or RETURNED; RETURNED does not automatically cancel/refund/restock.
7. Optional outage demo: stop backend before a status PATCH. Carrier keeps its physical state and FAILED event. Restart backend, copy that eventId from carrier GET, then POST its carrier retry route. Retry reuses the same ID; repeating retry does not duplicate BlueBook history/completion. If several events accumulated during outage, retry them in timeline order.

## Tests

Set `MOCK_TEST_DATABASE_URL` in ignored mock `.env` (or environment) to a **local test connection allowed to create/drop temporary schemas**; it need not be the restricted runtime login. Then `npm run test:carrier` from root. All fixtures are disposed.

`npm run test:shipping:e2e` builds backend then starts both real application entry points as child processes, using random ports/schemas and a temporary restricted carrier role. Set local TEST_DATABASE_URL or backend DATABASE_URL; this test fixture connection must create/drop schemas and roles (the existing local Docker owner supports this). The carrier child gets its own role URL and no BlueBook database URL. The harness verifies access to BlueBook tables is denied. Test secrets are generated in memory, never printed or written to env files. Regular app data is not modified.

See [Phase 2 report](../SHIPPING-INTEGRATION-PHASE2.md) for exact final counts and remaining production concerns.
