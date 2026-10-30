# BlueBook Shipping — Final Handoff

## 1. Scope and business purpose

**FINAL STATUS: PASS**, 17 October 2026, local branch `nguyentrang3`. Remote customers can follow delivery of their own BlueBook orders. Admin creates one shipment for an eligible approved order; an external standalone mock carrier owns physical delivery and sends status callbacks. This completes Shipping Phases 1–4 for the project/demo scope. **NO COMMIT, NO PUSH.**

Phase 4 changed one production file, `backend/src/modules/shipping/shipping.service.ts`: customer/Admin reads now use REPEATABLE READ READ ONLY, keeping shipment and events in one database snapshot during concurrent webhooks. Before-fix integration evidence reproduced CREATED status with a PICKED_UP timeline event. Create/webhook write transactions and all API shapes are unchanged. Test additions are in `backend/src/modules/shipping/shipping.integration.spec.ts` and `integration-tests/shipping.e2e.cjs`; this document is the final documentation addition. No migration, Orders/Payments rule, frontend, carrier source, package, env or Docker change was needed.

Historical [Phase 1](SHIPPING-INTEGRATION-PHASE1.md), [Phase 2](SHIPPING-INTEGRATION-PHASE2.md) and [Phase 3](SHIPPING-INTEGRATION-PHASE3.md) reports remain implementation records with their original counts/scope. Their create/read/provider/UX descriptions match current code; they predate the concurrent-read fix and additional proof in this final report. The strengthened address test now explicitly places an order at A and subsequently edits/defaults the address to B; the earlier fixture only contrasted snapshot/address-book values. No business-rule or API discrepancy required a redesign.

## 2. Final architecture

The repository has no existing Mermaid documentation convention, so this Markdown diagram uses text and adds no diagram dependency.

```text
Customer/Admin browser -> BlueBook frontend -> BlueBook backend -> BlueBook PostgreSQL tables
                                                   |
                                                   | POST /shipments + creation receipt
                                                   v
Carrier operator (Postman/Thunder Client) ------> Mock Carrier -> carrier-owned PostgreSQL schema
                                                   |
                                                   +-- authenticated webhook --> BlueBook backend
```

Browser never directly contacts Mock Carrier or the integration webhook. Both services can reuse the existing PostgreSQL container, with separate schemas/migration ledgers and no cross-schema FK. Mock is a separate Node process/package. E2E additionally uses a restricted carrier login and proves it cannot query BlueBook orders.

Sequence: Admin action → BlueBook ShippingService → carrier creation receipt → local shipment/CREATED commit → UI. Operator PATCH → carrier physical/event commit → callback → BlueBook event/status transaction → OrdersService on DELIVERED → customer/Admin explicit refresh → UI. `ShippingModule → OrdersModule` is one-way; no circular import.

## 3. Domain ownership

| Owner | Responsibilities |
|---|---|
| Orders / existing related domains | Order lifecycle/history, completion, cancellation, payment relationship/COD settlement, refund policy, inventory, VIP and recommendations; existing DB triggers create notifications |
| BlueBook Shipping | Local shipment representation/history, provider HTTP adapter, eligibility checks for creating delivery, authenticated/deduplicated webhook projection |
| Mock Carrier | Physical delivery simulation, remote idempotency, persisted carrier events, callback attempt/retry metadata |
| Frontend | Presentation, create/refresh actions; authenticated BlueBook reads only |

Shipping never directly writes `orders.status='completed'`. Its DELIVERED handler joins the caller transaction through `OrdersService.completeDeliveredShipment`, which delegates to the existing completion transition body. All side effects commit or roll back with the BlueBook delivery event/status.

## 4. Database model

BlueBook migration **019_shipping_foundation**, registered after 018, follows the existing transactional `pg` migration runner. Mock owns independent **001_mock_carrier**. No Phase 4 schema change.

