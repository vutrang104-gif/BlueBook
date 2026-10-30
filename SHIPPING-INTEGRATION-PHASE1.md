# BlueBook Shipping Integration — Phase 1: Backend Foundation

Status: **PASS**. Date: 17 October 2026. Current local branch: `nguyentrang3`. No commit or push. Backend Phase 1 only; no frontend or standalone mock-service Phase 2 work.

## Inspection and local baseline

The local backend still uses modular NestJS, `pg`, and ordered raw SQL migrations recorded in `schema_migrations`. DatabaseModule applies each migration transactionally under its existing advisory lock. Latest existing migration was `018_campaign_management_v1`; the added migration is **`019_shipping_foundation`**.

The local baseline is newer than a simple Orders/Payments implementation: OrdersService completion records recommendation purchase events, marks COD paid, updates order status, reconciles VIP, and appends status history. Database triggers create order/payment notifications. Orders also have Bluk fields, including generated `cash_payable = total - bluk_used`. These findings were reported before editing. Shipping uses this remaining cash amount rather than gross order total. Existing shipping snapshot columns on orders are unchanged; Address Book is never consulted when creating a shipment.

OrdersModule already exports OrdersService. Dependency direction is **ShippingModule → OrdersModule**; OrdersModule does not import ShippingModule. No circular module dependency or universal event framework was added. Existing auth uses the session cookie and AuthGuard/AdminGuard, with a global `/api` prefix; shipping follows these conventions.

## Files changed in this phase

| File | Change |
|---|---|
| `backend/src/database/shipping.migration.ts` | Migration 019: shipments, shipment_events, constraints and timeline index |
| `backend/src/database/migrations.ts` | Append migration 019 |
| `backend/src/modules/shipping/shipping.module.ts` | Focused module and provider binding |
| `backend/src/modules/shipping/shipping.domain.ts` | Status set and single transition rule function |
| `backend/src/modules/shipping/shipping.dto.ts` | Webhook field/status/length/ISO timestamp validation |
| `backend/src/modules/shipping/shipping.provider.ts` | Replaceable provider token and configured HTTP adapter |
| `backend/src/modules/shipping/shipping.service.ts` | Create/read, locking, webhook deduplication and atomic completion delegation |
| `backend/src/modules/shipping/shipping.controllers.ts` | Separate customer, admin and integration controllers |
| `backend/src/modules/shipping/shipping.webhook.guard.ts` | Fail-closed shared-secret authentication |
| `backend/src/modules/shipping/shipping.domain.spec.ts` | Transition/auth/HTTP adapter tests |
| `backend/src/modules/shipping/shipping.integration.spec.ts` | Real PostgreSQL and authenticated HTTP tests |
| `backend/src/modules/orders/orders.service.ts` | Reuse existing transition body within caller transaction; manual completion shipment guard |
| `backend/src/app.module.ts` | Register ShippingModule |
| `backend/package.json` | Add `test:shipping`; no dependency changes |
| `backend/.env.example` | Document four blank shipping configuration values |
| `SHIPPING-INTEGRATION-PHASE1.md` | This implementation and verification report |

Pre-existing frontend, design-system reports and campaign report changes remain in the working tree and were not edited by this phase. Local verification scripts/logs are ignored under `.tmp/shipping-phase1/`.

## Database

`shipments` has a BIGSERIAL primary key, unique order FK, provider, nullable external shipment ID, unique tracking code, checked shipping status, created/updated timestamps. `shipment_events` has a BIGSERIAL key, cascading shipment FK, external event ID, checked status, optional description, occurred/created timestamps, and a unique `(shipment_id, external_event_id)` constraint.

Unique constraints already provide order, tracking and event lookup indexes. The one additional index `(shipment_id, occurred_at, id)` serves ordered timeline reads. No speculative status/provider indexes were added. Migration was exercised only in disposable test schemas; this task did not migrate the regular application database.

## API routes

All paths below include the application's existing global prefix exactly once.

| Method/path | Access | Result |
|---|---|---|
| `POST /api/admin/orders/:id/shipment` | AdminGuard | Create shipment, or safely return existing shipment |
| `GET /api/admin/orders/:id/shipment` | AdminGuard | Read shipment and timeline |
| `GET /api/orders/:id/shipping` | AuthGuard + order ownership | Read own shipment and timeline |
| `POST /api/integrations/shipping/webhook` | `X-Shipping-Webhook-Secret` | Validate/deduplicate/apply shipping event |

