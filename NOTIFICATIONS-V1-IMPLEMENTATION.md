# BlueBook Notification V1

Đã triển khai chuông dùng chung, trang `/notifications`, thông báo giao dịch và đăng ký nhắc mở bán. Backend và frontend chạy tại `http://localhost:3000/api` và `http://127.0.0.1:5173`.

## A–C. Dữ liệu, loại thông báo và API

Migration mới `017_notifications_v1` trong `backend/src/database/notifications.migration.ts`. Không sửa SQL của migration cũ cho tính năng này; không tạo lịch mở bán giả cho sách đang bán.

- `notifications`: owner, category/type, title/message, internal target, metadata, unique event key, `read_at`, `created_at`. API suy ra `isRead` từ `read_at`; ID bigint trả về string. Index owner + thời gian/id và partial index unread.
- `product_release_reminders`: unique `(user_id, book_id)`, thời gian đăng ký và `notified_at`; index subscription chưa gửi theo sách.
- `books`: `release_at TIMESTAMPTZ`, `release_status` gồm `on_sale/scheduled/cancelled`. Sách cũ mặc định `on_sale`. Backend trả `is_upcoming/is_purchasable` dựa trên giờ server.

| Category | Type | Sự kiện thật |
| --- | --- | --- |
| ORDER | ORDER_APPROVED | Đơn được duyệt |
| ORDER | ORDER_REJECTED | Đơn bị từ chối |
| ORDER | ORDER_CANCELLED | Đơn bị hủy |
| ORDER | ORDER_COMPLETED | Đơn hoàn tất |
| PAYMENT | PAYMENT_SUCCESS | Backend ghi nhận payment paid, gồm COD được xác nhận khi hoàn tất |
| PAYMENT | PAYMENT_FAILED | Payment link đã tạo thật bị failed/expired |
| PAYMENT | REFUND_COMPLETED | Ledger ghi có ví hoàn tiền thành công |
| PRODUCT | PRODUCT_RELEASED | Sách mở bán, chỉ cho subscriber |

API có prefix `/api`:

| Method | Path | Kết quả |
| --- | --- | --- |
| GET | `/notifications?page=1&limit=20&category=ORDER` | List newest, total, unreadCount; category optional; limit tối đa 50 |
| GET | `/notifications/unread-count` | Unread của customer hiện tại |
| PATCH | `/notifications/:id/read` | Đọc một notification, trả item và count |
| PATCH | `/notifications/read-all` | Đọc tất cả của owner, trả count |
| GET | `/books/:id/release-reminder` | Trạng thái subscription và lịch server |
| POST | `/books/:id/release-reminder` | Đăng ký idempotent |
| DELETE | `/books/:id/release-reminder` | Hủy subscription chưa gửi của owner |
| PATCH | `/admin/books/:id/release-schedule` | Admin đặt trạng thái/lịch; lịch tương lai có timezone |

## D–F. Header, popover và trang danh sách

Thứ tự customer: lời chào → Bell → Profile → Cart → Bluk. Guest/admin không có Bell. Badge chỉ xuất hiện khi count > 0, tối đa `9+`; lỗi count giữ số đã xác minh, không giả về 0. Fetch khi auth ready, đổi route/focus, và polling 90 giây; phản hồi count cũ không ghi đè một thao tác đọc mới.

Popover icy-white rộng 400px, latest 6, semantic icons, unread dot/background, relative time, skeleton, lỗi/retry, empty state và footer luôn thấy. Portal tránh bị backdrop-filter của header cắt; mobile giữ lề 12px. Escape trả focus về Bell, click ngoài đóng, Tab được giữ trong popover. Mở Bell không gọi API đọc. Click row chỉ navigate sau PATCH thành công, cập nhật count/read; lỗi giữ nguyên target/count. Mark-all cập nhật sau success. Nếu có thông báo mới vừa đến trong lúc mark-all, count có thể vẫn lớn hơn 0 đúng theo dữ liệu server.

`/notifications` dùng shared header, phân trang 20 dòng, tabs Tất cả / Đơn hàng / Thanh toán & hoàn tiền / Ra mắt. Target đơn là `/orders?orderId=…`; OrdersPage tải chi tiết qua API có ownership và mở view chi tiết hiện hữu. Product target là `/books/:id`.

## G–H. Giao dịch và chống trùng

Payload giao dịch được tập trung trong hàm PostgreSQL `bluebook_notification_event`, với trigger trên order status, payment status và ledger hoàn tiền. Đây là lựa chọn phù hợp các transaction SQL hiện hữu: mọi đường cập nhật nghiệp vụ thành công đều được bao phủ, notification rollback cùng nghiệp vụ; không cần thêm lời gọi lặp ở từng nhánh service.

