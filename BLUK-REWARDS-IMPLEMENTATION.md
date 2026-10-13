# Bluk Rewards / Điểm danh

Route: **`/rewards`**. Mở từ mục **Bluk Rewards** trong menu tài khoản của header hiện tại.

## Kiến trúc và phạm vi

- Tái sử dụng `SiteLayout`, `SiteHeader`, `StoreContext`, cookie `bluebook_session`, `AuthGuard`, `CurrentUser`, validation pipe và PostgreSQL pool/migration runner của dự án.
- Header có cùng markup/style với Home. Không thêm sidebar điều khiển hoặc thanh tìm kiếm từ ảnh tham khảo.
- Dự án chưa có Bluk/rewards. Thêm module độc lập với Refund Wallet; không tạo ví Bluk trùng một hệ thống cũ.
- Rewards dành cho tài khoản đã đăng nhập, bao gồm admin; owner luôn lấy từ session. Các route vốn chỉ dành cho customer vẫn giữ kiểm tra role cũ.
- V1 triển khai tích thưởng, ví và lịch sử. Checkout hiện chưa hỗ trợ Bluk; đợt này **chưa thêm chi Bluk, reserve/release/finalize hoặc hoàn Bluk khi hủy đơn**. Order, PayOS, Refund Wallet và thống kê khuyến mãi không được sửa trong công việc này. Chưa quảng bá Bluk có thể thanh toán/rút/chuyển.

## File thêm/sửa trong công việc này

| Nhóm | File |
| --- | --- |
| Migration | `backend/src/database/rewards.migration.ts` (mới); đăng ký trong `backend/src/database/migrations.ts` |
| Backend | `backend/src/modules/rewards/rewards.rules.ts`, `rewards.service.ts`, `rewards.controller.ts`, `rewards.module.ts` |
| Đăng ký module | `backend/src/app.module.ts` |
| Backend tests | `backend/src/modules/rewards/rewards.rules.spec.ts`, `rewards.postgres.spec.ts`; script `test:rewards` trong `backend/package.json` |
| Frontend state/API | `frontend/src/types/rewards.ts`, `frontend/src/services/rewards.ts`, `frontend/src/features/rewards/useRewards.ts`; export lại helper `request` sẵn có trong `frontend/src/services/api.ts` |
| UI | `frontend/src/pages/RewardsPage.tsx`, `frontend/src/rewards.css` |
| Route/navigation | `frontend/src/App.tsx`, `frontend/src/components/layout/SiteHeader.tsx` |
| Assets gốc | `frontend/public/rewards-assets/bluk-coin.png`, `gift-closed.png`, `gift-opened.png`, `event-banner.png` |
| Browser QA | `frontend/qa-rewards.cjs` |
| Báo cáo | `BLUK-REWARDS-IMPLEMENTATION.md` |

Các file trên có thể đã chứa thay đổi từ công việc trước; không reset/revert các thay đổi đó.

## Migration `015_bluk_rewards`

Thêm năm bảng:

- `bluk_wallets`: balance nguyên, không âm, giới hạn trong khoảng số nguyên an toàn của JavaScript.
- `bluk_daily_checkins`: unique `(user_id, attendance_date)`, constraint cycle/streak và số thưởng cố định theo ngày.
- `bluk_campaigns`: cấu hình campaign `OPEN_BOX`, ngày bắt đầu/kết thúc, trạng thái, banner và probability buckets.
- `bluk_campaign_claims`: unique `(user_id, campaign_id, claim_date)`, số hộp 1–6, mức thưởng hợp lệ theo bước 1.000.
- `bluk_ledger`: lịch sử có nguồn thưởng unique, số dương/âm, index `(user_id,id DESC)` cho phân trang.

Ledger có trigger kiểm tra owner/amount của nguồn thưởng, rồi cập nhật ví trong cùng transaction. Trigger khác chặn UPDATE/DELETE ledger và thay đổi trực tiếp số dư ví. Điều chỉnh phải thêm bút toán mới; V1 không mở endpoint điều chỉnh.

Các POST khóa hàng ví bằng `FOR UPDATE` trước khi xác định ngày/claim. Claim + ledger + wallet cùng commit hoặc cùng rollback. Retry trả trạng thái đã lưu, không tạo thưởng mới. GET overview dùng read-only repeatable-read transaction để số dư/lịch sử/trạng thái nhất quán.

Seed duy nhất là cấu hình event `LUCKY_BOX_2026`, **10/10/2026–10/03/2027**, tính cả hai ngày theo giờ Việt Nam. Không seed lịch sử thưởng cho user.

## API

Tất cả cần cookie đăng nhập hợp lệ. Không nhận `userId`, số dư hay số tiền thưởng từ client.

| Method | Endpoint | Nội dung |
| --- | --- | --- |
| GET | `/api/rewards` | Số dư, ngày/múi giờ server, streak/cycle, 7 reward definitions, campaign và claim hôm nay, 20 ledger entries mới nhất |
| POST | `/api/rewards/check-in` | Điểm danh idempotent; trả overview mới |
| POST | `/api/rewards/campaigns/:id/claim` | Body `{ "selectedBox": 1 }`, integer 1–6; server random và lưu claim; trả overview mới |
| GET | `/api/rewards/history?before=<ledgerId>` | 20 entries tiếp theo và `nextCursor`; luôn giới hạn owner từ session |

