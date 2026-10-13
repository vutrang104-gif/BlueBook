# Campaign Management — Phase 1

## 1. Files đã tạo/sửa

Backend:
- `backend/package.json`: thêm `test:campaigns`.
- `backend/src/app.module.ts`: đăng ký `CampaignsModule`.
- `backend/src/database/migrations.ts`: append migration sau 017.
- `backend/src/database/campaigns.migration.ts`: migration ADD-only mới.
- `backend/src/modules/books/book-availability.ts`: shared SQL projection.
- `backend/src/modules/books/books.service.ts`: reuse projection cho catalog/detail/quotes/related.
- `backend/src/modules/recommendations/recommendations.service.ts`: bổ sung availability, giữ ranking/filter hiện tại.
- `backend/src/modules/campaigns/`: module, admin/public controllers, service, types, create/update/list DTOs, unit và PostgreSQL tests.

Frontend:
- `frontend/src/features/store/bookAvailability.ts`: helper eligibility dùng trạng thái server, không tính release bằng clock browser.
- `frontend/src/features/store/cartState.ts`: reconciliation dùng cùng availability helper.
- `frontend/src/types/book.ts`: bổ sung `category_is_active`.
- `frontend/src/components/books/BookCard.tsx`, `frontend/src/components/BookDetail.tsx`, `frontend/src/features/store/StoreContext.tsx`: reuse helper.
- `frontend/tests/cartState.spec.cjs`, `frontend/tests/bookDetail.spec.cjs`: regression mới.

## 2. Migration

`018_campaign_management_v1`, sau `017_notifications_v1` trong migration list thực tế.

Migration chỉ CREATE bảng/index mới. Không DROP/RENAME/backfill Book, legacy minigame, claim hoặc ledger.
Đã xác nhận migration được áp dụng vào DB local. Không tạo campaign hoặc seed Book trên DB application.
Schema QA riêng được tạo cho integration tests và chỉ schema disposable đó được dọn sau test.

## 3. Schema mới

`campaigns`:
- SERIAL `id`; unique uppercase `code`; `name`.
- `type`: PRODUCT_LAUNCH / MINIGAME.
- `placement`: HOME_CINEMATIC / REWARDS_MINIGAME, có CHECK tương thích type.
- `status`: DRAFT / PUBLISHED / CANCELLED / ARCHIVED.
- `start_at`, `end_at`: TIMESTAMPTZ; CHECK end > start.
- `display_config`: JSONB object, default `{}`.
- `created_by`: FK users, lấy từ admin session; `created_at`, `updated_at`.
- Partial index cho published placement/window.

`product_launch_campaigns`:
- `campaign_id`: PK/FK 1:1 đến campaigns.
- `book_id`: FK books; index book.
- `creative_key`, `reminder_enabled`.
- Không lưu release_at lần nữa; không có minigame mapping trong phase này.

## 4. API mới

| Method | Route | Access |
|---|---|---|
| GET | /api/admin/campaigns | Admin |
| GET | /api/admin/campaigns/:id | Admin |
| POST | /api/admin/campaigns | Admin |
| PATCH | /api/admin/campaigns/:id | Admin |
| POST | /api/admin/campaigns/:id/publish | Admin |
| POST | /api/admin/campaigns/:id/cancel | Admin |
| POST | /api/admin/campaigns/:id/archive | Admin |
| GET | /api/campaigns/placements/:placement | Public read-only |

AdminGuard kế thừa AuthGuard, kiểm tra session và role theo convention hiện có.
List hỗ trợ q/status/type/placement/page/limit. Mutation Phase 1 chỉ hỗ trợ PRODUCT_LAUNCH/HOME_CINEMATIC.
REWARDS_MINIGAME public query trả JSON null; không truy cập legacy Rewards.

Create payload:
```json
{
  "code": "LAUNCH_CODE",
  "name": "Product launch",
  "type": "PRODUCT_LAUNCH",
  "placement": "HOME_CINEMATIC",
  "startAt": "2026-11-01T00:00:00+07:00",
  "endAt": "2026-12-01T00:00:00+07:00",
  "bookId": 1,
  "creativeKey": "ALICE_CINEMATIC",
  "reminderEnabled": false,
  "displayConfig": {}
}
```
Book ID phải tồn tại. Reminder enabled yêu cầu Book/category active, scheduled và release_at trong tương lai.
Ngày phải ISO với Z/offset rõ. Config giới hạn object 16KB. Create luôn DRAFT, parent/relation insert atomic.
Public API trả active campaign kèm Book/release/availability thật hoặc JSON null; không lộ createdBy.

## 5. Availability gaps đã sửa

