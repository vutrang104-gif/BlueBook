# BlueBook approved QA fixes — implementation report

Implementation completed on `nguyentrang2`. Existing working-tree edits were preserved. No browser automation or visual QA was performed. No commit, push, merge, rebase, reset, restore, clean, stash, or branch switch was performed.

## 1. Exact files changed in this task

These paths list this task's changes, rather than every pre-existing modified/untracked file reported by Git.

Backend:

- `backend/src/database/migrations.ts`
- `backend/src/modules/orders/orders.controller.ts`
- `backend/src/modules/orders/orders.service.ts`
- `backend/src/modules/orders/pricing.ts`
- `backend/src/modules/orders/checkout-rules.spec.ts` — new
- `backend/src/modules/reviews/reviews.service.ts`
- `backend/src/modules/reviews/reviews.integration.spec.ts`
- `backend/src/modules/reviews/reviews.lifecycle.spec.ts` — new
- `backend/src/modules/reviews/reviews.postgres.spec.ts` — new

Frontend:

- `frontend/src/main.tsx`
- `frontend/src/qa-fixes.css` — new
- `frontend/src/components/Toast.tsx` — new
- `frontend/src/components/Reviews.tsx`
- `frontend/src/services/ApiError.ts` — new
- `frontend/src/services/api.ts`
- `frontend/src/types/app.ts`
- `frontend/src/admin/api.ts`
- `frontend/src/admin/components/Common.tsx`
- `frontend/src/admin/inventoryValidation.ts` — new
- `frontend/src/admin/pages/InventoryPage.tsx`
- `frontend/src/admin/pages/CategoriesPage.tsx`
- `frontend/src/admin/pages/AuthorsPage.tsx`
- `frontend/src/admin/pages/OrderDetailPage.tsx`
- `frontend/src/admin/pages/ReviewsPage.tsx`
- `frontend/src/admin/pages/WithdrawalsPage.tsx`
- `frontend/src/admin/pages/BooksPage.tsx`
- `frontend/src/admin/pages/PromotionsPage.tsx`
- `frontend/src/pages/OrdersPage.tsx`
- `frontend/src/pages/BookDetailPage.tsx`
- `frontend/src/pages/CheckoutPage.tsx`
- `frontend/src/pages/account/AccountReviews.tsx`
- `frontend/src/pages/account/OrderDetailView.tsx`
- `frontend/src/features/store/checkoutQuoteState.ts` — new
- `frontend/tests/checkoutQuoteState.spec.cjs` — new
- `frontend/tests/inventoryValidation.spec.cjs` — new

Documentation:

- `QA-FIXES-IMPLEMENTATION.md` — this report

## 2. Migration and review lifecycle

Added migration `013_review_one_edit` to the existing migration registry:

- `edit_count INTEGER NOT NULL DEFAULT 0`
- Database check: `edit_count BETWEEN 0 AND 1`
- Nullable `edited_at TIMESTAMPTZ`

Existing reviews receive zero edits used. `UNIQUE(user_id,book_id)` is unchanged; no order-item association was added.

The update is one atomic SQL statement restricted by review ID, owner ID, and `edit_count=0`. It increments the count and records edit/update timestamps. An owned locked review returns `REVIEW_EDIT_LIMIT_REACHED`; a missing/non-owned review remains not-found. Review responses, Admin listing, and reviews embedded in order responses expose `editCount`, `canEdit`, and `editedAt`.

The application database was not migrated during this task. The migration was validated against an isolated PostgreSQL test schema. The existing backend startup migration runner will apply it when the updated backend starts.

## 3. Customer deletion and Admin moderation

Customer DELETE returns `REVIEW_DELETE_NOT_ALLOWED`; it performs no deletion. Customer delete controls were removed. Admin physical moderation deletion remains unchanged and was tested. Repeated purchases continue sharing the customer/book review.

## 4. Review UI