`businessDate`, `serverTime`, `nextRefreshAt` và `timezone` cho frontend đồng bộ theo server. Ledger trả `date` theo `Asia/Ho_Chi_Minh` để group lịch sử; `createdAt` là ISO timestamp.

## Quy tắc triển khai

- Điểm danh: **200 / 200 / 200 / 300 / 300 / 500 / 1.000**, tổng 2.700 Bluk.
- Streak liên tục không reset sau ngày 7. Cycle lặp lại từ ngày 1; bỏ lỡ ngày thì lần claim tiếp theo streak = 1.
- Calendar date theo **Asia/Ho_Chi_Minh**, không dùng timezone browser; vẫn điểm danh được ngoài thời gian event.
- Event: 1 lượt/người/campaign/ngày, không cộng dồn, độc lập với điểm danh.
- Random bằng `node:crypto.randomInt` phía server. Xác suất bucket: **70% / 20% / 8% / 1,5% / 0,4% / 0,1%**.
- Người dùng đã xác nhận **chia đều các mức cách nhau 1.000 trong từng bucket**. Đây là cấu hình `withinBucket: uniform`, không còn giả định chờ quyết định.
- Sáu hộp khóa ngay khi click. Chỉ hộp đã chọn mở; năm hộp còn lại giữ ảnh đóng và độ sáng bình thường. Reload đọc state thật từ server.
- Mất phản hồi không đồng nghĩa chưa nhận. Frontend fetch lại state trước khi cho retry; nếu không xác minh được thì vẫn khóa tương tác và có nút tải lại.
- Đồng bộ tab bằng BroadcastChannel và tải lại khi focus; timer đổi ngày tính từ thời điểm/ranh giới ngày server.
- Lịch sử thật, group ngày Việt Nam, số định dạng `vi-VN`, dấu +/− cùng màu xanh/đỏ, phân trang bằng cursor.
- Không countdown, khóa ngày tương lai, popup nhận thưởng hoặc random ở frontend. Nút/hộp có keyboard semantics và hỗ trợ reduced motion.

## Asset và bố cục

Đã sao chép nguyên bốn PNG riêng do người dùng cung cấp. SHA-256 của từng bản sao khớp file gốc; không redraw, đổi màu, crop screenshot hoặc nén giảm chất lượng.

Desktop: điểm danh full width, mini game/lịch sử khoảng 70/30, sáu hộp 3×2. Tablet nhỏ/mobile: hai khu xếp dọc; mobile hộp 2×3 và hàng ngày cuộn ngang trong card. Ảnh giữ tỷ lệ gốc; banner không overlay chữ.

## Kiểm thử

- `npm run build` tại root: backend + frontend build thành công. Vite có cảnh báo bundle >500 kB; không có lỗi build.
- `npm run test:rewards` tại backend, với `TEST_DATABASE_URL` trỏ PostgreSQL local: **14 tests pass**, không skip. Schema riêng được tạo/xóa cho test.
- Test DB thật: đồng thời 12 lần điểm danh và 12 lần mở hộp; retry; đổi ngày 23:59→00:01; cycle 7→8; bỏ lỡ ngày; event inclusive/expired/inactive; lỗi ledger rollback toàn bộ; unique constraints; immutable ledger; cấm balance âm/thay trực tiếp; phân trang và tổng ledger khớp wallet.
- Test probability: kiểm tra toàn bộ 10.000 ticket và từng bước thưởng trong mỗi bucket, không dựa vào test thống kê ngẫu nhiên dễ flaky.
- `node qa-rewards.cjs` tại frontend: **14 browser checks pass**, Edge headless + API thật ở cổng 3001 với **schema tạm riêng**, frontend từ cổng 5173. Các test không tạo reward giả vào DB đang dùng; API/test schema được dọn sau chạy.
- Browser kiểm tra: header Home giống nhau; asset/7 ngày/6 hộp; claim thật và reload; khóa ngay; auth/DTO; hai tab; lỗi mạng trước commit và sau commit; reconciliation fail; bàn phím; reduced motion; viewport 1440/1024/768/390/360; browser timezone Mỹ; không lỗi JavaScript.

Ảnh chụp ở `frontend/qa-artifacts/rewards/` (gitignored):

- `desktop-before.png`
- `desktop-claimed.png`
- `width-1024.png`, `width-768.png`, `width-390.png`, `width-360.png`
- `results.json`: kết quả browser checks.

## Chạy trên máy hiện tại

- Frontend: `http://localhost:5173/rewards`.
- API: `http://localhost:3000/api`.
- Database local đang dùng: `bluebook_preview`; đã áp dụng migration `015_bluk_rewards` bằng migration runner khi khởi động API.
- File `backend/.env` vẫn trỏ `bluebook` (database đó không tồn tại ở máy hiện tại). Phiên API đang chạy dùng override `DATABASE_URL` sang `bluebook_preview`, giống phiên trước. Khi khởi động lại thủ công cần cùng override hoặc sửa cấu hình local phù hợp.
- Rewards không tự nhận khi mở trang; đăng nhập và bấm Điểm danh hoặc chọn hộp để tạo giao dịch thật.
