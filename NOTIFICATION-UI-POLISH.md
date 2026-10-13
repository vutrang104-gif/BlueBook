# Notification UI micro-polish

Chỉ thay đổi presentation trong `Notifications.tsx` và `notifications.css`. API, DB, types/categories, read/unread handlers, targets, pagination backend, Bell/badge, shared header, Bluk và Rewards giữ nguyên.

- Popover desktop giữ 400px, đúng khoảng 400–440px yêu cầu. Header gọn 62px, title / mark-all / close cùng hàng. Mobile dùng title / close và dòng unread / mark-all bên dưới.
- Close 34px, tròn, viền icy-blue; unread nền `#f2f8ff`, title semibold, message contrast rõ hơn, dot 8px, icon halo nhẹ. Footer navigation giảm padding và có hover nhẹ.
- Nội dung `/notifications` giới hạn riêng 1080px với selector đủ specificity để thắng global container. Heading giữ nguyên; filters và mark-all cùng hàng desktop, wrap trên mobile. List không còn hàng toolbar trắng riêng.
- Tổng không quá một page chỉ hiện số thông báo; nhiều page vẫn dùng links và query cũ. Empty/loading/error giữ nguyên. Min-height riêng bảo đảm khoảng cách footer khi ít dữ liệu.

## QA

`npm run build --prefix frontend`: pass (cảnh báo bundle >500KB hiện hữu).

`node .tmp/qa-notifications.cjs`: 16 kịch bản regression pass, gồm read failure/success, mark-all, target, same-target close, guest/admin, badge, subscribe, empty/loading/error và mobile.

`node .tmp/qa-notification-polish.cjs`: pass. Xác minh width, compact header, filters/action cùng hàng, single-page controls ẩn, multi-page navigation hoạt động, close tap target, không overflow tại 360/390/768/1024px, không tự ghi read state khi mở popup. Fixtures chỉ nằm trong script QA, không có dữ liệu giả trong production.

## Bảy ảnh yêu cầu

1. [Popup một unread](.tmp/notification-polish/A-popup-one-unread.png)
2. [Popup nhiều notifications](.tmp/notification-polish/B-popup-many.png)
3. [Trang một item](.tmp/notification-polish/C-page-one-item.png)
4. [Trang nhiều items](.tmp/notification-polish/D-page-many-items.png)
5. [Empty state](.tmp/notification-polish/E-empty-state.png)
6. [Mobile popup](.tmp/notification-polish/F-mobile-popup.png)
7. [Mobile page](.tmp/notification-polish/G-mobile-page.png)

[Kết quả kiểm tra layout](.tmp/notification-polish/results.json).
