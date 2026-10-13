# Alice Product Launch — browser E2E trên local hiện tại

Ngày 11/10/2026, Edge headless desktop 1440×1000, ứng dụng thật http://localhost:5173, không mock API. Database localhost:5433/bluebook_preview, schema public. Book 7, campaign 1, customer test 4 được tạo qua Register UI.

| Case | Kết quả | Evidence |
|---|---|---|
| Alice cinematic trước release | PASS | Wheel 0 → 1 → 2; palette Header đúng; reminder/detail, không Buy; Bell/Profile/Cart/Bluk còn đủ. |
| Reminder | PASS | Guest mở login; đăng ký customer qua UI; subscribe → unsubscribe → subscribe; reload vẫn subscribed. |
| Book Coming Soon | PASS | Alice cover, giờ release, trạng thái Sắp mở bán, reminder đã bật; Alice detail không có purchase controls. |
| Release transition | PASS | Lịch giữ nguyên 22:51:41.739 UTC+7; job hiện có tự chuyển on_sale; quan sát lúc 22:53:56.099. Public is_upcoming=false, is_purchasable=true, stock=10. |
| PRODUCT_RELEASED notification | PASS | Đúng Alice, đúng một record cho customer 4; reload không duplicate; click tới /books/7. |
| CTA sau release | PASS | Campaign vẫn ACTIVE, Alice còn; Buy/detail thay reminder. Buy tới detail; số orders và localStorage cart không thay đổi. |
| End Early | PASS | Bấm Kết thúc sớm và confirm trong Admin UI; ENDED; public HOME_CINEMATIC=null. So sánh toàn bộ Book, reminder records, notification trước/sau End: không đổi. |
| Home baseline sau End | PASS | Alice scenes bị unmount, Header bỏ palette cinematic; native scroll và CTA tủ sách hoạt động; catalog/recommendations còn. |
| Book sau End vẫn bán | PASS | Detail mở được; Book active/on_sale, stock 10 và purchasable. |

## Bug và giới hạn kiểm tra

Không phát hiện bug ứng dụng, không sửa source/schema, không chạy lại build/unit tests vì không có code ứng dụng thay đổi. Browser E2E không có pageerror.

Script đầu dừng vì selector mua/giỏ áp dụng toàn trang và đếm nút của sách gợi ý phía dưới. Screenshot trước release và source BookDetail xác nhận phần mua Alice chỉ render reminder. Đây là lỗi phạm vi assertion QA; tiếp tục các bước sau release với chính customer đã subscribe, không chỉnh ngược lịch hoặc lặp lại dữ liệu. Hai script QA nằm trong .tmp; results.json chứa kết quả sau khi tiếp tục. Không tuyên bố một lần chạy script liên tục hoàn toàn không lỗi.

Không gọi release job thủ công, không insert reminder/notification trực tiếp. Customer đã đăng ký trước deadline; release notification do lifecycle job tạo. Việc click notification đánh dấu đã đọc là behavior thật đã kiểm tra; End không thay đổi record sau bước đó.

Admin dùng session được AuthService hiện có cấp trong bộ nhớ cho admin active hiện có; không đổi account/role/password. Không kiểm tra Google OAuth login của Admin. Customer đăng ký/login flow qua UI thật; khi tiếp tục QA sau assertion sai, session customer được cấp lại bằng cùng AuthService cho đúng customer đó.

## Screenshots

- [Alice upcoming](.tmp/alice-live-e2e/alice-upcoming.png)
- [Reminder active](.tmp/alice-live-e2e/reminder-active.png)
- [Book Coming Soon](.tmp/alice-live-e2e/book-coming-soon.png)
- [Alice on-sale](.tmp/alice-live-e2e/alice-on-sale.png)
- [Notification](.tmp/alice-live-e2e/notification.png)
- [Admin ACTIVE](.tmp/alice-live-e2e/admin-active.png)
- [Admin ENDED](.tmp/alice-live-e2e/admin-ended.png)
- [Baseline sau End](.tmp/alice-live-e2e/baseline-after-end.png)
- [Machine-readable results](.tmp/alice-live-e2e/results.json)

Dữ liệu test được giữ lại: Book 7 đang bán; campaign 1 ENDED; customer 4, reminder history và notification vẫn tồn tại. Không reset campaign/lịch release sau QA.