The account review modal shows all distinct surviving book IDs at once, with cover, title, review content, and individual status/action:

- No review: **Chưa đánh giá / Đánh giá**.
- Zero edits used: **Đã đánh giá / Sửa đánh giá**.
- One edit used: **Đã chỉnh sửa / Đã khóa**, disabled.

Only the chosen book expands an editor. `initialBookId` opens that book when editable and focuses its list entry. Product-detail review controls and order-detail controls also respect the lock. Aggregate order actions use **Xem đánh giá** when all books are already reviewed.

## 5. Toast and error architecture

Added dependency-free `ToastProvider` / `useToast()`. Notifications appear at viewport top-center above modal overlays. Success uses `role=status` and dismisses after 3 seconds; errors use `role=alert` and dismiss after 4.5 seconds. Each toast can also be dismissed manually.

The affected Admin mutation paths no longer write submission failures into loading errors. Modal failures stay local; general actions such as moderation deletion use error toasts. Successful mutations use success toasts. Loading failures retain the existing `ErrorState`.

Both API wrappers now preserve HTTP status, business code, and validation-message arrays through `ApiError`, while rendering human-readable messages to customers.

## 6. Inventory validation

Frontend validation trims reasons before checking 2–500 characters. Whitespace-only input fails locally with Vietnamese feedback beside the field. Restock requires integer delta >=1. Manual adjustment requires a nonzero integer and nonnegative resulting stock. Threshold requires an integer in inclusive range 0–100000; an empty threshold is invalid.

Failures preserve the modal and draft. Busy submission disables the primary action, prevents duplicate submission, and prevents close/backdrop dismissal. Success closes the modal, refreshes inventory, and shows a toast. Opening, editing, closing, and successful submission clear relevant stale errors.

## 7. Order and product navigation

Order cards now open detail through mouse click or Enter/Space, with hover/focus affordance. Child actions stop propagation. Cancellation from the list opens its cancellation dialog directly and does not call card-detail navigation.

Order-detail covers and titles link to `/books/:id` when the ID survives. Null IDs remain historical non-link snapshots. Unavailable public product detail shows a customer-facing unavailable state and a link back to orders. Historical order data is retained.

## 8. Saved voucher candidate endpoint

Added authenticated `POST /api/orders/voucher-candidates` using the existing validated cart DTO. It accepts only book IDs/quantities for cart pricing and loads current prices/categories from the database.

`OrdersService.voucherCandidates` obtains the user's saved promotions, then evaluates each through the shared `price()` / `loadPromotion()` / VIP / `calculatePricing()` path. This is one frontend candidate request, rather than independent quote requests per voucher. The response includes display fields, eligibility, human-readable reason/code, actual estimated savings, configured per-user limit, used/remaining personal uses, and expiration.

Candidates reserve no usage and create no order/usage records. Existing VIP membership reconciliation remains part of the pricing path. New order creation retains its promotion-row lock, transaction, idempotency, snapshots, single-voucher rule, and authoritative final validation.

## 9. Strict scope and minimum order basis

Shared `calculatePricing()` now rejects book/category promotions if any line is outside scope. `OrdersService.price()` maps this to `PROMOTION_SCOPE_MISMATCH` with the approved Vietnamese message. Order-scoped promotions remain unaffected. Minimum spend still uses gross merchandise subtotal.

## 10. Sorting and picker display

Actual estimated saving is **base final total without promotion minus candidate final total with promotion**, using the same pricing engine and VIP interaction.

Sort order is:

1. Eligible before ineligible.
2. Actual estimated saving descending.
3. Expiration ascending.
4. Promotion ID ascending.

The picker shows distinct eligible/ineligible groups. Eligible cards display current-order saving. Ineligible cards remain visible with disabled apply actions and red human-readable reasons, including minimum shortfall and required membership tier. Raw business codes are not shown.

Direct code entry remains supported without saving; applying a code does not auto-save it.

## 11. Personal limits and global exhaustion