| Table | Keys / constraints / data |
|---|---|
| `shipments` | BIGSERIAL PK; INTEGER order_id NOT NULL UNIQUE FK→orders; provider(40); nullable external_shipment_id(180); tracking_code(120) NOT NULL UNIQUE; checked status; created_at/updated_at |
| `shipment_events` | BIGSERIAL PK; BIGINT shipment_id FK→shipments ON DELETE CASCADE; external_event_id(180) NOT NULL; UNIQUE(shipment_id,external_event_id); checked status; nullable description(500); occurred_at/created_at |
| `mock_shipments` | BIGSERIAL PK; unique external_shipment_id and tracking_code; positive INTEGER reference_order_id (no BlueBook FK); unique idempotency_key; CHAR(64) request_hash; JSONB destination; nonnegative BIGINT COD; checked status; timestamps |
| `mock_shipment_events` | BIGSERIAL sequence PK; globally unique UUID event_id; shipment FK ON DELETE CASCADE; checked status; description(500), occurred_at/created_at; delivery_state, attempts, last_attempt_at, delivered_at, last_http_status, safe last_error_code |

Both event tables and both shipment tables enforce the same seven shipping statuses below. Unique constraints supply identity lookup indexes. Additional indexes: BlueBook `shipment_events_timeline(shipment_id,occurred_at,id)` and carrier `mock_events_timeline(shipment_id,id)`. BlueBook sorts timeline by occurrence time/ID; carrier keeps event insertion sequence. Event payload identity/status/description/time is not rewritten on retry; only attempt metadata changes. Carrier callback states: NOT_REQUIRED, PENDING, SUCCEEDED, FAILED.

Address snapshots remain in orders. Shipping copies shipping_recipient_name/phone/address_line/ward/district/province/note from that order, never current Address Book data.

## 5. API contracts

| BlueBook route | Access / purpose |
|---|---|
| `POST /api/admin/orders/:id/shipment` | Admin session; create or return existing shipment; HTTP 201 |
| `GET /api/admin/orders/:id/shipment` | Admin session; shipment read; 200 |
| `GET /api/orders/:id/shipping` | Authenticated order owner; read; 200 |
| `POST /api/integrations/shipping/webhook` | X-Shipping-Webhook-Secret; process/deduplicate event; 201 |

Read response: provider, trackingCode, status, createdAt, updatedAt, events with status/description/occurredAt. Internal provider IDs, secrets and raw upstream response fields are excluded. Owned order without shipment returns 404 `Shipment not found`; missing/foreign customer order returns 404 `Order not found`. Frontend distinguishes these. Existing AdminGuard uses 401 for non-admin; this convention remains intact.

BlueBook sends carrier `POST <SHIPPING_API_URL>/shipments`, headers X-API-Key and stable `Idempotency-Key: bluebook-order-<orderId>`, body `{orderId,destination:{recipientName,phone,addressLine,ward,district,province,note},codAmount}`. Receipt is `{externalShipmentId,trackingCode,status:"CREATED",occurredAt}`. Webhook body is `{eventId,trackingCode,status,description?,occurredAt}`. Timestamps require valid timezone-aware ISO8601. Invalid fields/transitions are 400; unknown tracking 404; uniqueness conflict 409; missing integration configuration 503; upstream create failure/invalid receipt sanitized to 502.

## 6. Status/state machine

| From | Allowed next |
|---|---|
| CREATED | PICKED_UP |
| PICKED_UP | IN_TRANSIT |
| IN_TRANSIT | OUT_FOR_DELIVERY |
| OUT_FOR_DELIVERY | DELIVERED, DELIVERY_FAILED |
| DELIVERY_FAILED | OUT_FOR_DELIVERY, RETURNED |
| DELIVERED | None |
| RETURNED | None |

Exact graph is independently implemented at each service boundary and verified by domain/integration tests; no controllers duplicate it. Duplicate event ID is acknowledged before transition validation. New IDs cannot skip/repeat states. An out-of-order callback is rejected; no timestamp inference bypasses current-state rules.

