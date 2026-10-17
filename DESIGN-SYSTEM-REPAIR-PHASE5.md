# BlueBook Design System Repair — Phase 5

## A. Status

Commerce migration implemented on `nguyentrang3`, based on `dd8ffc5` plus existing Phase 1–4 working changes. Local verification only; external payment certification remains PARTIAL. No commit or push performed for this phase.

Overall: **PARTIAL** with completed local migration. Cart **PASS**, Checkout **PASS (local COD)**, Payment return **PARTIAL (local states/polling pass; external integration unverified)**, Orders **PASS**, Order detail **PASS**, Refund **PASS (local request/ledger only)**. Transaction semantics **PASS** for the documented matrix; full provider combinations are not certified.

## B. Files changed

Phase 5 production scope (relative to fresh source-before, not Git HEAD): `frontend/src/components/{Action.tsx,core-controls.css}`, `frontend/src/features/addresses/AddressForm.tsx`, `frontend/src/main.tsx`, `frontend/src/pages/{CartPage,CheckoutPage,OrdersPage,PaymentReturnPage}.tsx`, `frontend/src/pages/{commerce.css,paymentPresentation.ts}`, `frontend/src/pages/account/{OrderDetailView.tsx,RefundsPage.tsx,orderPresentation.ts}`. New test: `frontend/tests/paymentPresentation.spec.cjs`. This report and local evidence/maps are new. Older dirty Phase 1–4 and campaign files were preserved.

## C. Flow inventory

Cart → Checkout → `/payment/return` or `/payment/cancel` → `/orders` → detail via `?orderId=` / selected panel → cancellation/refund information and `/account/refunds`. No invented `/orders/:id` route. See [inventory](.tmp/design-repair-phase5-20261016/COMMERCE-FLOW-INVENTORY.md).

## D. States

Order, payment, cancellation request, credited refund and withdrawal are independent dimensions. See [state matrix](.tmp/design-repair-phase5-20261016/COMMERCE-STATE-MATRIX.md) for exact fixture/test coverage and unit-only cases.

## E. Reused contracts

Phase 3 title/section/meta, surface, spacing and semantic colors; Phase 4 native Action, comfortable/compact density, Field error/focus roles and existing AccountModal lifecycle. Specialized selectors remain specialized.

## F. Contract expansions

Danger Action variant and opted-in transaction presentation were documented in inventory before migration. No commerce palette or new generic card framework. AddressForm gains optional density; only Checkout opts in. [Component map](.tmp/design-repair-phase5-20261016/COMMERCE-COMPONENT-MAP.md) records ownership and rationale.

## G. Cart

Native remove/proceed controls use Action; stepper names identify the book. Task title, metadata, stock and total consume existing roles. Arithmetic, stock cap, reconciliation and decrement-at-one removal are unchanged. Empty/populated/stock-change screenshots and actual quantity/remove operations are covered.

## H. Checkout

Native address fields opt into comfortable density and error associations. Note and submit retain Phase 4 contracts; radios and voucher/address logic are unchanged. Runtime exposed a 1px width change when reconciliation refreshed the amount label; the CTA container now has a bounded 320px width. No business values are frozen. Real local COD submit verifies voucher total, note, quantity, method, idempotency key and single request while busy.

Visual review also found legacy `.field-error` important rules overriding the opt-in Field contract. Checkout native errors and withdrawal amount errors omit that legacy class; other AddressForm consumers keep it. Final validation checks confirm 12px error text, the existing danger foreground and matching invalid border.

## I. Payment return

Pure presentation mapping distinguishes missing/loading/read error/unpaid/pending/paid/failed/expired/cancelled/no-record. Paid completed/cancelled orders no longer say they await shop confirmation. Existing polling and cancellation handler are unchanged. Result copy updates in a polite atomic live region. Provider checkout/webhook/settlement: **LOCAL/FIXTURE VERIFIED ONLY**, not externally certified.

## J. Orders

Removed clickable article semantics around nested buttons. Explicit native detail/cancel/review actions remain. Filter buttons expose pressed state in a named group. Blank card area no longer opens detail; use “Xem chi tiết”. Existing filter groups and handler behavior remain.

