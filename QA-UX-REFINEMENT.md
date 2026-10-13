BlueBook — báo cáo batch UX và moderation, 05/10/2026

Đã hoàn tất phạm vi được yêu cầu trên branch `nguyentrang2`. Báo cáo chỉ liệt kê thay đổi của batch này; các chỉnh sửa có sẵn trong working tree được giữ nguyên.

1. **File thay đổi/thêm (24 file code/test và báo cáo này):**

| File | Thay đổi trong batch |
| --- | --- |
| `backend/src/database/migrations.ts` | Thêm migration 014 |
| `backend/src/modules/account/account.service.ts` | Trả allowance từ promotion_usages |
| `backend/src/modules/books/books.service.ts` | Loại review ẩn khỏi điểm/count sách gợi ý |
| `backend/src/modules/reviews/dto/review.dto.ts` | Validate bộ lọc admin và boolean visibility |
| `backend/src/modules/reviews/reviews.controller.ts` | Bộ lọc và PATCH visibility dưới AdminGuard |
| `backend/src/modules/reviews/reviews.service.ts` | Soft-hide/restore, public aggregates, admin query |
| `backend/src/modules/reviews/reviews.postgres.spec.ts` | Migration/moderation/filter/allowance trong schema test riêng |
| `backend/src/modules/refunds/withdrawals.moderation.spec.ts` | Test service bằng fixture, không dùng DB tài chính thật |
| `frontend/src/admin-polish.css` | Toolbar, searchable selector, bảng/detail rút tiền |
| `frontend/src/admin/api.ts` | Tham số review list và PATCH visibility |
| `frontend/src/admin/types.ts` | Visibility và editCount của AdminReview |
| `frontend/src/admin/components/BookFilter.tsx` | Selector sách tìm kiếm qua API, dùng style combobox hiện có |
| `frontend/src/admin/pages/ReviewsPage.tsx` | Toolbar, phân trang và confirm hide/restore |
| `frontend/src/admin/pages/WithdrawalsPage.tsx` | Bảng, detail, tabs, search/sort, xác nhận mutation |
| `frontend/src/admin/withdrawalPresentation.ts` | Mã WD, counts, search và sorting |
| `frontend/src/components/VoucherCard.tsx` | Allowance nhỏ trong stub |
| `frontend/src/features/store/voucherAllowance.ts` | Hiển thị allowance từ dữ liệu backend |
| `frontend/src/features/store/voucherPickerState.ts` | Reducer reset và guard phiên modal |
| `frontend/src/pages/CheckoutPage.tsx` | Portal, input cố định, reset, guard request và lỗi inline |
| `frontend/src/pages/HomePage.tsx` | Chỉ thu hẹp type của savedVouchers về ID được sử dụng; giữ flow/cinematic |
| `frontend/src/pages/account/VouchersPage.tsx` | Badge allowance, tên truy cập input |
| `frontend/src/qa-fixes.css` | Toast, layering/proportions modal, allowance |
| `frontend/src/types/app.ts` | VoucherAllowance dùng chung; discovery không giả định có counters |
| `frontend/tests/moderationUx.spec.cjs` | Test allowance/modal/withdrawal presentation/admin moderation |
| `QA-UX-REFINEMENT.md` | Báo cáo này |

2. **Migration:** `014_review_visibility` thêm `reviews.is_hidden BOOLEAN NOT NULL DEFAULT FALSE`. Không đổi uniqueness, edit_count hay ownership. Đã áp dụng và kiểm tra trong schema test riêng. Backend tự áp dụng qua migration bootstrap khi khởi động; chưa chạy migration trực tiếp vào schema ứng dụng đang dùng.

3. **Toast:** góc trên phải desktop cách mép 22px, rộng tối đa 340px; nền xanh lá/đỏ/xanh dương nhẹ, icon/tiêu đề/message/X gọn. Giữ role alert/status, timeout success/info 3s và error 4.5s, animation vào/ra và reduced motion. Layer 2000 nằm trên các dialog hiện tại.

4. **Header account:** giữ sửa scoped từ batch trước: marker account dùng position relative và cuộn khỏi viewport. Không sửa CSS/scroll cinematic. Orders và các route /account dùng behavior này.

5. **Avatar:** giữ toggle, pointerdown outside capture, Escape và cleanup listeners từ batch trước. Wrapper bao cả avatar/menu nên click trong menu không đóng trước khi action chạy.

6. **Review customer:** giữ các trạng thái Chưa đánh giá / Đã đánh giá và action Đánh giá / Sửa đánh giá / Xem đánh giá. Hết lượt sửa mở nội dung chỉ đọc với ghi chú nhẹ. Không đưa lại wording Đã khóa hoặc Đã chỉnh sửa.

7. **Wallet allowance:** API saved-vouchers trả `perUserLimit`, `usedByUser`, `remainingByUser` trực tiếp từ promotion_usages. Limit 2, dùng 0 → ×2; dùng 1 → Còn 1/2 lượt; dùng 2 → trạng thái user_exhausted hiện có. NULL không hiện số giới hạn giả. Badge nằm trong stub, dùng cùng convention ở checkout.

8. **Checkout filtering:** giữ bộ lọc frontend hiện có: loại expired/disabled/global-exhausted/per-user-exhausted/invalid. Voucher sống nhưng thiếu minimum/scope/tier hoặc chưa bắt đầu vẫn hiện trong nhóm chưa đủ điều kiện, có nút disabled và lý do đỏ. Không lọc bỏ khỏi ví, không đổi backend ranking theo saving thật.