Order rules: approved without shipment retains legacy manual completion. Any existing non-DELIVERED shipment blocks manual completion, including FAILED/RETURNED. Failed delivery/retry leave order approved. DELIVERED completes through OrdersService. RETURNED does not automatically cancel, refund or restore stock. Pending cancellation blocks completion; BlueBook delivery event/status and completion effects roll back together, while carrier physical DELIVERED remains committed and retryable.

Payment: COD may ship unpaid; COD amount is `max(0, cash_payable - successful payment amount)`, where generated cash_payable already subtracts Bluk. Online/PayOS creation requires a paid record covering cash_payable and sends zero COD. Existing fully-Bluk/zero-cash payment domain creates a zero paid record and skips live provider payment. No payment formula or qualification rule changed.

## 7. Admin workflow

Existing order detail embeds Shipping. After a known no-shipment lookup, approved orders expose “Tạo vận đơn”; known unpaid PayOS disables it with an explanation. Ambiguous client data is left to backend validation. Native Action, synchronous ref gate, loading feedback and existing success toast prevent repeat entry and show returned tracking immediately. Create errors stay in Shipping and preserve order content. Terminal/pending orders do not expose create. Refresh also reads the existing order endpoint; no carrier operator PATCH controls exist in BlueBook.

## 8. Customer workflow

Owned order detail at `/orders` shows neutral preparation if no shipment, then provider/selectable tracking/Vietnamese current status and actual history. Explicit refresh/reopen obtains data; no aggressive polling/localStorage shipping cache. DELIVERED success and order-completed state come from backend reads. DELIVERY_FAILED explains retry/return; RETURNED says returned to BlueBook, without promising refund/cancellation. Existing products/payment/address/review/cancellation behavior remains.

Central `shippingPresentation.ts` maps all seven statuses. Ordered-list timeline preserves repeated OUT_FOR_DELIVERY and actual descriptions without future events. Locale dates use Intl vi-VN; unparseable times display an explicit fallback. Customer/compact Admin controls, status tokens and light/dark surfaces are reused. Targeted 390px checks show no horizontal overflow; text/icons supplement color.

## 9. Mock Carrier behavior

Separate process, default 127.0.0.1:4010; no BlueBook imports or table queries. All routes except `GET /health` require X-API-Key:

- `POST /shipments`: create/recover immutable original receipt, 201.
- `GET /shipments/:trackingCode`: current physical status, snapshot, event timeline and safe delivery metadata.
- `PATCH /shipments/:trackingCode/status`: `{status,description?}`; commit physical status/event, then attempt callback; accepted transition returns 200 even if callback fails.
- `POST /shipments/:trackingCode/events/:eventId/retry`: explicit same-event replay, including acknowledged-event demo replay.

CREATED is NOT_REQUIRED for callback because BlueBook already creates its initial event. Status events persist before delivery. Per-shipment delivery serialization prevents a later event overtaking a PENDING/FAILED predecessor; blocked response includes blockedByEventId. Retry earliest event, then subsequent events. No automatic queue, retry worker or status timer. Attempt state describes delivery attempts; acknowledgment time is retained in metadata. API read does not expose request hash, idempotency key or configuration secrets.

## 10. Idempotency/concurrency

BlueBook order-row locking plus unique order_id yields one local shipment; duplicate create returns existing safely. Stable remote key recovers an ambiguous successful remote create. Carrier advisory lock/unique key persists one shipment for concurrent identical creates. Canonical hashing uses recognized fields in fixed order, trimmed strings and absent optional destination strings as empty; changed recognized payload under the same key is 409. Receipt remains original CREATED after status advance/restart. Different keys intentionally represent separate carrier requests.

Webhook locks order before shipment, deduplicates by `(shipment_id,eventId)` and performs event/current-state/completion changes in one transaction. Delivery replay does not duplicate completion history, COD paid timestamps/rows, recommendation events, notifications or VIP membership updates. The strengthened tests compare VIP/payment snapshots as well as event counts. Phase 4 read-only snapshot isolation prevents pre/post-webhook data mixing within a shipment response; a later refresh observes subsequent commits.

## 11. Security boundaries

