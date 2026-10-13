# Phase 2A.1 — Campaign lifecycle polish

## Endpoint và cách lưu

`POST /api/admin/campaigns/:id/end` dùng AdminGuard hiện tại. Chỉ PRODUCT_LAUNCH đang ACTIVE được kết thúc sớm. Thành công trả campaign mới (HTTP 201 theo convention POST hiện có); các trạng thái DRAFT, SCHEDULED, ENDED, CANCELLED, ARCHIVED hoặc gọi lại trả 409; ID không tồn tại trả 404.

Transaction lấy placement advisory lock rồi campaign row lock, sau đó chụp một `clock_timestamp()` của PostgreSQL và dùng cùng giá trị cho `end_at`/`updated_at`. Dùng thời gian thực sau khi lấy lock để tránh `NOW()` là thời điểm transaction bắt đầu trước khi chờ lock. Giữ status persisted PUBLISHED; effectiveStatus ENDED được derive theo time. Không thay schema hoặc enum. Điều kiện `start_at < instant < end_at` giữ constraint `end_at > start_at`; tại đúng thời điểm start bằng instant, action cần thời gian tiến qua start để có khoảng thời gian hợp lệ.

Public HOME_CINEMATIC trả JSON null ngay sau commit. Cancel vẫn dùng endpoint `/cancel`, persisted status CANCELLED. Quy tắc PATCH ACTIVE endAt phải ở tương lai giữ nguyên.

## Admin

ACTIVE có hai action riêng “Kết thúc sớm” và “Hủy chiến dịch”, với icon khác nhau. End có confirmation và hai nút đúng yêu cầu; gọi riêng `/end`, chống submit trùng, cập nhật detail bằng response backend và reload list qua callback hiện có. ENDED có action Lưu trữ.

## Files sửa trong patch

- `backend/src/modules/campaigns/campaigns.controller.ts`
- `backend/src/modules/campaigns/campaigns.service.ts`
- `backend/src/modules/campaigns/campaigns.postgres.spec.ts`
- `frontend/src/admin/api.ts`
- `frontend/src/admin/campaignPresentation.ts`
- `frontend/src/admin/components/CampaignActions.tsx`
- `frontend/src/admin/components/CampaignForm.tsx`
- `frontend/tests/campaignPresentation.spec.cjs`
- `frontend/qa-campaign-admin.cjs`
- Report này.

## Kết quả kiểm tra

- Backend `npm run test:campaigns`: 19/19 pass. Bao gồm ACTIVE → public placement → end → ENDED/null, giữ PUBLISHED, DB end time hợp lệ, reject năm trạng thái không hợp lệ, hai request đồng thời chỉ một thành công, auth admin và HTTP retry 409.
- Frontend `node --test --test-isolation=none tests/*.spec.cjs`: 62/62 pass.
- Backend và frontend `npm run build`: pass. Frontend còn cảnh báo chunk lớn hiện có.
- Browser QA trên Edge với API thật: 9/9 nhóm pass, có desktop/light/dark/tablet/mobile. Tạo draft, publish/scheduled → ACTIVE, End qua UI; refresh detail/list; public null; Archive. Campaign thứ hai publish rồi Cancel cho CANCELLED, chứng minh hai semantics khác nhau. Confirmation “Giữ chiến dịch” không thay ACTIVE; double click End chỉ gửi một request.
- Các test và browser QA tạo schema PostgreSQL ngẫu nhiên riêng, cleanup sau chạy. Không insert fixture vào DB local chính, không tạo Alice Book giả. Browser dùng Book seed có sẵn trong schema QA; tên campaign Alice không phải bằng chứng mapping Book Alice.

Snapshot toàn bộ rows Book, product_release_reminders và notifications trước/sau End giống nhau. Browser QA có reminder và notification thực trong schema test để kiểm tra bảo toàn records. `release_status`/`release_at` của Book không thay đổi. Không sửa Home/cinematic, Rewards/Minigame hoặc business rules thông báo.

## Screenshot

- [ACTIVE trước End](.tmp/campaign-phase2a1/desktop-before-end.png)
- [Confirmation End](.tmp/campaign-phase2a1/desktop-confirm-end.png)
- [ENDED sau End](.tmp/campaign-phase2a1/desktop-after-end.png)
- [Campaign khác CANCELLED](.tmp/campaign-phase2a1/desktop-cancelled.png)
- [Kết quả QA](.tmp/campaign-phase2a1/results.json)

## ALICE_CINEMATIC và yêu cầu Phase 2B

Form hiển thị: “Alice Cinematic là creative chuyên biệt. Chỉ sử dụng khi sản phẩm và nội dung cinematic tương ứng.” Đây là helper UX; chưa có allowlist Book cho creative và backend chưa xác minh nội dung/assets tương ứng với Book. Form không tự chọn Book từ creative; Book vẫn do Admin chọn. Không thêm hardcoded bookId, seed Alice hay lookup theo title.

Evidence source: `frontend/src/components/home/campaigns.ts` khai báo `ALICE_CAMPAIGN` với string ID `alice-wonderland`, title/subtitle và `/assets/alice-cover.png`; `PromoCampaign` không có bookId. Campaign metadata có quan hệ `product_launch_campaigns.book_id` do Admin cấu hình, không có registry ánh xạ Alice asset với một Book thật. Chưa có bằng chứng explicit xác định Alice Book ID; không suy đoán từ title.

Phase 2B phải dùng Book thật do Admin chọn/cấu hình và xác minh creative/content/assets tương ứng trước khi bind. Cần quy định metadata creative hỗ trợ Book nào hoặc validation cấu hình rõ ràng, rồi dùng quan hệ campaign.bookId authoritative cho CTA/reminder và availability. Helper hiện tại không bảo đảm compatibility; không được coi ALICE_CINEMATIC là generic renderer. Home integration và việc bind này chưa thực hiện trong Phase 2A.1.
