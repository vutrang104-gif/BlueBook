BlueBook — complete manual-QA / UX refinement, 06/10/2026

Đã triển khai phần còn thiếu, giữ các sửa đã có từ batch trước. Báo cáo phân biệt rõ file đổi trong lượt này và behavior được giữ nguyên. Manual visual QA vẫn dành cho người dùng.

1. **Exact files changed:** 19 file code/test và báo cáo này. Các file dirty từ trước không được liệt kê thành thay đổi mới.

| File | Thay đổi lượt này |
| --- | --- |
| `backend/src/modules/reporting/reporting.service.ts` | Count yêu cầu rút tiền pending trong dashboard |
| `backend/src/modules/reporting/reporting.operational.spec.ts` | Tests DTO và dữ liệu operational trong schema riêng |
| `backend/src/modules/inventory/dto/inventory.dto.ts` | Chấp nhận stock=attention |
| `backend/src/modules/inventory/inventory.service.ts` | Lọc kết hợp active low/out đúng ngưỡng từng sách |
| `frontend/src/admin/components/Common.tsx` | StatCard có optional Link drill-down |
| `frontend/src/admin/dashboardPresentation.ts` | Destinations và work items từ counts |
| `frontend/src/admin/pages/DashboardPage.tsx` | KPI links và Cần xử lý; bỏ ghi chú ngưỡng cố định sai |
| `frontend/src/admin/pages/OrdersPage.tsx` | Đọc/sync status URL; tránh response bộ lọc cũ |
| `frontend/src/admin/pages/InventoryPage.tsx` | Đọc/sync stock URL, option kết hợp, sequence cho tải dữ liệu |
| `frontend/src/admin/pages/UsersPage.tsx` | Đọc/sync role URL; tránh response bộ lọc cũ |
| `frontend/src/admin/pages/WithdrawalsPage.tsx` | Khoảng ngày, counts theo search/date, status URL |
| `frontend/src/admin/withdrawalPresentation.ts` | Search/date predicate dùng chung cho rows/counts |
| `frontend/src/admin/types.ts` | pending_withdrawals trên DashboardData |
| `frontend/src/admin-polish.css` | Date control, KPI hover/focus, work queue |
| `frontend/src/pages/account/OrderDetailView.tsx` | Review state/action duy nhất trong mỗi card sách |
| `frontend/src/pages/OrdersPage.tsx` | Bỏ count đầu sách lặp bên cạnh tổng số sản phẩm |
| `frontend/src/qa-fixes.css` | Pill 140×30, title truncation, spacing, modal 83vh/dvh |
| `frontend/tests/operationalUx.spec.cjs` | Date boundaries/combinations/counts/sorting và dashboard destinations |
| `frontend/tests/orderDetailReview.spec.cjs` | Server render và per-book action callback tests |
| `QA-COMPLETE-UX-REFINEMENT.md` | Báo cáo này |

2. **Migration:** không thêm migration trong lượt này. `014_review_visibility` từ batch trước được giữ và kiểm tra lại bằng test schema riêng.

3. **Toast:** giữ top-right 22px, rộng tối đa 340px, soft green/red/blue, icon/title/message/X, shadow/radius gọn, animation và reduced motion; success/info 3s, error 4.5s; role status/alert và layer 2000. Không cần sửa lại phần đang đúng.

4. **Account header:** giữ scoped `data-page-area="account"` + position relative để cuộn khỏi viewport. Áp dụng /account và /orders. Không thay cinematic/home header hoặc scrolling.

5. **Avatar:** giữ toggle, outside pointerdown capture, Escape, click trong menu chạy bình thường, cleanup listeners và đóng khi route thay đổi.

6. **Review wording:** giữ Chưa đánh giá / Đã đánh giá, action Đánh giá / Sửa đánh giá / Xem đánh giá. Hết edit allowance mở read-only với stars/comment/book và ghi chú nhẹ. Không đưa lại Đã khóa / Đã chỉnh sửa vào review customer.