Webhook missing configuration fails closed, missing/wrong header fails, and comparison hashes both secrets before timingSafeEqual. Carrier API uses equivalent constant-time handling and requires configured secrets. Auth/session ownership guards remain unchanged. Provider adapter rejects redirects, uses timeout, validates receipt and sanitizes upstream failures. Carrier does not persist raw callback response bodies; logs do not print configured credentials. Frontend has no API keys/webhook secret or direct carrier call.

Tracked env examples contain blank shipping secrets and explicit development placeholders only. Final high-confidence source/diff checks found no introduced real credential material, QA production imports or tracked `.tmp`/generated DB evidence. Existing untouched local env secrets were not copied into reports. This is bounded source/artifact hygiene, not full security certification. Signed real-carrier webhooks/HTTPS/rotation remain deferred.

## 12. Failure/recovery behavior

| Failure | Current response / recovery |
|---|---|
| Carrier down during create | Sanitized 502; no local shipment, order intact; restart carrier and retry Admin create |
| Remote create accepted but local outcome ambiguous | Repeat stable key; same remote identity/receipt; local persistence can recover |
| BlueBook down during operator PATCH | Physical carrier state/event remain committed; failed attempt survives restart; replay same ID |
| Duplicate callback | Current shipment returned; no repeated completion effects |
| Out-of-order/new invalid callback | 400 and no local history mutation; replay in valid order |
| Earlier callback failed | Later event remains persisted but callback blocked; retry predecessor then later event |
| DELIVERED rejected by pending cancellation | Carrier stays DELIVERED; BlueBook stays OUT_FOR_DELIVERY/approved with no delivery event; resolve cancellation via existing domain action, replay same event |
| UI lookup/create failure | Section-local safe feedback and deliberate retry; order details remain available |

HTTP and PostgreSQL do not form a distributed transaction. Explicit persisted retry/idempotency handles this demo boundary; no exactly-once guarantee for arbitrary real providers is claimed.

## 13. Traceability matrix

Business problem: a remote purchaser needs physical delivery and trustworthy tracking. **FR-SHP-01–06 below are documentation aliases for this final matrix**, not claims of previously approved repository requirement IDs; none were found in existing reports.

| Requirement/rule | Design and actual code | Verified evidence |
|---|---|---|
| FR-SHP-01 create shipment | `shipments` unique order; ShippingService.create; AdminShippingController POST; OrderShippingSection | Shipping: “approved COD creates exactly one shipment and CREATED event…”; browser same-turn create → one request |
| FR-SHP-02 send delivery information | OrdersService.create snapshot; ShippingService provider destination; HttpShippingProvider | New “order placed at Address A still ships to A after Address Book edit/default to B” real checkout/service test |
| FR-SHP-03 tracking identity | HttpShippingProvider validated receipt; carrier create persisted BB tracking; ShipmentTimeline | E2E duplicate/ambiguous create recovers same identity; frontend CREATED render/selectable tracking |
| FR-SHP-04 receive status | ShippingWebhookGuard/DTO, ShippingService.webhook, shipping.domain.ts | Missing/wrong/misconfigured secret; invalid/out-of-order transition; concurrent dedup; actual HTTP callback |
| FR-SHP-05 history | shipment_events unique identity/index; read-only snapshot; ShipmentTimeline | Concurrent read snapshot regression; repeated delivery-attempt history; no fabricated future stages |
| FR-SHP-06 customer tracking | CustomerShippingController ownership route; api.orderShipping; OrderDetailView | Customer/foreign/missing order and session tests; browser foreign order renders no tracking |
| Approved/payment/COD/Bluk eligibility | ShippingService.create; existing payments and generated cash_payable | Pending/unpaid rejection; COD Bluk remaining amount; paid PayOS zero COD; relevant Bluk checkout full-online/zero-payable regressions |
| Failed delivery ≠ cancellation; retry remains approved | Explicit state graph; unchanged order lifecycle | Shipping/E2E failure→retry flow and browser explanation |
| DELIVERED → Orders completion | completeDeliveredShipment → transitionInTransaction; real payments/recommendations/VIP and notification trigger | Shipping completion/late-error rollback + VIP/payment snapshot replay checks; E2E completed order |
| RETURNED ≠ refund/cancel/restock | Shipping-only RETURNED; unchanged order/refund/inventory domains | E2E “RETURNED does not cancel, refund or restock…”; browser return copy |
| Domain conflict / physical-state independence | Carrier commit-before-callback; BlueBook transactional completion | New E2E “pending cancellation rejects DELIVERED without rolling back physical carrier state; explicit replay resolves” |

