# Phase 2B — Home Product Launch integration

## Source và phạm vi

Đã đọc HomePage, CinematicHome, cinematic CSS, campaigns.ts, public placement, ReleaseReminder/API, Book detail route, SiteLayout/Header và palette CSS. State graph thực tế vẫn là 0: BlueBook intro → 1: BlueBook giới thiệu Alice → 2: Alice world. Narrative, asset, motif, timeline durations/easing và Header geometry được giữ nguyên.

## Files

- Backend: `src/modules/campaigns/campaigns.service.ts`, `campaigns.postgres.spec.ts`.
- Frontend: `src/pages/HomePage.tsx`, `src/components/home/CinematicHome.tsx`, `ProductLaunchActions.tsx`, `productLaunch.ts`, `useHomeCampaign.ts`.
- Frontend: `src/types/campaign.ts`, `src/services/campaigns.ts`, `src/features/notifications/ReleaseReminder.tsx`, `src/cinematic-home.css`.
- Tests/QA: `frontend/tests/homeCampaign.spec.cjs`, `frontend/qa-home-campaign.cjs` và report này.

## Public placement và baseline

Home gọi `GET /api/campaigns/placements/HOME_CINEMATIC` qua API request layer hiện có; có loading/active/none/error rõ ràng. Runtime guard chỉ nhận PRODUCT_LAUNCH + HOME_CINEMATIC + ALICE_CINEMATIC + ACTIVE/PUBLISHED và Book payload hợp lệ, active/category active, không cancelled. Không derive effective status từ client clock, lookup title hoặc hardcode Book ID.

Loading giữ intro BlueBook ổn định; không block các section Home. Null/error/malformed/unsupported response trở về baseline: chỉ render scene 0, không mount Alice DOM/assets/story. CTA “Khám phá tủ sách” dùng `#books`; `#featured-stage` hiện có vẫn tồn tại. Baseline dùng native scroll, không tạo Alice timelines/Observer. Intro không phát lại chỉ vì placement resolve/refetch.

Mode Alice giữ flow 0 → 1 → 2. CTA dùng `campaign.book.id`, không thay Alice narrative bằng Book title động. Campaign đổi hoặc mất sẽ cleanup GSAP context, Observer, listeners và delayed calls, reset data-state 0/active false, bỏ header-on-paper. Không tạo body scroll lock mới.

Một điều chỉnh integration ở activation boundary: browser snap/focus restoration sau fetch/reload có thể giữ scroll lệch 16–21px. Vùng opening nay chấp nhận phần nằm dưới footprint Header đo từ DOM hiện có. Không đổi timing, easing, Header size hoặc CSS palette.

## CTA và reminder

| Book/campaign | CTA |
| --- | --- |
| Upcoming, reminderEnabled | Nhắc tôi khi mở bán + Xem chi tiết |
| Đã đăng ký | ✓ Đã bật nhắc nhở + Xem chi tiết; click nút để hủy theo behavior hiện có |
| Upcoming, reminder disabled | Xem chi tiết |
| Server is_purchasable, stock > 0 | Mua ngay + Xem chi tiết |
| Đã tới lịch/on sale, stock = 0 | Xem chi tiết; Tạm hết hàng |
| Không purchasable | Xem chi tiết |

Mua ngay và Xem chi tiết là semantic Link tới `/books/:id`; không tạo order hoặc tự add-to-cart. Nhắc mở bán reuse ReleaseReminder với variant cinematic; Book detail giữ copy/style mặc định. Guest mở LoginModal hiện có. GET/POST/DELETE `/api/books/:id/release-reminder` là source of truth; không optimistic fake subscription. Pending khóa submit bằng ref, chống double click; generation guard bỏ response cũ sau đổi user/Book/unmount.

## Lifecycle và public safety

Server bổ sung guard Book active + category active + release_status không cancelled trong public query. Stock 0 vẫn trả campaign để render detail/out-of-stock. Không thay availability, stock, schema hoặc release job.

Mount/window focus refetch placement; response có endAt hoặc upcoming releaseAt sẽ đặt một timer refetch ở mốc gần nhất. Timer chỉ gọi lại server, không tự chuyển lifecycle. Không polling dày/WebSocket. End Early/Cancel/Archive/natural End làm placement null; sau fetch Home trở về baseline. Snapshot Book/reminder/notification không đổi sau End/Cancel. Sách mở bán do job hiện có, không do campaign.

