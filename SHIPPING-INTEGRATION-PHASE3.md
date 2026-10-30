# Shipping Integration Phase 3 — Admin + Customer Frontend

Status: **PASS**. Local branch: `nguyentrang3`. Date: 17 October 2026. **No commit or push.** Stop after frontend Phase 3; no real-carrier Phase 4.

## Architecture and scope

Inspected both shipping reports, current routing, customer/Admin details, request/error/toast conventions, foundation contracts and frontend tests. Customer detail is composed inside `OrdersPage` at `/orders?orderId=:id`; Admin detail is `/admin/orders/:id`. Existing clients use authenticated same-origin requests and ApiError. There is no query library to extend, so this change adds no dependency or polling.

Both details consume one domain-specific `OrderShippingSection`, one `ShipmentTimeline`, typed shipment/status/event contracts, centralized presentation helpers and an owner-local request hook. The hook handles read/create busy state, a synchronous duplicate gate, abortable reads, request generations and identity/unmount checks. Shipping state stays in memory; BlueBook remains authoritative. The section refresh control re-fetches shipping **and the existing order endpoint**, so delivered/completed appears from backend data without frontend status inference.

Phase 1 backend and Phase 2 standalone carrier source/API contracts are **preserved unchanged**. No backend production file, carrier source, Orders/Payments rule, route or secret configuration was changed. No browser request targets carrier port/API or the integration webhook. Carrier operations remain external HTTP demo steps.

## Files changed in this phase

| File | Purpose |
|---|---|
| `frontend/src/types/shipping.ts` | Seven-status union, shipment and event types |
| `frontend/src/services/api.ts` | Customer `orderShipping` using existing request helper |
| `frontend/src/admin/api.ts` | Admin read/create methods using existing request helper |
| `frontend/src/features/shipping/shippingPresentation.ts` | Central labels, tones, explanations, date handling, event ordering and safe errors/basic create hints |
| `frontend/src/features/shipping/useOrderShipment.ts` | Lifecycle, refresh/create, duplicate and stale-response protection |
| `frontend/src/features/shipping/ShipmentTimeline.tsx` | Shared provider/tracking/status and actual event timeline |
| `frontend/src/features/shipping/OrderShippingSection.tsx` | Shared customer/Admin section and controls |
| `frontend/src/features/shipping/shipping.css` | Scoped responsive composition consuming existing semantic and Admin theme roles |
| `frontend/src/main.tsx` | Load scoped shipping stylesheet |
| `frontend/src/pages/account/OrderDetailView.tsx` | Embed customer shipping section |
| `frontend/src/pages/OrdersPage.tsx` | Refresh owned order and existing list data after explicit update |
| `frontend/src/admin/pages/OrderDetailPage.tsx` | Embed Admin section, order refresh and existing success toast |
| `frontend/tests/shippingPresentation.spec.cjs` | Focused contract/presentation/API-client tests |
| `SHIPPING-INTEGRATION-PHASE3.md` | This report and demo handoff |

All prior working-tree changes remain. No Header, BookCard, Rewards artwork, modal lifecycle, global token palette or unrelated page redesign was performed.

## APIs reused

| Context | Existing route |
|---|---|
| Customer shipping | `GET /api/orders/:id/shipping` |
| Admin shipping | `GET /api/admin/orders/:id/shipment` |
| Admin create | `POST /api/admin/orders/:id/shipment` |
| Explicit customer order refresh | `GET /api/orders/:id` |
| Explicit Admin order refresh | `GET /api/admin/orders/:id` |

Session cookies continue through existing `credentials: include` clients. Customer uses the ownership endpoint only, without Admin fallback or a new URL accepting provider tracking codes. Shipping keys/webhook secrets never enter browser source or requests.

## Customer and error states