9. **Modal layering/sizing:** nguyên nhân header che modal là stacking context do `.customer-page` có isolation. Overlay được portal vào document.body, fixed toàn viewport với layer 1400, trên header và dưới toast. Desktop rộng tối đa 900px, cao tối đa 75vh/dvh; viewport nhỏ/thấp có override. Header, input và footer không cuộn; chỉ danh sách voucher cuộn. Card desktop min-height 130px, stub 144px, tiền nowrap; không ép chiều cao khi nội dung cần thêm chỗ. Có khóa body scroll và quản lý focus/Tab/Escape.

10. **Modal reset:** X/Hủy/backdrop/Escape và apply thành công đều reset draft/codeError/actionError/checking. Mở mới luôn sạch. Generation guard chặn success/error/finally của phiên cũ ghi vào phiên mới; quote sequence vẫn chặn response sai giỏ. Đóng picker không xóa appliedCode của checkout, và yêu cầu quote hiện tại được làm mới.

11. **Inline validation:** draft giữ nguyên khi lỗi trong cùng phiên. Lỗi trường không bị quote reload/candidate refresh/loading xóa; chỉ edit, apply thành công hoặc đóng modal xóa. Mã rỗng báo lỗi local, không gọi quote base để giả apply thành công. Save voucher đã áp dụng có nhãn mã rõ ràng và lỗi action riêng, không xóa lỗi của draft khác. Pattern inline của ví voucher được giữ.

12. **Review soft-hide:** `PATCH /api/admin/reviews/:id/visibility` với `{isHidden:boolean}`, bảo vệ bằng AdminGuard. UPDATE chỉ đổi is_hidden. Normal Admin UI dùng EyeOff/Eye và modal xác nhận đúng nội dung; không gọi hard delete. Endpoint/helper hard-delete cũ được giữ cho compatibility, không dùng trong flow này.

13. **Public AVG/count:** cả public review list/summary và rating/count trong related books đều bỏ review ẩn. Restore đưa review vào lại. Giả định private own-review state và đánh giá gắn với đơn vẫn cho chủ review xem nội dung của mình; đây không phải public list. Review ẩn vẫn chặn create trùng và giữ quyền sửa theo edit_count; sửa nội dung không tự restore visibility.

14. **Admin Reviews:** search tên/email/comment/book title hoặc ID sách; selector sách có tìm kiếm API giới hạn 20 kết quả; lọc 1–5 sao và visible/hidden/all. Backend áp dụng cùng WHERE cho rows/count trước LIMIT/OFFSET. Đổi bộ lọc về trang 1, tránh response cũ và xử lý trang cuối bị hụt sau moderation.

15. **Admin Withdrawals:** bảng gọn với mã/khách/số tiền/ngân hàng/ngày/status; click hoặc Enter/Space mở detail. Detail dùng bank/account snapshots, requested/completed/rejected timestamp, admin_note/bank_reference khi có thật. Pending mới có actions; chọn action chỉ mở confirm, xác nhận mới mutate. Reject yêu cầu nhập lý do, complete có note/reference tùy chọn. Tabs có counts, mặc định pending; search mã/name/email, sort newest/oldest và empty state theo tab. Giữ API array hiện có nên search/sort/count thực hiện trên frontend; chưa thêm backend pagination cho withdrawals.

16. **Tests:** backend 36 pass, 0 fail, 0 skip; frontend 31 pass, 0 fail, 0 skip. Đã thêm 7 subtests PostgreSQL cho moderation/filters/public aggregates/related aggregates/allowance; 3 service fixture tests cho completion/rejection/idempotency; 7 frontend tests cho allowance/modal/reset/late responses/search/sort/no hard-delete UI. Các test review one-edit/concurrency, strict scope, real-saving ranking, voucher limits/direct-code và stale quote trước đó vẫn pass. PostgreSQL test tạo rồi xóa schema riêng; không mutate dữ liệu tài chính/live.

Backend command (cwd backend):

```text
node -r ts-node/register -r dotenv/config -e "require('./src/modules/reviews/reviews.lifecycle.spec.ts');require('./src/modules/reviews/reviews.postgres.spec.ts');require('./src/modules/orders/checkout-rules.spec.ts');require('./src/modules/orders/voucher-validation.spec.ts');require('./src/modules/refunds/withdrawals.moderation.spec.ts')"
```

Frontend command (cwd frontend):

```text
node -e "require('./tests/moderationUx.spec.cjs');require('./tests/voucherPickerState.spec.cjs');require('./tests/checkoutQuoteState.spec.cjs');require('./tests/inventoryValidation.spec.cjs');require('./tests/cartState.spec.cjs')"
```

17. **Build/typecheck/diff:** backend `npm run build` pass (Nest/TypeScript); frontend `npm run build` pass (tsc -b + Vite); standalone frontend tsc -b pass. `git diff --check` pass. Vite vẫn cảnh báo bundle JS >500kB; đây không phải build failure.

18. **Manual QA:** chưa chạy trình duyệt hoặc browser automation, chưa xác nhận visual QA pass. Cần khởi động lại backend để migration bootstrap áp dụng schema mới, rồi kiểm tra toast, header account/home, dropdown, modal trên desktop/mobile/viewport thấp, currency nowrap, modal reset trong request chậm và hai admin confirmation flows.

19. Branch giữ nguyên **nguyentrang2**.

20. Không commit/push/merge/rebase/reset/restore/clean/stash; không switch branch, không sửa Figma. Giữ review identity/one-edit/customer no-delete, voucher strict scope/no stacking/usage consumption, không hoàn usage khi cancel/reject, backend pricing/locking và direct code không auto-save. Không thay đổi Promotions list/form.
