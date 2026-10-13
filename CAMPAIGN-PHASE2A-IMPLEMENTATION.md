# Phase 2A — Admin Campaign Management UI V1

Đã triển khai Product Launch Admin UI trên API Phase 1. Không thay schema/migration, Home, cinematic, Rewards, Bluk hoặc Notification UI.

## 1. Files sửa/tạo trong phase này

Frontend sửa:
- `frontend/src/admin/AdminApp.tsx`: hai routes campaign.
- `frontend/src/admin/AdminLayout.tsx`: navigation cạnh Khuyến mãi.
- `frontend/src/admin/api.ts`: typed campaign methods.
- `frontend/src/admin/types.ts`: campaign/query/payload/Book summary types.

Frontend mới:
- `frontend/src/admin/pages/CampaignsPage.tsx`
- `frontend/src/admin/pages/CampaignDetailPage.tsx`
- `frontend/src/admin/components/CampaignForm.tsx`
- `frontend/src/admin/components/CampaignActions.tsx`
- `frontend/src/admin/components/CampaignBookPicker.tsx`
- `frontend/src/admin/components/CampaignBookSummary.tsx`
- `frontend/src/admin/campaignPresentation.ts`
- `frontend/src/admin/campaigns.css`
- `frontend/tests/campaignPresentation.spec.cjs`
- `frontend/qa-campaign-admin.cjs`

Backend sửa tối thiểu:
- `backend/src/modules/campaigns/dto/list-campaigns.dto.ts`: optional effectiveStatus query.
- `backend/src/modules/campaigns/campaigns.service.ts`: read-only Book summary join và effective-status filter trước pagination; normalize undefined DTO fields cho PATCH.
- `backend/src/modules/campaigns/campaigns.postgres.spec.ts`: coverage projection/filter và actual HTTP PATCH.

Các thay đổi khác đã có trong working tree trước phase này không thuộc danh sách trên. Không commit.

## 2. Routes Admin

- `/admin/campaigns`: list, tìm tên/mã, filter sáu effective states/type, pagination, empty/loading/error/retry.
- `/admin/campaigns/:id`: metadata, status, lịch, creative, sản phẩm/release schedule, reminder và audit timestamps.

Sidebar “Quản lý chiến dịch” trong nhóm KHUYẾN MÃI, cạnh Khuyến mãi.

## 3. Components và visual pattern

Reuse PageHeader, buttons, panels, tables, StatusBadge, Modal, Pagination và Admin tokens/light/dark theme.
Table scroll nội bộ ở màn hình nhỏ; form grid stack và modal scroll.
Book picker dùng Admin Books API paginated/search. Summary hiển thị tên/thumbnail nếu có, release status/time, active/stock và link Quản lý sách.
Action row dùng các icon buttons hiện có; mỗi trạng thái chỉ có một transition chính nên không cần dropdown có thể bị table clipping.

## 4. API methods/types

Methods: `listCampaigns`, `getCampaign`, `createCampaign`, `updateCampaign`, `publishCampaign`, `cancelCampaign`, `archiveCampaign`.
Types: Campaign, CampaignType, CampaignPlacement, CampaignManagementStatus, CampaignEffectiveStatus, CampaignBook, ProductLaunchConfig, CampaignListQuery, CreateCampaignPayload, UpdateCampaignPayload.
Giữ cookie/auth/error handling của admin API wrapper hiện có.

Backend read-only extensions:
- List nhận `effectiveStatus` DRAFT/SCHEDULED/ACTIVE/ENDED/CANCELLED/ARCHIVED. Filter thực hiện trong SQL trước LIMIT/OFFSET và count, không lọc riêng trang frontend.
- Admin list/detail trả thêm `book` summary từ join, không fetch N+1 từng row.
- Giữ query `status` quản trị cũ và toàn bộ mutation routes Phase 1.

## 5. Exact flows

Create:
1. Tạo chiến dịch → chọn Ra mắt sản phẩm; Mini game disabled “Sắp hỗ trợ”.
2. Điền name/code/window, chọn Book thật, placement Home Cinematic, creative ALICE_CINEMATIC.
3. Reminder chỉ bật khi Book/category active và server xác nhận upcoming scheduled.
4. Lưu bản nháp → POST create → điều hướng detail DRAFT. Không publish ngầm.
5. Xuất bản / Lên lịch → confirmation → POST publish → dùng effectiveStatus backend trả về.

Edit:
- DRAFT: sửa config Product Launch và code.
- SCHEDULED: sửa name/window/Book/creative/reminder; code khóa.
- ACTIVE: chỉ name/endAt ở phase này; Book/start/creative/reminder khóa.
- ENDED/CANCELLED/ARCHIVED: không mở form edit.
- Payload partial edit không gửi field bị khóa hoặc overwrite displayConfig. Dates không đổi được giữ nguyên precision từ DB.

Cancel:
- Confirmation “Hủy chiến dịch?” / “Giữ chiến dịch”.
- Nói rõ ngừng marketing, giữ Book lifecycle và reminders.
- POST cancel, cập nhật UI từ server; public placement không trả campaign nữa.

Archive:
- ENDED/CANCELLED được archive sau confirmation; record giữ lại và read-only.
- Không Delete, không reactivate, không thay Book.

Không expose JSON editor: chưa có display fields được creative renderer sử dụng. Existing displayConfig chỉ được đọc ở detail, giữ nguyên khi save.

### Source issue được phát hiện/sửa