Shared backend projection trả release_status/release_at/is_upcoming/is_purchasable/category_is_active.
is_purchasable kết hợp Book active, category active, stock > 0 và release guard.
Related và recommendations reuse projection; upcoming vẫn được khám phá, ranking giữ nguyên.
Cart reconciliation đánh dấu inactive/category inactive/cancelled/future/out-of-stock/insufficient-stock.
Scheduled payload thiếu server eligibility được chặn; frontend không suy đoán theo thời gian browser.
Quick-add, detail, store entry và cart dùng cùng helper. OrdersService checkout guard không sửa.

## 6. Effective status và edit rules

Effective status dùng thời gian DB, không dùng cron/stored ACTIVE:
- DRAFT/CANCELLED/ARCHIVED giữ trạng thái quản trị.
- PUBLISHED trước start: SCHEDULED.
- start <= now < end: ACTIVE.
- now >= end: ENDED.

DRAFT sửa toàn bộ payload Phase 1. SCHEDULED sửa name/window/Book/creative/reminder/config.
ACTIVE chỉ name/endAt/displayConfig; endAt phải còn ở tương lai, không đổi Book/creative/start.
ENDED chỉ name. CANCELLED/ARCHIVED không edit hoặc republish; cancelled có thể archive.
Archive không cho ACTIVE. Cancel/archive không cập nhật Book/reminder/notification.

## 7. Overlap/concurrency

Mutation lifecycle và update lấy transaction advisory lock theo HOME_CINEMATIC trước row lock.
Publish và sửa campaign PUBLISHED kiểm tra mọi published window cùng placement với interval [start,end).
Windows chạm đúng boundary được phép. Overlap trả 409.
READ COMMITTED statement sau lock nhìn được publisher trước đã commit; tránh hai admin cùng publish hoặc edit/publish vượt check.
Create parent/relation và mọi mutation dùng BEGIN/COMMIT/ROLLBACK.

## 8. Tests mới

`campaigns.rules.spec.ts`: sáu effective states, boundary start/end, offset/date/DTO validation.
`campaigns.postgres.spec.ts`: migrate legacy schema rồi apply 018; giữ claim reload/ledger; related/recommendations/quotes;
checkout quote/create thật; sale order/DB price; invalid Book/range/placement/reminder; create atomic/duplicate code;
scheduled/active public payload; edit rules; simultaneous publishers; concurrent edit/publish; touching intervals;
ended/cancelled separation; reminder persistence; auth/DTO/audit identity; JSON null và pagination.
Frontend tests: actual BookCard disable upcoming quick-add, cart refresh rescheduled/category/cancel/stock cases.

## 9. Validation results

- `npm run test:campaigns` (backend): 16/16 pass.
- Notification + checkout/address/voucher regressions: 30/30 pass.
- `node --test --test-isolation=none tests/*.spec.cjs` (frontend): 55/55 pass.
- Backend `npm run build`: pass.
- Frontend `npm run build`: pass; Vite báo bundle >500KB, không chặn build.
- Live local API smoke: public placement endpoint và admin unauthenticated guard được kiểm tra.
- DB local giữ books=6, legacy bluk_campaigns=1, claims=2, ledger=4, wallets=2, notifications=1, reminders=0.

Node test subprocess và esbuild gặp EPERM trong sandbox. Backend test script chạy một process qua ts-node;
frontend test dùng isolation=none, frontend build được chạy với quyền cho phép subprocess. Final checks pass.

## 10. Chưa làm trong Phase 1

Không MINIGAME adapter/backfill/selection/config/claim changes; không sửa rewards.rules/check-in/ledger.
Không Admin Campaign page, Alice integration/GSAP refactor, Header/Footer, Rewards UI hoặc Notification UI.
Không duplicate reminder/release fields; không tạo Alice Book giả; không commit.

## 11. Risks còn lại

- Overlap được enforce qua API transaction/advisory lock; SQL trực tiếp ngoài service phải tuân thủ lock hoặc bổ sung DB exclusion ở phase phù hợp.
- displayConfig hiện là object marketing 16KB, chưa có schema theo từng creative. Renderer Phase 2 cần typed validation/escaping và asset policy.
- Reminder dedup vẫn theo user/Book như hệ thống hiện tại; multiple release cycles chưa được mở rộng.
- Admin đổi Book schedule sau publish không đổi marketing window; public response luôn phản ánh availability Book hiện tại.
- MINIGAME type đã có CHECK trong schema nhưng chưa có runtime management; không tự động migrate legacy IDs.
- Đã kiểm tra DB local và schema QA; chưa triển khai production.

## 12. Phase 2

Bắt đầu từ Admin Product Launch CRUD dùng API hiện có, typed creative config, Book thật và public placement integration vào Home với fallback.
Reuse detail/reminder đã có; CTA dựa trên Book availability. Đưa MINIGAME adapter vào phase sau cùng, giữ legacy campaign IDs/claim FK/ledger.