Configured personal limits display remaining uses, such as **Còn 2/3 lượt**. Exhausted personal limits show used/limit. Null limits produce no fabricated numeric allowance. Previous use alone does not disable a voucher.

Global exhaustion returns `PROMOTION_USAGE_LIMIT_REACHED` and **Voucher đã hết lượt sử dụng.**, with exhausted status rather than expired status. It takes precedence over a remaining personal allowance. Usage continues to be consumed at qualifying order creation; cancellation/rejection does not release it.

## 12. Stale quote and async protection

Quotes carry the cart/code/reconciliation identity. A render with changed inputs cannot display the earlier discounted quote, even before an effect executes. Automatic quote requests and explicit applications share request sequencing; old responses cannot overwrite newer cart state. Candidate requests have their own sequencing and input identity.

When an applied voucher fails revalidation with a promotion business error, Checkout clears the code and discounted quote, obtains a fresh base quote through the normal quote effect, refreshes candidate eligibility, and shows the removal feedback. Checkout submission is disabled without a current quote. Structured promotion failures at final creation also clear the invalid voucher so base pricing can recover.

## 13. Tests and build results

All targeted checks passed:

- Backend: **26 passed, 0 failed, 0 skipped** across review lifecycle, isolated PostgreSQL migration/concurrent-edit verification, checkout rules, and the pre-existing voucher-validation tests.
- Frontend: **18 passed, 0 failed** across new quote-state/inventory-validation tests and existing cart-state tests.
- Backend `npm run build`: passed.
- Frontend `npm run build` (TypeScript + Vite): passed after the final order-card cancellation and structured voucher-failure feedback changes.
- `git diff --check`: passed.

Tests cover first/second/concurrent edits, customer deletion rejection, duplicate recreation prevention, Admin deletion, usage 0/3–3/3, global 49/50 and 50/50, strict book/category scope, order scope, real-saving parity with quote including caps/fixed discounts/VIP, minimum shortfall, expiration/start/active reasons, membership, deterministic ties, unsaved direct codes, quote response races, and inventory bounds.

PostgreSQL checks created only an isolated test schema and removed it afterward. No application business records were changed. The existing application-table review integration test was updated for the new deletion policy but was not run against application data.

The sandbox blocks process spawning. Tests were run in one process; Vite/esbuild ran with approved execution escalation. Vite reports the existing-style advisory for a bundle over 500 kB; the build succeeds.

Reproduce the targeted tests from `backend`:

```powershell
node -r ts-node/register -r dotenv/config -e "require('./src/modules/reviews/reviews.lifecycle.spec.ts');require('./src/modules/reviews/reviews.postgres.spec.ts');require('./src/modules/orders/checkout-rules.spec.ts');require('./src/modules/orders/voucher-validation.spec.ts')"
```

From `frontend`:

```powershell
node -e "require('./tests/checkoutQuoteState.spec.cjs');require('./tests/inventoryValidation.spec.cjs');require('./tests/cartState.spec.cjs')"
```

## 14. Manual QA remaining

No browser automation was used and visual QA is not claimed. After starting the updated backend so its migration runs, manually check:

- Toast position, dismiss timing, modal layering, mobile layout, keyboard focus.
- Inventory whitespace/short/long reasons, zero/fractional/negative adjustments, empty/out-of-range threshold, draft preservation, busy controls.
- Review list with mixed states, per-book editor targeting, one-edit lock in both account/product views, repeated-purchase sharing.
- Card mouse/keyboard navigation; review/cancel actions staying independent; cover/title product links and unavailable products.
- Voucher groups, red reasons, real-saving order, remaining usage, mixed-cart rejection, direct unsaved code, and voucher removal/base-price recovery after cart changes.
- A final-use race between users, with final order creation rejecting the loser and no cancellation usage restoration.

Branch remains `nguyentrang2`. All prohibited Git operations were avoided. Figma was not modified.