- Known `Shipment not found` 404 after loading an owned order is normal: “Đơn hàng chưa có thông tin vận chuyển”. Pending/approved orders additionally explain BlueBook preparation and handoff. Terminal legacy orders do not misleadingly say preparation is ongoing.
- Shipment exists: provider, selectable tracking text, current Vietnamese status and ordered actual history. Refresh/reopening detail obtains updated state, without a timer.
- DELIVERED uses existing success roles. Order completion and review eligibility still come from the separately refreshed order object.
- DELIVERY_FAILED explains that the last delivery attempt failed and may be retried/returned. RETURNED says the carrier returned the order to BlueBook; neither claims cancellation/refund.
- Missing/foreign order, expired/unauthorized session, temporary shipping lookup failure and neutral no-shipment remain distinct. Only the backend's known `Shipment not found` response is treated as empty; an order/ownership 404 is not silently relabeled as preparation.
- Shipping lookup/create errors remain local to this section; existing address/products/payment/cancellation/review content stays intact. Provider errors are mapped to safe Vietnamese feedback without displaying raw upstream bodies. Order-refresh failure is explained separately even if shipment lookup succeeded.

## Admin create UX

Create appears only after a successful no-shipment lookup for an approved order. Pending/cancelled/rejected/completed orders have no create action. Reliable unpaid PayOS payment data disables create with “Đơn cần thanh toán thành công trước khi tạo vận đơn”. Ambiguous payment data is left to backend validation rather than implementing a second eligibility engine.

Native `Action` shows “Đang tạo vận đơn…” and disables requests while pending; a synchronous ref prevents repeated same-turn handler entry. Success immediately renders the returned tracking/CREATED timeline and existing toast. Failure preserves the order and allows deliberate retry. Backend duplicate-create behavior is reused without new client idempotency keys. No carrier status-changing control was added.

## Labels, timeline and date display

| Status | Central Vietnamese label |
|---|---|
| CREATED | Đã tạo vận đơn |
| PICKED_UP | Đơn vị vận chuyển đã nhận hàng |
| IN_TRANSIT | Đang vận chuyển |
| OUT_FOR_DELIVERY | Đang giao hàng |
| DELIVERED | Giao hàng thành công |
| DELIVERY_FAILED | Giao hàng chưa thành công |
| RETURNED | Đã hoàn hàng |

Timeline is a semantic ordered list of actual events. It preserves repeated statuses and stable order for tied timestamps, sorts valid timestamps chronologically, and fabricates no future events. Every event has visible label/time, with optional real provider description; color is supplementary. Mock-generated descriptions may remain English because they are actual provider text; the canonical status labels are Vietnamese.

Dates use a small `Intl.DateTimeFormat('vi-VN', …)` formatter consistent with the current locale convention, not ISO slicing. Unparseable dates display “Thời gian chưa xác định” and do not produce an invalid datetime attribute.

## Visual/accessibility verification

The new CSS is scoped to shipping. Comfortable customer/compact Admin Action sizing, existing font/spacing/surface/border/radius/status roles and the Admin opt-in theme adapter are reused. Tracking wraps/selects on mobile. Native buttons retain keyboard/focus semantics; no fake tabs or interactive card ancestor. Timeline is readable at 390 px; Admin light/dark were inspected without changing theme owners.

Existing local browser workflow supports screenshots; seven targeted **viewport** captures are in `.tmp/shipping-phase3/`: customer empty/delivered desktop and delivered mobile; Admin CREATED/delivered desktop and delivered light/dark mobile. Screenshots show viewport portions of a scrollable timeline, while event-count/order assertions verify the complete history. No full-site gallery or production screenshot artifact was added.

## Tests and results

| Check | Result |
|---|---|
| New shipping presentation/API tests | **11/11 PASS** |
| Complete existing cheap frontend suite + new tests | **84/84 PASS** (73 existing + 11 new), 0 skipped |
| Targeted real-browser shipping verification | **18/18 PASS** including parent test (17 scenarios), 0 skipped |
| `npm --prefix frontend run build` | **PASS** |
| Explicit frontend TypeScript `tsc --noEmit -p tsconfig.json` | **PASS** |
| `git diff --check` | **PASS** |