Code/test locations: [Shipping service](backend/src/modules/shipping/shipping.service.ts), [Orders transition](backend/src/modules/orders/orders.service.ts), [carrier service](mock-carrier/src/carrier.cjs), [Shipping tests](backend/src/modules/shipping/shipping.integration.spec.ts), [carrier tests](mock-carrier/test/carrier.spec.cjs), [HTTP E2E](integration-tests/shipping.e2e.cjs), [frontend tests](frontend/tests/shippingPresentation.spec.cjs). Browser evidence/harness is local at `.tmp/shipping-final/browser/`.

## 14. Exact demo script

Use Node 22+ and the existing Docker PostgreSQL setup. From repository root, the verified script names are:

```powershell
npm install
npm install --prefix backend
npm install --prefix frontend
npm install --prefix mock-carrier
docker compose up -d db
```

Create ignored `.env` files from their tracked examples only where missing; preserve current local values. Root `.env`: PostgreSQL database/user/password/DB_PORT. Backend `.env`: matching DATABASE_URL, PORT=3000, local SESSION_SECRET and existing authentication settings. Mock `.env`: MOCK_DATABASE_URL, carrier-owned MOCK_DATABASE_SCHEMA=mock_carrier, MOCK_PORT=4010, MOCK_HOST=127.0.0.1, local MOCK_API_KEY, MOCK_BLUEBOOK_WEBHOOK_SECRET and `MOCK_BLUEBOOK_WEBHOOK_URL=http://127.0.0.1:3000/api/integrations/shipping/webhook` (timeout default 5000).

Backend shipping configuration: `SHIPPING_PROVIDER=standalone-mock`, `SHIPPING_API_URL=http://127.0.0.1:4010`; SHIPPING_API_KEY must match MOCK_API_KEY and SHIPPING_WEBHOOK_SECRET must match MOCK_BLUEBOOK_WEBHOOK_SECRET. Supply your local values only in ignored env, never browser env or this document. Shared local Docker-owner connection can create the carrier schema; a restricted runtime role requires a pre-provisioned schema owned by it. Do not use BlueBook/public as the carrier schema.

Three terminals, root working directory:

```powershell
npm run dev:backend
npm run dev:carrier
npm run dev --prefix frontend
```

Defaults: frontend `http://127.0.0.1:5173`, backend 3000, carrier 4010. Frontend's existing proxy targets backend 3000; if changing ports, adjust the existing proxy and carrier callback URL consistently. Health: `/api/health` on backend and `/health` on carrier. Use an existing authorized Admin account; Google admin setup (GOOGLE_CLIENT_ID/ADMIN_EMAILS) remains the existing auth workflow. No new demo login/auth bypass was added. The test-only signed sessions below are not real Google OAuth certification.

**Main lecturer demo (keep to the happy path):**

1. Customer logs in, chooses an in-stock book, checks out COD with a valid address, then opens the new order in `/orders`.
2. Admin logs in separately, opens `/admin/orders/:id`, approves using “Xác nhận”, then clicks “Tạo vận đơn”. Point out the tracking code; customer refresh shows CREATED.
3. Postman/Thunder Client: add carrier X-API-Key and Content-Type application/json. `PATCH http://127.0.0.1:4010/shipments/:trackingCode/status` with `{"status":"PICKED_UP"}`. Customer clicks “Cập nhật trạng thái”.
4. Repeat PATCH IN_TRANSIT → refresh; OUT_FOR_DELIVERY → refresh; DELIVERED → refresh customer/Admin. Shipment says “Giao hàng thành công”, order “Hoàn tất”, full actual timeline visible. No manual BlueBook webhook call.

