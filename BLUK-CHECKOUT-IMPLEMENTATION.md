# Bluk checkout — 11/10/2026

## Kết quả

BlueBook có icon Bluk chính thức trên header dẫn thẳng tới `/rewards`. Checkout có một hàng toggle ngay dưới voucher; không có input số xu, slider, popup hay banner mới. Toggle gửi ý định `useBluk`; backend tự tính số dùng tối đa. Order, payment, ledger và Refund Wallet dùng lại các module hiện có.

API local đã chạy bản mới ở cổng 3000; frontend ở http://localhost:5173. Migration `016_bluk_checkout` đã áp dụng vào database local hiện có `bluebook_preview`; health API trả HTTP 200. Dữ liệu kiểm thử nằm trong schema tạm, được xóa sau khi chạy.

## A. File tạo/sửa trong task này

Backend:

- Tạo `backend/src/database/bluk-checkout.migration.ts`.
- Sửa `backend/src/database/migrations.ts` để đăng ký migration 016.
- Tạo `backend/src/modules/rewards/bluk-checkout.ts`: đọc/khóa ví, reserve, spend, release, restore.
- Sửa `backend/src/modules/orders/orders.service.ts`: báo giá, khóa checkout, snapshot, hủy/từ chối, dữ liệu chi tiết đơn.
- Sửa `backend/src/modules/orders/dto/create-order.dto.ts` và `quote-order.dto.ts`: boolean `useBluk` tùy chọn.
- Sửa `backend/src/modules/orders/pricing.ts`: tránh chia cho 0 khi phân bổ giảm giá cho đơn có tổng 0.
- Sửa `backend/src/modules/payments/payments.service.ts`: cash payable, thanh toán nội bộ 0đ, finalize, release và xử lý lỗi.
- Sửa `backend/src/modules/refunds/refunds.service.ts`: bỏ qua payment có cash amount 0 khi tạo hoàn tiền mặt.
- Tạo `backend/src/modules/rewards/bluk-checkout.postgres.spec.ts` và `backend/qa-bluk-tests.cjs`.
- Cập nhật mock ví trong `checkout-rules.spec.ts` và `voucher-validation.spec.ts`; giữ nguyên các assertion nghiệp vụ cũ.

Frontend:

- `frontend/src/components/layout/SiteHeader.tsx`: một action icon chính thức dẫn tới Rewards, giữ các action/header hiện có.
- `frontend/src/pages/CheckoutPage.tsx`: toggle, báo giá theo ý định, dòng Bluk riêng, khóa submit đồng bộ, xử lý đơn cũ đã hủy khi retry.
- `frontend/src/customer-experience.css`: style gọn cho icon/toggle.
- `frontend/src/services/api.ts`, `frontend/src/types/app.ts`: request/response fields.
- `frontend/src/pages/OrdersPage.tsx`, `frontend/src/pages/account/OrderDetailView.tsx`, `frontend/src/admin/pages/OrderDetailPage.tsx`: số Bluk/cash riêng trong đơn.
- `frontend/src/pages/PaymentReturnPage.tsx`: trang quay về từ hủy thanh toán cho phép hủy đơn qua API có xác thực để giải phóng Bluk.
- Tạo `frontend/qa-bluk-checkout.cjs`: HTTP/browser QA thực tế trên schema tạm.

Các thay đổi có sẵn trong workspace ngoài danh sách trên được giữ nguyên. Daily check-in, streak, mức thưởng và xác suất minigame không được viết lại.

## B–C. Migration và schema

`016_bluk_checkout` bổ sung:

| Bảng | Field/index | Ý nghĩa |
|---|---|---|
| `bluk_wallets` | `reserved_balance BIGINT >= 0` | Bluk đang giữ chỗ; `balance` hiện có là số khả dụng |
| `orders` | `bluk_used BIGINT` | Snapshot số Bluk dùng, không âm, không vượt `total` |
| `orders` | `cash_payable NUMERIC(14,2) GENERATED` | Luôn bằng `total - bluk_used` |
| `orders` | `bluk_status` | `none / reserved / spent / released / restored` |
| `bluk_ledger` | `order_id` FK | Giao dịch liên kết đơn |
| `bluk_ledger` | UNIQUE `(order_id,type)` | Không lặp event cho một đơn |

`orders.total` tiếp tục là giá trị đơn sau voucher/VIP và trước Bluk, được API trả thêm tên `amount_before_bluk`. Giữ nghĩa cũ của giá trị hàng hóa cho báo cáo và VIP, vì Bluk là phương tiện thanh toán loyalty. `cash_paid` được đọc từ payment đã thanh toán của đơn, không suy ra từ ví hiện tại.