ValidationPipe/class-transformer tạo own optional properties có giá trị undefined trong UpdateCampaignDto.
Phase 1 service dùng Object.keys/spread trực tiếp, làm partial HTTP PATCH SCHEDULED/ACTIVE bị xem là sửa fields bị cấm hoặc overwrite values.
Service hiện loại undefined properties trước khi kiểm tra edit rules. Không thay allowed fields/lifecycle business rules.
Actual HTTP test chứng minh ACTIVE name-only PATCH thành công, bookId PATCH vẫn 409.

### Kết thúc sớm

Phase 1 không hỗ trợ endAt <= now cho ACTIVE. Không tạo action “Kết thúc ngay” giả hoặc thay rule.
Admin có thể rút ngắn endAt đến một thời điểm tương lai hợp lệ trong form; trạng thái tự thành ENDED khi DB đến giờ.
Hủy là action có sẵn để dừng marketing ngay.

## 6. Timezone

Datetime inputs biểu diễn giờ Việt Nam với hint UTC+7. Parse bằng explicit `+07:00`, gửi ISO UTC có Z.
Format detail/list/release schedule bằng Asia/Ho_Chi_Minh, dd/MM/yyyy HH:mm.
Không dùng timezone browser để quyết định Book purchasable hoặc campaign lifecycle.
QA chạy browser America/Los_Angeles: input 08:00 Việt Nam được gửi đúng 01:00Z.

## 7. Overlap error

Backend 409 overlap hiển thị:
“Khoảng thời gian này đã có một chiến dịch sử dụng Home Cinematic. Hãy thay đổi thời gian hoặc kết thúc chiến dịch hiện tại.”
Giữ modal/form mở để sửa hoặc quay lại. Duplicate code và validation khác giữ message backend.
Backend chưa trả conflicting campaign identity nên UI không bịa campaign liên quan.
Submission refs + disabled/busy controls ngăn double-submit publish/cancel/save.

## 8. Build/test results

- Campaign unit/PostgreSQL/HTTP: 17/17 pass.
- Frontend suite: 62/62 pass.
- Critical notification/checkout/address/voucher regression: 30/30 pass.
- Backend build: pass.
- Frontend production build: pass; warning bundle lớn hơn 500KB vẫn còn.
- Browser real-API QA: 9/9 nhóm kiểm tra pass; không page errors.

Commands:
```text
backend: npm run test:campaigns
backend: npm run build
frontend: node --test --test-isolation=none tests/*.spec.cjs
frontend: npm run build
frontend: node qa-campaign-admin.cjs
```
Browser QA tạo schema disposable, chạy API port3004, rồi dọn riêng schema đó. Không tạo campaign test trong DB application.
DB local sau QA: campaigns0, books6, claims2, ledger4, notifications1; không còn schema browser QA.

## 9. Manual/browser QA và screenshots

Scenario “Alice Launch Test” chọn Book có thật trong QA DB:
- Future window publish → SCHEDULED.
- Scheduled edit start về quá khứ, end tương lai → ACTIVE.
- ACTIVE sửa name-only và endAt tương lai; không đổi Book/start/creative.
- Second overlapping launch publish → conflict message rõ ràng, vẫn DRAFT.
- Rút ngắn end đến phút tiếp theo hợp lệ, chờ → ENDED tự nhiên; archive → ARCHIVED read-only.
- Sau khi window đầu kết thúc, publish second launch → ACTIVE; cancel → CANCELLED và public placement null.
- Book release statuses giữ nguyên; không gửi mutation release-schedule/reminder.
- Empty/list filters/errors/retry/loading, row actions, disabled Mini game, desktop/dark/768px tablet/390px mobile đều được kiểm tra.

Artifacts:
- [Desktop list](.tmp/campaign-phase2a/desktop-list.png)
- [Desktop create](.tmp/campaign-phase2a/desktop-create.png)
- [Active detail](.tmp/campaign-phase2a/desktop-detail-active.png)
- [Active edit](.tmp/campaign-phase2a/desktop-edit-active.png)
- [Overlap confirmation](.tmp/campaign-phase2a/desktop-overlap.png)
- [Dark mode](.tmp/campaign-phase2a/desktop-dark.png)
- [Tablet list](.tmp/campaign-phase2a/tablet-list.png)
- [Mobile list](.tmp/campaign-phase2a/mobile-list.png)
- [Mobile form](.tmp/campaign-phase2a/mobile-edit-active.png)
- [Mobile detail](.tmp/campaign-phase2a/mobile-detail.png)
- [QA results](.tmp/campaign-phase2a/results.json)

## 10. Chưa làm

Không Home/cinematic integration, Alice CTA/GSAP/CSS/header state changes, MINIGAME adapter, Rewards/Bluk/claim/ledger/check-in changes.
Không schema/migration mới, release editor thứ hai, reminder/notification rewrite, arbitrary display JSON editor hoặc destructive campaign actions.
Creative hiện là ALICE_CINEMATIC value trong payload; renderer binding chưa được triển khai.

## 11. Phase 2B integration points

- Public endpoint đã có: `GET /api/campaigns/placements/HOME_CINEMATIC`, active campaign + Book truth hoặc JSON null.
- `frontend/src/pages/HomePage.tsx`: nơi thêm fetch/selection/fallback sau này.
- `frontend/src/components/home/CinematicHome.tsx`: nhận data/config theo kế hoạch integration; chưa sửa trong 2A.
- `frontend/src/components/home/campaigns.ts`: Alice constants/content hiện tại cần mapping với typed creative trong 2B.
- Alice CTA: chọn view/buy/reminder theo Book release/availability và reminderEnabled, không suy ra purchasable từ campaign time.
- Giữ release reminder API/job hiện tại. MINIGAME mapping vẫn để phase sau cùng.
