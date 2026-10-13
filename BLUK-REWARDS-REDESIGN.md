# Bluk Rewards — compact redesign

Route: `http://localhost:5173/rewards`

## Giao diện

- Bỏ breadcrumb, slogan, badge, subtitle và các đoạn hướng dẫn/footnote.
- Sau header là card điểm danh; nút Điểm danh nằm trong ô ngày hiện tại có nền xanh. Ngày đã nhận có tick; reward giữ nguyên 200/200/200/300/300/500/1.000.
- Header Home giữ logo, navigation, tài khoản và giỏ hàng; trên route Rewards, số dư Bluk thay vị trí lời chào. Chỉ có một số dư và dùng cùng state server với page.
- Ba khu chính: điểm danh full width; mini game và lịch sử 69/31, gap 16px.
- Mini game chỉ còn tiêu đề/pill, banner và grid 3×2. Hộp không có số thứ tự hoặc caption dư; hộp đã mở hiện số thưởng nhỏ.
- Lịch sử mặc định tám giao dịch mới nhất, mỗi dòng có icon, nội dung, ngày giờ và số tiền. Xem tất cả/Thu gọn hoạt động trong cột; vẫn có phân trang dữ liệu thật. Nhóm ngày giữ cho screen reader, ngày hiển thị trực tiếp ở mỗi dòng.
- PNG chính thức giữ nguyên. Khung banner chỉ thu phần lề trắng trên/dưới có sẵn; ảnh không méo, không cắt mất hộp quà/chữ/ngày sự kiện.
- Mobile xếp dọc; bảy ngày cuộn ngang, hộp 2×3. Header vẫn có số dư gọn.

## Đo tại desktop

Ở cả 1440×900 và 1536×960:

- Card điểm danh bắt đầu tại y=88px, cao 267px.
- Hai card dưới bắt đầu tại y=371px.
- Sáu hộp kết thúc tại y≈875px; toàn bộ card kết thúc tại y≈896px.
- Vì vậy toàn bộ bảy ngày, banner và sáu hộp cùng hiện trong viewport desktop 900px.

## File

- `frontend/src/pages/RewardsPage.tsx`
- `frontend/src/rewards.css`
- `frontend/src/components/layout/SiteHeader.tsx`
- `frontend/qa-rewards.cjs`: cập nhật theo UI mới, đo layout và kiểm tra history thu gọn.

Migration, reward amounts, xác suất, timezone, chống claim trùng và hook/API nhận thưởng không đổi trong redesign.

Khi kiểm tra ảnh lịch sử phát hiện API cũ dùng `SELECT id::text ... ORDER BY id`, khiến PostgreSQL sort theo alias chuỗi (ví dụ `9` trước `14`). Đã sửa riêng `ORDER BY ledger.id DESC` trong `backend/src/modules/rewards/rewards.service.ts` để dùng cột bigint, giữ kiểu JSON id là string. Thêm regression case qua mốc ID 1000 trong `rewards.postgres.spec.ts` để bảo vệ thứ tự và cursor pagination.

## Kiểm tra và ảnh

- Frontend TypeScript + production build và backend build thành công.
- 14 backend tests pass, gồm regression thứ tự ID số và cursor pagination.
- 15 browser checks pass; cả tám dòng lịch sử thu gọn đều nằm trong khung nhìn, giao dịch mới nhất đứng đầu.
- Browser QA qua API thật, database schema tạm riêng; dọn schema sau chạy.
- Kiểm tra claim/reload, hai tab, lỗi mạng/reconcile, số dư header, history expand/collapse, bàn phím/reduced motion và responsive 360/390/768/1024/1440/1536px.
- Ảnh và số đo: `frontend/qa-artifacts/rewards-redesign/`.
- Ảnh chính: `desktop-1440.png`, `desktop-1536.png`, `desktop-opened.png`, `width-390.png`.
- Số liệu kiểm tra: `layout.json`, `results.json`.