Existing Nest POST convention returns HTTP 201, including duplicate create/webhook responses. Read routes return 200. Missing shipment/order or foreign customer order returns 404. A non-admin fails the existing AdminGuard convention (401). Invalid eligibility/transition/DTO returns 400; tracking uniqueness collision returns 409; invalid webhook secret returns 401. Missing provider/webhook configuration returns 503 when that integration is invoked; upstream failure/invalid response returns sanitized 502. No carrier call is made at startup.

Response contains `provider`, `trackingCode`, `status`, `createdAt`, `updatedAt` and `events` (`status`, `description`, `occurredAt`). Timeline sorts by occurredAt, then insertion ID for ties. Internal shipment ID, external provider shipment ID, event IDs, provider headers/credentials and raw confidential upstream bodies are not exposed. Owned orders without a shipment return 404, which clients can interpret as no tracking yet.

## Create and concurrency behavior

Create locks the order row first. If a shipment already exists, return it without another provider call, even if the order has subsequently completed. Otherwise require `approved`, supported `cod`/`payos` method and complete order address snapshot. Legacy orders with a null/unknown payment method need domain review before creating a new shipment; their existing manual completion behavior remains available.

COD does not require paid payment: send `max(0, cash_payable - successful payment amount)`. PayOS requires a paid payment covering cash_payable and sends zero COD. This includes valid zero-cash/fully-Bluk online orders, for which the existing payment domain creates a zero paid payment.

Shipment and its initial CREATED event commit in one transaction. The initial event ID uses the internal namespace `bluebook:created:<shipmentId>`; external providers should not emit IDs in this namespace. Concurrent create calls serialize on the order and make one provider request on the successful local path. Database uniqueness also enforces one shipment per order and globally unique tracking codes.

## Small provider contract

Configuration: `SHIPPING_PROVIDER`, `SHIPPING_API_URL`, `SHIPPING_API_KEY`, `SHIPPING_WEBHOOK_SECRET`. Values remain blank in `.env.example`; no secret was hard-coded. Configure the deployment values separately. The `ShippingProvider` abstract DI token can be replaced by a carrier adapter without changing domain/controller logic.

The HTTP adapter sends `POST <SHIPPING_API_URL>/shipments` with `Content-Type: application/json`, `X-API-Key` and stable `Idempotency-Key: bluebook-order-<orderId>`. The configured base URL may include a path prefix. Request shape:

```json
{
  "orderId": 123,
  "destination": {
    "recipientName": "Order snapshot recipient",
    "phone": "Order snapshot phone",
    "addressLine": "Order snapshot street",
    "ward": "Order snapshot ward",
    "district": "Order snapshot district",
    "province": "Order snapshot province",
    "note": "Order shipping note"
  },
  "codAmount": 800
}
```

Required successful response shape:

```json
{
  "externalShipmentId": "external-123",
  "trackingCode": "tracking-123",
  "status": "CREATED",
  "occurredAt": "2026-10-17T01:00:00Z"
}
```

IDs are validated against database length bounds; timestamp must be valid ISO8601 with a timezone. HTTP adapter has a 10-second timeout, rejects redirects and returns sanitized errors without upstream confidential data. HTTP supports the future local mock contract; production deployment should configure a trusted HTTPS carrier endpoint. No actual carrier integration or separate mock server was started by this task; the test HTTP fixture exists only during tests.

Webhook body:

```json
{
  "eventId": "provider-event-123",
  "trackingCode": "tracking-123",
  "status": "PICKED_UP",
  "description": "Shipment picked up",
  "occurredAt": "2026-10-17T02:00:00Z"
}
```

Webhook authentication hashes configured/supplied secrets before constant-time comparison and fails closed when unconfigured. eventId/trackingCode cannot be blank; description is bounded to 500 characters; status and timestamp are validated. Unknown tracking code is rejected. External event ID is the immutable deduplication identity within a shipment: any repeat returns current shipment without adding history or rerunning completion.

## Exact transition table

