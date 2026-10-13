# Visual polish /rewards — 11/10/2026

## Phạm vi

Chỉ chỉnh UI/CSS content Rewards. Không sửa backend, API, migration, database schema, hook nghiệp vụ, mức thưởng, streak hoặc xác suất minigame trong task này.

File UI đã sửa:

- `frontend/src/rewards.css`: nền nhiều lớp radial xanh/mây, section milk-blue, palette navy, card states, đường nối chuỗi ngày, coin glow, CTA inverse, streak cream/orange, gift grid, history auto-height và responsive.
- `frontend/src/pages/RewardsPage.tsx`: wrapper cho glow của coin; reward hộp mở nằm dưới artwork và bỏ tick/pill overlay; đổi phần chip số dư hiện có thành Link `/rewards` mà không đổi hình thức/header layout.
- `frontend/qa-rewards.cjs`: thêm kiểm tra chip clickable, history hai dòng không stretch, kết quả hộp mở không đè ảnh; lưu ảnh/metrics vào thư mục riêng.

## Đối chiếu reference

- Nền `#EEF4FD`, blue bloom phía trên và hai rìa, vùng sáng giữa trang; section có gradient milk-blue và shadow xanh nhẹ.
- Future day gần trắng; trạng thái là span trung tính, không lock, không hover giả CTA.
- Current day gradient royal-blue → cyan với glow riêng quanh coin và nút trắng/icy.
- Completed day mint nhạt và tick xanh; streak cream/orange cạnh heading.
- Đường xanh 2px nằm sau bảy ngày, giúp đọc thành một chuỗi.
- Mini game/history cùng bắt đầu một trục Y, chia 69/31; history kết thúc theo nội dung.
- Banner dùng ảnh gốc, `width:100%; height:auto; object-fit:contain`, không clip mép hoặc chữ, không overlay.
- Hộp đóng desktop tăng ảnh 102px → 122px; ô 142px. Nền có haze dưới chân, hover nhẹ, không số/caption phụ. Hộp mở giữ ảnh gốc, kết quả chữ xanh nằm phía dưới.
- History dùng navy, datetime xanh xám, positive `#09A64A`, negative `#F52222`, divider nhẹ.
- Không thêm breadcrumb, hero, sidebar, countdown, tutorial hoặc decoration.
- Logo/menu/account/cart/header spacing giữ nguyên; kiểm tra browser xác nhận dimensions và nội dung nav khớp Home.

Giữ nguyên bốn file asset gốc; không regenerate, redraw hoặc chỉnh file ảnh. CSS chỉ tạo nền/ánh sáng quanh asset.

## Kích thước cuối

Ở 1440×900: daily cao 233px (trước 267px), game/history bắt đầu Y=337px. Sáu hộp kết thúc Y≈966px, cần cuộn khoảng 66px để nhìn hết; ở 1536×960 chỉ khoảng 6px. Điều này giữ toàn bộ banner gốc, bao gồm khoảng trắng có sẵn trong ảnh.

History với hai giao dịch được kiểm tra thấp hơn 260px và thấp hơn một nửa mini game. Kết quả mở hộp được đo có top nằm sau bottom của artwork, không overlay.

## Ảnh trước / sau

Before được lưu từ ảnh QA của phiên bản ngay trước polish, cùng fixture 10 ngày điểm danh, balance 3.300 Bluk:

- [Before desktop 1440×900](frontend/qa-artifacts/rewards-polish/before/desktop-1440.png)
- [After desktop 1440×900](frontend/qa-artifacts/rewards-polish/after/desktop-1440.png)
- [After desktop toàn trang](frontend/qa-artifacts/rewards-polish/after/desktop-1440-full.png)
- [After hộp mở](frontend/qa-artifacts/rewards-polish/after/desktop-opened.png)
- [After history hai giao dịch](frontend/qa-artifacts/rewards-polish/after/desktop-claimed.png)
- [Before mobile](frontend/qa-artifacts/rewards-polish/before/mobile-390.png)
- [After mobile](frontend/qa-artifacts/rewards-polish/after/width-390.png)

Đã mở ảnh desktop/mobile, trạng thái current/completed/opened và history ngắn để kiểm tra bằng mắt với reference.

## Kiểm chứng

| Kiểm tra | Pass | Fail | Skip |
|---|---:|---:|---:|
| Rewards browser/HTTP | 17 | 0 | 0 |
| Frontend unit regression | 52 | 0 | 0 |
| Backend regression, gồm Rewards và Bluk checkout | 141 | 0 | 0 |

Lệnh đã chạy:

```powershell
# frontend
npm run build
node qa-rewards.cjs
node --test tests/*.spec.cjs

# backend — schema PostgreSQL tạm, tự cleanup
node qa-bluk-tests.cjs
```

Build frontend pass; cảnh báo bundle >500KB hiện có vẫn còn. Browser bao phủ 1440/1536 và 1024/768/390/360px, nhận thưởng thật, reload, hai tab, lỗi mạng, retry sau commit, keyboard và reduced motion.

Evidence: `frontend/qa-artifacts/rewards-polish/after/results.json`, `layout.json`, `frontend/qa-rewards-polish-frontend-results.txt`, `backend/qa-rewards-polish-backend-results.txt`.

Daily reward vẫn 200 / 200 / 200 / 300 / 300 / 500 / 1.000. Minigame vẫn 10/10/2026–10/03/2027, một lượt/người/ngày. History và balance lấy dữ liệu thật qua luồng hiện có.