Không thông báo cho update giữ nguyên trạng thái, pending, redirect frontend, lỗi validation hoặc lỗi tạo payment link. Reason nội bộ không xuất hiện trong message. Refund chỉ thông báo sau ledger `ORDER_REFUND_CREDIT`, không ngay lúc khởi tạo refund.

Unique `(user_id,event_key)` chống retry/webhook/job trùng: order theo đơn + trạng thái, payment theo payment + type, refund theo refund ID, release theo book ID. Không có voucher, rewards, mini game hay broadcast.

## I–J. Nhắc mở bán và scheduler

Admin: **Sách → Thêm thao tác → Lịch mở bán**. Chọn Sắp mở bán và ngày giờ Việt Nam; form gửi offset `+07:00`, DB lưu TIMESTAMPTZ. Đổi lịch giữ subscription. Hủy ra mắt không gửi thông báo. Ngừng bán hoặc category inactive cũng không gửi.

Book detail upcoming hiển thị “Nhắc tôi khi mở bán”; guest vào login flow có sẵn, customer đăng ký/hủy bằng API. Sách đang bán vẫn dùng CTA mua bình thường. Backend chặn quote/checkout của sách chưa đến giờ hoặc cancelled; card, store và cart dùng eligibility server để chặn thêm/mua sách đó, giữ giao diện hiện hữu. Detail cập nhật từ server mỗi phút hoặc khi focus; browser clock chỉ dùng hiển thị thời gian.

Job chạy lúc backend khởi động và mỗi 60 giây, xử lý tối đa 100 sách/lượt. Một CTE atomic khóa sách `FOR UPDATE SKIP LOCKED`, mở bán, tạo notification cho pending subscriber rồi đánh dấu sent. Schedule/subscribe/unsubscribe dùng cùng khóa sách. Sách phải active, category active và stock > 0 để gửi lời nhắc “có thể đặt mua”. Sách hết hàng chờ tới khi mua được. Retry, nhiều backend instance và restart không tạo trùng. Backend phải hoạt động để job chạy; khởi động lại sẽ xử lý lịch đã đến hạn.

V1 gửi một lần cho mỗi sách/user; không có nhiều campaign mở bán lại cho cùng sách.

## K–L. Auth và ownership

Customer APIs lấy user ID từ session context, bỏ qua mọi owner do client tự gửi. Admin bị từ chối notification V1; lịch mở bán được AdminGuard bảo vệ. Read owner khác trả 404 và không thay đổi dữ liệu. Subscription và mark-all scope theo owner. Target chỉ nhận đường dẫn nội bộ thuộc orders/books/account. SQL dùng parameters và API validate pagination/category/ID.

## M–P. Ảnh và kiểm tra

- [Desktop popover](.tmp/notifications/desktop-popover.png), [desktop page](.tmp/notifications/desktop-page.png).
- [Mobile popover 360px](.tmp/notifications/mobile-popover.png), [mobile page](.tmp/notifications/mobile-page.png).
- [Nhắc mở bán](.tmp/notifications/release-reminder.png), [admin lịch mở bán](.tmp/notifications/admin-schedule.png).
- [Loading](.tmp/notifications/loading.png), [error](.tmp/notifications/error.png), [browser results](.tmp/notifications/results.json).

Kết quả:

- `npm run build --prefix backend`: pass.
- `npm run build --prefix frontend`: pass; còn cảnh báo Vite bundle > 500KB hiện hữu.
- `npm run test:notifications --prefix backend`: **6/6 pass**, không skip. PostgreSQL schema riêng được tạo/xóa cho QA: migration đầy đủ, actual order service transitions/retry/invalid transition, duplicate webhook, actual refund ledger/rollback, owner A/B, read-all, pagination/category, HTTP guard/admin guard, subscribe retry/unsubscribe, future/new schedule, cancelled/inactive, non-subscriber, job đồng thời/chạy lại, purchase eligibility trước/sau release.
- `node --test tests/cartState.spec.cjs` chạy từ frontend: **13/13 pass**, bao gồm eligibility mở bán và các invariant reconciliation cũ. Khi chạy từ frontend dùng `node --test tests/cartState.spec.cjs`.
- `node .tmp/qa-notifications.cjs`: **16 kịch bản pass**, không page error. Guest/admin Bell, guest login, admin timezone, header order, badge 0/1/9+, không auto-read, read failure, owned order target, same-target close, mark-all, category/page UI, count failure, loading/retry, empty, subscribe/unsubscribe và mobile fit.

Browser dùng API fixtures để kiểm tra UI có kiểm soát; không seed notification production. Backend dùng PostgreSQL thật trong schema cách ly. Provider verify và HTTP session-token resolution được stub trong test; không gọi thanh toán payOS thật. App sử dụng AuthService và PayOSProvider hiện hữu khi chạy bình thường.