Optional, separate order: OUT_FOR_DELIVERY → DELIVERY_FAILED; show BlueBook remains approved. Then OUT_FOR_DELIVERY → DELIVERED and refresh; both attempts remain in history. Another optional order can use DELIVERY_FAILED → RETURNED; explain this does not itself cancel/refund/restock. Show outage/predecessor retries only if asked: carrier GET exposes eventId/attempt state; POST `/shipments/:trackingCode/events/:eventId/retry` in timeline order after backend recovery/domain resolution.

## 15. Tests and results

| Final command/check | Result |
|---|---|
| `npm run test:shipping:e2e` (also backend production build) | **14/14 PASS**, 0 skipped |
| `npm --prefix backend run typecheck` | **PASS** |
| `npm --prefix backend run test:shipping` | **24/24 PASS**, 0 skipped |
| Mock suite / `npm run test:carrier` with local MOCK_TEST_DATABASE_URL | **13/13 PASS**, 0 skipped |
| Existing backend default test file set, isolated schema | **59/59 PASS**, 0 skipped |
| Relevant checkout-rules/voucher-validation/Bluk checkout/Notifications | **58/58 PASS**, 0 skipped |
| `node --test tests/*.spec.cjs` in frontend | **84/84 PASS** (11 shipping), 0 skipped |
| `npm --prefix frontend run build` | **PASS**, existing >500 kB main-chunk warning remains |
| Frontend `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` | **PASS** |
| Targeted final browser run | **18/18 PASS** (17 scenarios plus parent), 0 skipped |
| `git diff --check`, source/artifact review | **PASS** |

Backend default/relevant regressions run through `.tmp/shipping-final/run-regression.cjs`, which provisions a disposable migrated schema and invokes the unchanged test files. Mock test launcher supplies a transient local MOCK_TEST_DATABASE_URL. Standalone `npm test` against regular application data was not used. Repeatable tests require local test credentials with schema-create/drop privileges; two-process E2E also provisions/drops a restricted temporary carrier role. No regular application data/env was modified.

Browser uses actual frontend production preview, rebuilt backend and separate carrier process. It performs customer checkout, Admin approval/create, automatic callbacks, normal/failure-retry/return displays, dual order/shipment refresh, errors, same-turn duplicate prevention, identity/unmount guards, keyboard and 390px Admin/customer light/dark. Carrier PATCH comes from the external HTTP driver equivalent to Postman; browser never calls carrier/webhook. This is browser-driven verification of the manual script, not a human Postman session. No browser JS errors or sampled horizontal overflow.

Local evidence under `.tmp/shipping-final/`: `before-shipping-tests.txt` (expected failing race before fix), `CHANGE-JUSTIFICATION.md`, final suite/build/typecheck logs, `regression-summary.json`, `browser-tests.txt`, `browser/browser-verification.json`, seven targeted viewport screenshots and source/hygiene checks. Earlier reports/counts are historical, not silently relabeled as fresh results. No unrelated historical browser campaign was run.

## 16. Deferred production concerns

Real carrier certification/accounts, trusted HTTPS and signed/rotatable webhooks, background retry/queue/reconciliation, distributed guarantees, rate-limit/monitoring platforms, automatic RETURNED refund/cancellation policy, real-time browser push and unrelated bundle optimization remain outside this project stabilization. No shipper/vehicle/GPS/routing feature was added. Current scope supports persisted explicit retry and demo-safe recovery, not a production carrier SLA or whole-site accessibility/security certification.

## 17. Final status

**PASS — SHIPPING FEATURE STABILIZATION COMPLETE.** Phase 1/2/3 business behavior, API contracts and ownership remain preserved, with the narrowly proven Phase 4 read-consistency correction. One production file, two strengthened test files and this final document changed during Phase 4; all prior user working-tree changes and phase reports remain.

**NO COMMIT. NO PUSH.** Stop here; no automatic real-carrier integration or additional feature phase.