Reduced motion dùng native sections như trước, cùng gate baseline/Alice: không campaign thì chỉ một hero; active mới có scene 1/2. Shared Header source/geometry/action order không sửa. Normal motion giữ dark glass state 1 và warm paper/burgundy state 2; baseline không còn selector palette Alice.

## QA và giới hạn

- Backend campaign tests: **20/20 pass**, gồm public displayability guard, lifecycle/time states, End Early và release job chuyển availability trên cùng campaign.
- Notification/release PostgreSQL suite: **6/6 pass**.
- Frontend tests: **66/66 pass**, gồm bốn test Home mới về contract, CTA/render, request race và cleanup.
- Home browser QA: **9/9 nhóm pass**; Admin Campaign regression QA: **9/9 nhóm pass**. API thật, không mock business response; chỉ inject lỗi/malformed/delay để kiểm tra fallback/loading.
- Backend và frontend build: pass. Frontend còn cảnh báo chunk lớn hiện có.
- Header desktop 1440px: inner x=24, y=16, width=1392, height=64 giữ nguyên giữa baseline/state 1/state 2. Palette state 1/2 đúng token cũ; sau End baseline không còn cinematic palette variable. Mobile không overflow ngang.

Browser QA tạo Book **Alice's Adventures in Wonderland — Lewis Carroll** với cover Alice tương ứng và author/image relation trong schema PostgreSQL QA riêng. Book ID lấy từ RETURNING và campaign response. Không tạo Book Alice trong DB local chính, không seed production, không dùng Book random để chấp nhận mismatch.

Kiểm tra DB chính sau QA: 6 Books, 0 campaigns, 0 product_release_reminders. Vì chưa có campaign cấu hình trong DB chính, Home local hiện ở baseline; Admin cần chọn Book Alice thật và publish campaign phù hợp để bật Alice. Schema QA được cleanup sau chạy.

ALICE_CINEMATIC vẫn là creative chuyên biệt với copy/assets hardcoded. Compatibility hiện phụ thuộc Admin chọn đúng Book/edition; chưa có registry/allowlist để tự xác minh creative hỗ trợ Book nào. Không có mapping Alice Book ID thật sẵn trong narrative metadata, nên không suy đoán bằng title. Local/production cần Admin cấu hình campaign với Book Alice thực; không có campaign phù hợp thì baseline.

V1 cập nhật scheduled campaign khi mount/focus; không cam kết campaign bắt đầu xuất hiện ngay trên tab không focus. Release job có chu kỳ hiện có; refetch tại releaseAt/focus dùng availability server trả về, không ép job hoặc tự đổi Book lifecycle.

Không cần Phase 2C để hoàn tất V1 này. Có thể làm Phase 2C nếu muốn creative compatibility registry/validation, campaign preview hoặc chiến lược cập nhật tab dài hạn; các phần đó chưa nằm trong Phase 2B.

## Artifacts

- [Không campaign](.tmp/campaign-phase2b/desktop-no-campaign.png)
- [Active state 0](.tmp/campaign-phase2b/desktop-active-state0.png)
- [Alice state 1](.tmp/campaign-phase2b/desktop-active-state1.png)
- [Upcoming Alice state 2](.tmp/campaign-phase2b/desktop-upcoming-alice.png)
- [Đã bật nhắc](.tmp/campaign-phase2b/desktop-already-reminded.png)
- [On-sale Alice](.tmp/campaign-phase2b/desktop-on-sale-alice.png)
- [Sau End Early](.tmp/campaign-phase2b/desktop-after-end-early.png)
- [Mobile baseline](.tmp/campaign-phase2b/mobile-baseline.png)
- [Mobile Alice](.tmp/campaign-phase2b/mobile-active-alice.png)
- [Reduced baseline](.tmp/campaign-phase2b/reduced-baseline.png)
- [Reduced Alice](.tmp/campaign-phase2b/reduced-active-alice.png)
- [Browser QA results](.tmp/campaign-phase2b/results.json)