Trigger hiện có được mở rộng: mọi thay đổi available/reserved phải đi qua ledger bất biến. Trigger kiểm tra user, order, số tiền và trạng thái nguồn. CHECK constraints ngăn available/reserved âm. Không có bảng ví thứ ba, không gộp Refund Wallet.

## D. API

Không tạo endpoint checkout song song:

- `POST /api/orders/quote`: nhận thêm `useBluk?: boolean`; trả `blukBalance`, `amountBeforeBluk`, `blukUsed`, `cashPayable`. `finalTotal` dùng cho UI là cash payable.
- `POST /api/orders`: nhận thêm `useBluk?: boolean`; giữ `idempotencyKey` hiện có. Dùng auth user, giá sách/voucher/VIP và số dư thật trong DB.
- List/detail order trả thêm `amount_before_bluk`, `bluk_used`, `bluk_status`, `cash_payable`, `cash_paid`.
- `/api/rewards/history` đọc trực tiếp ledger hiện có nên tự hiển thị spend/restore; không phải đồng bộ thủ công.

Client không được quyết định `blukAmount` hoặc `userId`. Validation whitelist loại chúng khỏi DTO; `useBluk` không phải boolean bị từ chối. Số âm/thập phân do client tự gửi không trở thành ledger.

## E. Tính tiền trước/sau

Trước: subtotal → voucher → VIP → total.

Sau: subtotal → voucher → VIP → `amountBeforeBluk` → `min(availableBluk, amountBeforeBluk)` nếu bật → `cashPayable`.

Hiện project chưa tính phí vận chuyển; UI vẫn ghi “Xác nhận sau”. Không tự thêm phí hoặc tính lại discount trên Bluk.

Ví dụ đã kiểm tra bằng browser: 100.000đ − voucher 10.000đ − VIP 9.000đ − 24.600 Bluk = **56.400đ**. Dòng tổng giảm vẫn chỉ là 19.000đ. Tắt toggle giữ cách tính cũ và không tạo ledger Bluk.

Quote thay đổi khi cart/voucher/ý định thay đổi; khi trở lại tab, quote cũng được tải lại để phản ánh số dư/giá/VIP mới. Quote không reserve hay spend. Reload không tự bật toggle.

## F. Payment và concurrency

| Tình huống | Available delta | Reserved delta | Event |
|---|---:|---:|---|
| Giữ chỗ X | −X | +X | `BLUK_RESERVE` |
| Thanh toán thành công | 0 | −X | `BLUK_SPEND` (amount = −X) |
| Thất bại/hết hạn/hủy khi chưa thanh toán | +X | −X | `BLUK_RELEASE` |
| Hủy/từ chối sau khi spend | +X | 0 | `ORDER_CANCEL_RESTORE` |

Vì spend tiêu thụ phần reserved, không cộng tổng cột `amount` của mọi loại ledger để suy ra available. Trigger áp dụng đúng hai delta trong bảng trên; test đối soát cả hai balance từ ledger.

- Checkout cùng user được serialize bằng advisory transaction lock; khóa wallet khi dùng Bluk. Order, inventory, reserve, ledger cùng transaction.
- Cùng idempotency key và nội dung trả lại đơn cũ; key cũ với ý định khác trả conflict. 12 request đồng thời và retry sau khi mất response chỉ tạo một order/spend.
- COD: reserve rồi spend trong transaction tạo đơn; tiền mặt còn lại thu theo COD cũ. Hủy/từ chối hoàn snapshot Bluk một lần.
- PayOS còn cash: giữ chỗ Bluk; provider chỉ nhận `cash_payable`. Webhook đã verify khóa order trước khi finalize.
- Cash bằng 0: ghi payment nội bộ `provider=manual`, `amount=0`, `status=paid`; không gọi PayOS. Order vẫn chờ cửa hàng duyệt/giao theo workflow hiện có.
- Đơn có Bluk mà tạo PayOS thất bại được hủy, trả inventory và release Bluk. Retry key cũ không reserve lại. UI nhận đơn đã hủy sẽ giữ cart, thông báo và cho đặt đơn mới bằng ý định mới.
- Hết hạn dùng worker/deadline hiện có. Khi quay về trang cancel, người dùng có thể hủy đơn qua API có xác thực; nếu chưa hủy, deadline vẫn bảo vệ phần giữ chỗ.
- Chặn duyệt đơn có Bluk còn reserved, tránh bỏ qua thanh toán và làm phần giữ chỗ tồn tại vô hạn.
- Success/cancel/expiry đua nhau dùng cùng order row lock. Tiền đến sau khi đơn hủy vào Refund Wallet theo cash amount; không spend lại Bluk đã release/restore.
- Đơn 100% Bluk bị hủy không tạo tiền rút được trong Refund Wallet.