Existing Order Detail review, operational/Admin, moderation, cart/checkout/payment and other cheap unit tests passed unchanged. No historical browser suite was rerun: the new browser checks cover the actually touched customer/Admin detail and checkout/approval as the real demo entry path. Backend Phase 1 tests were **not rerun** because backend production files are unchanged, as requested. No provider or backend contract was loosened for frontend tests.

The targeted browser run launches the actual existing backend and standalone mock carrier as separate processes, plus frontend production preview, with isolated disposable schemas/role and real authenticated sessions. Browser requests are bridged to the backend's isolated test port; browser never contacts carrier. Operator PATCH uses a Node HTTP demo driver equivalent to Thunder Client/Postman, with no manual BlueBook webhook calls. This is browser-driven verification of the manual sequence, not a claim that a human ran Postman.

Scenarios include: actual customer COD checkout; existing Admin approve modal; neutral no shipment; same-turn duplicate create → one request; immediate tracking; full automatic delivery and refresh; seven-event retry history; RETURNED; terminal create gating; unpaid PayOS hint; provider error/retry; lookup error/retry; foreign-order denial; desktop/mobile/dark; keyboard; delayed reads across order navigation; and create completion after navigation without stale data/toast. No page JavaScript errors or sampled horizontal overflow; no direct browser carrier/webhook requests.

The first local build needed sandbox permission for esbuild process creation; final build succeeds with the existing >500 kB chunk warning (main JS 642.31 kB, gzip 189.38 kB). One additional browser fixture had Vietnamese encoding damage; the fixture was repaired without a production change. Final counts above are from the passing run, not the earlier failed fixture run.

Local evidence: `.tmp/shipping-phase3/frontend-tests.txt`, `frontend-build.txt`, `frontend-typecheck.txt`, `browser-tests.txt`, `browser-verification.json`, targeted PNGs and source/hygiene checks. Fixtures/secrets are transient; no regular application data/env files were changed or raw credentials logged.

## Exact manual demo

1. Configure the existing ignored backend/carrier env values per [Phase 2 setup](mock-carrier/README.md); keep carrier keys server-side.
2. `docker compose up -d db`.
3. Separate terminals: `npm run dev:backend`, `npm run dev:carrier`, `npm run dev --prefix frontend`.
4. Customer signs in, adds an in-stock book, opens `/checkout`, selects a valid shipping address and COD, then clicks “Đặt đơn”.
5. Admin opens `/admin/orders/:id`, clicks “Xác nhận” and confirms the existing modal.
6. In that Admin Order Detail section, click “Tạo vận đơn”; tracking/CREATED appears immediately. Customer opens the same owned order through `/orders`.
7. In Thunder Client/Postman, use carrier `X-API-Key` and JSON body. `PATCH http://127.0.0.1:4010/shipments/:trackingCode/status` with `{"status":"PICKED_UP"}`. Click “Cập nhật trạng thái” in BlueBook; pickup appears.
8. Repeat carrier PATCH and UI refresh for IN_TRANSIT, OUT_FOR_DELIVERY. Optionally PATCH DELIVERY_FAILED; order stays approved and failure explanation appears.
9. For retry, PATCH OUT_FOR_DELIVERY then DELIVERED. Refresh customer and Admin. Shipment is DELIVERED, order is completed, timeline preserves both delivery attempts. No frontend/manual call to the BlueBook webhook.
10. For another shipment, DELIVERY_FAILED → RETURNED shows the return explanation while leaving cancellation/refund/restock to existing order-domain policy.

## Deferred issues and closure

No frontend blocker remains in the requested scope. Provider production certification, background callback retry/reconciliation and domain conflicts stay as documented in Phase 2; frontend refresh does not solve them. Existing bundle-size warning remains a separate performance task. No automatic polling/real-time notification, browser carrier integration, real carrier, shipper/GPS or new domain policy was introduced. Browser coverage is targeted, not a whole-site accessibility/responsive certification.

**Shipping Frontend Phase 3 complete. Backend Phase 1 and standalone carrier Phase 2 preserved unchanged. No commit/push; no automatic Phase 4.**