7. **Order-detail deduplication:** xóa toàn bộ block riêng “Đánh giá của bạn · ...” và nút review tổng ở cuối detail. Mỗi sản phẩm có đúng một hàng review state (stars khi có review) và một action đúng book ID. Order chưa completed hoặc bookId NULL không có review action. Book links, cancellation và pricing snapshots được giữ.

8. **Order list:** giữ mã/ngày/ảnh và title đại diện/tổng số sản phẩm/tổng tiền/status/action hợp lệ. Bỏ số đầu sách lặp trong cùng summary. Title clamp hai dòng, body gap gọn; giữ card click, Enter/Space, stopPropagation ở actions và cancellation dialog trực tiếp.

9. **Status pills:** account order badges min-width 140px, height 30px, horizontal padding 18px, rounded pill, text centered/nowrap. Pending warm neutral, approved blue/slate, completed green, cancelled/rejected red; không tăng chiều cao đáng kể. Overrides đặt sau account CSS, kể cả mobile.

10. **Wallet usage:** giữ perUserLimit/usedByUser/remainingByUser từ backend; ×2 lúc dùng 0, Còn 1/2 lượt lúc dùng 1, exhausted khi hết lượt, NULL không giả số. Badge ở stub và dùng cùng convention trong checkout.

11. **Dead vouchers:** giữ loại expired/disabled/global/per-user exhausted khỏi checkout picker, nhưng giữ chúng trong ví. Voucher sống thiếu minimum/tier/strict scope hoặc scheduled còn hiện disabled với reason đỏ. Backend real-saving ordering không đổi.

12. **Modal layering:** giữ createPortal vào document.body để thoát isolation của customer-page; fixed inset 0, layer 1400 trên header, dưới toast. Không thay homepage header để chữa layering.

13. **Modal size/list viewport:** desktop width tối đa 900px; đổi max-height từ 75 lên 83vh/dvh theo yêu cầu mới 80–85vh. Header/X/input/footer không cuộn; chỉ list cuộn. Giữ card min-height 130px, stub 144px, currency nowrap, override mobile/viewport thấp. Mục tiêu thấy khoảng 2–3 card phụ thuộc chiều cao viewport và nội dung; chưa xác nhận bằng visual QA.

14. **Modal reset:** giữ reset draft/codeError/actionError/checking trên X/Hủy/backdrop/Escape/apply thành công. Guard phiên chặn reply cũ sau đóng/mở. Không reset checkout appliedCode; quote được làm mới và vẫn có stale quote protection.

15. **Direct-code errors:** giữ draft trong cùng phiên, lỗi inline riêng không bị quote/candidate loading xóa; edit/apply thành công/close mới xóa. Mã rỗng validate local. Không dùng toast thay field-level error; direct code không auto-save.

16. **Soft-hide backend:** giữ persisted is_hidden, AdminGuard và PATCH visibility; chỉ đổi flag, không đổi edit_count/ownership/uniqueness. Hard-delete endpoint compatibility còn tồn tại nhưng normal moderation UI không gọi.

17. **AVG/count:** public review list và related-book aggregates đều loại is_hidden; restore đưa review vào lại. Private own-review/order flows vẫn cho chủ review xem nội dung của mình; hidden review tiếp tục chặn create trùng và không reset edit allowance.

18. **Admin Reviews:** giữ icon EyeOff/Eye, confirm modal đúng nội dung, backend search name/email/comment/title/ID, searchable book selector, rating/visibility filters và pagination. Không redesign Promotions.

19. **Withdrawals table/detail:** giữ bảng gọn, keyboard/click mở detail, snapshots bank/account, requested/rejected/completed timestamp và note/reference khi có thật. Chỉ pending có mutation actions và cả hai đều có confirmation; financial service giữ nguyên.

20. **Withdrawal dates:** một nút Khoảng ngày mở modal shell hiện có với Từ ngày/Đến ngày, Đặt lại/Áp dụng. Draft chưa apply không thay filter; from > to báo inline. Cả hai biên inclusive theo ngày Việt Nam (Asia/Ho_Chi_Minh, UTC+7, phù hợp reporting hiện tại), không cắt mất phần cuối ngày. Hỗ trợ from-only/to-only/reset. Cùng predicate kết hợp search/date cho rows và counts ở cả ba tab; status/sort tiếp tục áp dụng. API hiện là array, không paginated, nên lọc frontend như kiến trúc hiện có.