## K. Order detail

Status badge/banner and actions consume shared presentation. Price breakdown, contact/address, history, progress, retry eligibility, refund amount and review ownership remain unchanged. All five order states are captured at 1440/390.

## L. Refund

Withdrawal amount and bank select use Field contract; amount error is associated with its field. Existing submit has readable disabled/busy treatment. Pending/completed/rejected withdrawal labels receive corresponding semantic colors. Cancellation-request enums get Vietnamese labels separately. Real local withdrawal verifies available/reserved balance deltas; no bank transfer is executed.

## M. Transaction semantics

Pending order is warning; approved info; completed success; rejected danger; cancelled neutral. Paid payment does not imply fulfilled order, and cancelled order does not imply a credited refund. No eligibility/state-machine/schema changes.

## N. Copy

[Copy map](.tmp/design-repair-phase5-20261016/TRANSACTION-COPY-MAP.md) explains each correction from observed API facts. No speculative refund promise or newly invented retry behavior.

## O. Mobile

Fresh 1440/390 captures, Checkout360 and Profile390/360 regression. Checkout still places order summary before shipping information: retained deliberately because no evidence supports changing the sequence. CTA fits its container; order actions wrap. This is geometry/interaction verification, not a usability-study claim.

## P. Accessibility

Native controls/links retain keyboard behavior. Order cards avoid nested interactive semantics. Filter pressed state, scoped live payment copy, associated native address/withdrawal errors and existing modal trap/restore are verified. Existing semantic role contrast and danger focus are checked; specialized bank/address selectors have not been redesigned or certified by this phase.

## Q. Business regression

`business-verification.json` records actual local quantity/remove, address validation, radios, voucher COD submission, cancellation, withdrawal ledger, controlled payment polling and cancellation request. `business-source-invariants.json` compares 56 unchanged extracted function/effect bodies against fresh source-before. This supplements runtime tests; it does not claim exhaustive proof of every business path. No backend/API files, migrations or provider integration were changed.

## R. Phase 1–4 regression

Main native interaction suite; focused BookCard/Auth/Account suite; cinematic nine checks; functional contrast/notification/Profile suite; modal containment/nesting/busy Escape; component suite including real local Admin category creation and toast. Foundation analysis: 579 checks; Rewards static artwork crops have zero pixel delta. Header geometry, Alice theme/art and Profile390/360 retained. Existing Admin busy-mutation limitation is still recorded below.

## S. Build/tests

Frontend build passes; 73 unit tests pass, including six new payment-presentation tests. Browser results and exact counts are in the artifact README/test summary. Build retains the existing >500KB chunk warning. Sandbox blocked esbuild child spawning on one attempt; approved local execution completed the build. QA harness endpoint/selector mismatches were corrected against actual source before final results. Fresh final screenshots replace intermediate captures after CTA sizing.

## T. Known issues carried forward

Admin Categories mutation/busy guard risk; Home recommendation/fake-card ownership finding; existing large JS bundle. No scope expansion into those areas. Earlier Phase 1–4 reports remain the detailed source for deferred items.

## U. DISCOVERED — OUT OF PHASE 5

PaymentReturn retains state/error when query changes within the same mounted component until its existing effect resolves. No routing/reset behavior is changed here. Payment retry retains its existing async guard behavior. Native address fields now have error associations; specialized administrative picker accessibility remains separate work.

## V. Intentionally deferred

External payOS redirect/webhook/settlement and real bank transfer; full Account/Admin/voucher migration; bank-selector redesign; Checkout reorder/sticky redesign; full combinations of backend failures; bundle splitting. No Phase 6 implementation.

## W. Recommendation for Phase 6

Prioritize an isolated review of remaining async mutation contracts (Admin Categories and payment retry), then specialized picker accessibility and mounted-route state ownership. Define fixtures and acceptance criteria before extending component coverage. Keep business changes separately reviewable.

Evidence: [artifact README](.tmp/design-repair-phase5-20261016/README.md), [before/after gallery](.tmp/design-repair-phase5-20261016/index.html).