## G–H. Kiểm thử

Lệnh tái chạy:

```powershell
# Backend: runner tạo schema tạm, chạy toàn bộ .spec.ts, rồi cleanup.
cd backend
node qa-bluk-tests.cjs

# Frontend: dev server cần chạy tại 5173, API QA tự chạy ở 3002/3001.
cd ../frontend
node --test tests/*.spec.cjs
node qa-bluk-checkout.cjs
node qa-rewards.cjs
```

Runner đọc cấu hình local mà không in credentials; có thể truyền `TEST_DATABASE_URL` để chọn database local khác.

Kết quả:

| Nhóm | Pass | Fail | Skip |
|---|---:|---:|---:|
| Toàn bộ backend, gồm checkout/rewards/order/voucher/VIP/payment/refund và các regression khác | 141 | 0 | 0 |
| Trong đó suite Bluk checkout PostgreSQL mới (gồm test cha) | 30 | 0 | 0 |
| Frontend unit regression | 52 | 0 | 0 |
| Browser checkout/HTTP | 15 | 0 | 0 |
| Browser Rewards regression | 15 | 0 | 0 |

Backend/frontend production build đều pass. Vite còn cảnh báo bundle >500KB hiện có.

Coverage theo matrix yêu cầu:

- 1–6: OFF, balance 0/thiếu/bằng/dư, giá 0 và voucher 100%; assert order, wallet, payment và số lần gọi provider.
- 7–10, 33: DTO/HTTP với amount vượt balance/payable, âm, decimal, userId giả, useBluk sai kiểu; auth ownership được giữ nguyên.
- 11–15: voucher, VIP, kết hợp; quote thay đổi quantity, bỏ voucher và browser đổi giá authoritative khi ON để kiểm tra cap.
- 16–18, 24: hai checkout khác key; 12 request cùng key; mất response sau commit rồi retry thật bằng browser.
- 19–23, 25: reserve/success/duplicate/failure/expiry/full Bluk; trả đúng cash cho provider; không gọi provider ở 0đ.
- 26–28: cancel/reject/resubmit, approved cancellation review; race success với cancel/expiry; khôi phục một lần.
- 29–32: đối soát available/reserved từ ledger, trigger cấm sửa ví/ledger trực tiếp; history spend/restore qua UI; reload/quote không spend.
- 34: toàn bộ test backend/frontend hiện có và luồng Rewards browser chạy lại.

Evidence: `backend/qa-bluk-backend-results.txt`, `backend/qa-bluk-checkout-results.txt`, `frontend/qa-bluk-frontend-results.txt`, `frontend/qa-artifacts/bluk-checkout/results.json`, `frontend/qa-artifacts/rewards-redesign/results.json`.

## I–K. Screenshot và entry point

- [Checkout desktop](frontend/qa-artifacts/bluk-checkout/checkout-desktop.png)
- [Checkout mobile 390px](frontend/qa-artifacts/bluk-checkout/checkout-mobile-390.png)
- [Checkout mobile 360px](frontend/qa-artifacts/bluk-checkout/checkout-mobile-360.png)
- [Chi tiết đơn trả toàn bộ bằng Bluk](frontend/qa-artifacts/bluk-checkout/order-detail.png)

Đã mở và kiểm tra các ảnh. Browser click `.header-bluk-link` dùng `/rewards-assets/bluk-coin.png` và xác nhận route `/rewards`; không cần mở menu tài khoản.

## L. Giới hạn xác minh

Không thực hiện giao dịch ngân hàng/PayOS tiền thật. Test backend dùng provider stub để điều khiển success/failure/duplicate/late callback; các transaction, locks, constraints, ledger, API và browser dùng PostgreSQL thật. Browser xác nhận full Bluk thành công ngay cả khi credentials PayOS trống.

Không còn case thất bại trong matrix tự động. Phí vận chuyển vẫn theo hệ thống hiện tại, chưa được chốt/tính ở checkout. Refund Wallet không được thêm làm phương thức thanh toán trong task này.