21. **KPI drill-down:** dùng Link thật nên có pointer/hover/focus và keyboard Enter. Destinations được hỗ trợ ở target pages:

| KPI | Destination |
| --- | --- |
| Đơn chờ xử lý | `/admin/orders?status=pending` |
| Đơn đang xử lý | `/admin/orders?status=approved` |
| Sắp hết / hết hàng | `/admin/inventory?stock=attention` |
| Khách hàng | `/admin/users?role=customer` |
| Doanh thu thực nhận | `/admin/revenue` |

`attention` là read-only filter mới, backend trả sách active với stock <= low_stock_threshold, đúng điều kiện dashboard. Giữ low/out/in_stock cũ. Target pages đọc URL và đồng bộ filter khi query đổi, không tự sáng tạo status khác với backend.

22. **Cần xử lý:** ba loại row từ counts backend hiện tại: pending_orders, active low_stock_books, pending_withdrawals. Link về module có filter tương ứng, withdrawal dùng `/admin/withdrawals?status=pending`. Count 0 ẩn row; tất cả 0 có note muted. Khách hàng/doanh thu vẫn là KPI, không đưa vào task rows. Không notification database/WebSocket/inbox/assignment/SLA/priority engine.

23. **Tests exact results:** backend **38 pass, 0 fail, 0 skip**; frontend **39 pass, 0 fail, 0 skip**.

Tests mới: 2 backend tests (DTO + PostgreSQL dashboard counts/inventory filter/pagination trong schema riêng), 6 frontend date/dashboard tests, 2 frontend server-render/callback tests cho review deduplication. Tests cũ cho review moderation/AVG/uniqueness/one-edit, voucher allowance/dead/current-order eligibility/ranking/direct-code/stale quotes và withdrawal fixtures vẫn pass. Không mutate business/financial data thật; PostgreSQL operational fixture tạo rồi xóa schema riêng.

Backend command (cwd backend):

```text
node -r ts-node/register -r dotenv/config -e "require('./src/modules/reporting/reporting.operational.spec.ts');require('./src/modules/reviews/reviews.lifecycle.spec.ts');require('./src/modules/reviews/reviews.postgres.spec.ts');require('./src/modules/orders/checkout-rules.spec.ts');require('./src/modules/orders/voucher-validation.spec.ts');require('./src/modules/refunds/withdrawals.moderation.spec.ts')"
```

Frontend command (cwd frontend):

```text
node -e "require('./tests/orderDetailReview.spec.cjs');require('./tests/operationalUx.spec.cjs');require('./tests/moderationUx.spec.cjs');require('./tests/voucherPickerState.spec.cjs');require('./tests/checkoutQuoteState.spec.cjs');require('./tests/inventoryValidation.spec.cjs');require('./tests/cartState.spec.cjs')"
```

24. **Build/typecheck/diff:** backend `npm run build` (Nest/TypeScript) pass; frontend `npm run build` (tsc -b + Vite) pass. `git diff --check` pass. Vite vẫn cảnh báo JS bundle >500kB; build thành công.

25. **Manual QA còn lại:** chưa dùng browser automation và chưa xác nhận visual QA pass. Cần kiểm tra pill/card/title trên mobile, review row trong đơn nhiều sách, voucher viewport desktop/mobile/thấp, toast/header/dropdown, date-control affordance, keyboard drill-down và confirmation tài chính. Nếu backend chưa restart từ batch trước, bootstrap cần áp dụng migration 014 trước test soft-hide; lượt này không có migration mới. Counts phản ánh dữ liệu lúc tải dashboard, không live push. API withdrawals array/frontend filtering được giữ; chưa thêm server pagination ngoài scope.

26. Branch vẫn **nguyentrang2**.

27. Không commit/push/merge/rebase/reset/restore/clean/stash, không switch branch, không sửa Figma. Không đổi review identity/one-edit/customer no-delete, voucher scope/no stacking/ranking/usage semantics, backend pricing/locking/order snapshots hoặc cinematic/home behavior.