| From | Allowed next states |
|---|---|
| CREATED | PICKED_UP |
| PICKED_UP | IN_TRANSIT |
| IN_TRANSIT | OUT_FOR_DELIVERY |
| OUT_FOR_DELIVERY | DELIVERED, DELIVERY_FAILED |
| DELIVERY_FAILED | OUT_FOR_DELIVERY, RETURNED |
| DELIVERED | None |
| RETURNED | None |

New event IDs cannot repeat a state or skip stages. Duplicate IDs are checked before transition validation, so a delayed replay of an earlier accepted event is harmless even after the shipment advances. Events do not rewrite order status for failure/return. Timestamps order the timeline; transition acceptance follows locked current status, rather than inferring state from a timestamp.

## Order completion and transaction ownership

Shipping never writes `orders.status` directly. When DELIVERED is applied, it calls `OrdersService.completeDeliveredShipment(client, orderId)`, which delegates to the same extracted OrdersService transition body used by `setStatus`. Existing validations and side effect order remain: recommendations, COD payment handling, order update, VIP reconciliation and status history; database notification triggers remain transactional.

Shipping event, shipment status, order completion and all these database side effects share the caller's transaction. If completion fails (including pending cancellation request or side-effect error), delivery event/status also roll back and the provider may retry the same event after resolution. The helper never commits/releases the caller's client. Lock order is order → shipment for shipping writes; manual order transitions also lock the order before checking shipment.

Manual completion preserves approved legacy orders without a shipment. If a shipment exists, completion requires DELIVERED. Repeated completion/delivery is idempotent; it does not duplicate history, COD payment or recommendation effects.

## Tests executed and results

| Check | Result |
|---|---|
| `npm --prefix backend run build` | PASS |
| `npm --prefix backend run typecheck` during implementation | PASS; final build also compiles final source/tests |
| `npm run test:shipping` in backend | **21/21 PASS** |
| Existing `npm test` file set, isolated schema | **59/59 PASS** |
| Relevant checkout-rules, voucher-validation, Bluk checkout PostgreSQL, Notifications PostgreSQL | **58/58 PASS** |
| Actual AppModule boots twice in a fresh disposable schema | PASS: Shipping DI resolves, 19 migrations recorded, last 019, second boot does not reapply |

Shipping tests cover all 11 requested scenarios plus real HTTP guards/DTO validation, online zero cash, concurrent create/replay, return branch, completion rollback (early validation and late VIP error), provider failure/retry, legacy manual completion and database constraints. DELIVERED uses real OrdersService, PaymentsService, RecommendationsService, VipService and notification triggers; these are not replaced by no-op success mocks. Session resolution is controlled in the HTTP fixture while the real guards execute.

Initial Node test execution was blocked by sandbox process spawning; it was rerun with the required local-test execution permission. An initial new fixture SQL parameter-type error was corrected; no existing tests were rewritten. Final Shipping run is clean. Tests used isolated random schemas and cleaned them afterward. No regular application data, real provider or live payment was used. Existing frontend suites were not rerun because no frontend code changed.

Local logs: `.tmp/shipping-phase1/shipping-tests.txt`, `existing-tests.txt`, `relevant-tests.txt`, `backend-build.txt`, `regression-summary.json`, `app-smoke.json`. Harnesses remain local/ignored. `git diff --check` is part of final hygiene review.

## Deferred operational/integration boundaries

- HTTP/DB cannot form a distributed transaction. If a provider accepted create but the connection/DB commit failed, local retry uses the same idempotency key; the provider **must** return the same shipment for that key. Confirm this in mock/carrier integration. Without that guarantee, reconcile ambiguous creates before retrying; local uniqueness cannot prove exactly one remote side effect. No automatic HTTP retry was added.
- An external callback arriving before local shipment commit receives unknown-tracking 404; provider must retry. Out-of-order stage events are rejected and need ordered replay/reconciliation. No webhook inbox, background retry queue or carrier reconciliation worker is claimed.
- Pending cancellation or an already cancelled/rejected order blocks delivery completion through existing domain rules. The whole DELIVERED transaction rolls back; operations must resolve the domain conflict and replay. Failed/returned delivery does not automatically cancel/refund/restock; that policy is outside this phase.
- No frontend tracking UI, standalone mock service, real-carrier certification, shipper/vehicle/route/GPS model, payment-provider rewrite or new shipping-address owner.

Backend foundation scope is complete. Stop here; do not automatically begin Phase 2. **Commit/push: NOT PERFORMED.**
