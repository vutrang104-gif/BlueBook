Tinh chỉnh Home + Rewards theo yêu cầu mới, trên global shell đã chuẩn hóa.

Các file đã sửa:

- `frontend/src/components/layout/SiteHeader.tsx`: đổi action thành Profile → Cart → Bluk; giữ cart badge, một link `/rewards`, số dư API thật. Guest: Login → Bluk; admin: Profile → Bluk khi không có Cart.
- `frontend/src/site-shell.css`: header-height 58 → 64px desktop, 52 → 56px mobile. Top offset, container/gutter và background system giữ nguyên; spacing content tự tính theo chiều cao mới.
- `frontend/src/site-header.css`: brand text desktop 18 → 19px, logo slot 34 → 36px, Profile 36 → 38px, Cart 37 → 39px. Mobile giữ logo/control gọn. Nav 11 → 13px, greeting 12 → 13px, font-weight 500; giữ capsule radius 30px, light border, soft blue shadow.
- `frontend/src/rewards.css`: section titles dùng weight 750, navy `#09284A`; giữ font-size, line-height và spacing responsive. Không thay card, banner, gift box hay history structure.
- `frontend/src/main.tsx`: bổ sung Inter 800 Latin/Vietnamese để heading weight mới có font face thực.
- `frontend/src/home-bright.css`: book desktop max-width 315 → 340px (khoảng +8%); laptop/tablet 205–260 → 220–280px; mobile 155–220 → 162–230px. Giữ aspect ratio, artwork, headline, copy, CTA, background, transform và bố cục hiện có.
- `qa-global-layout.cjs`, `qa-home-bright.cjs`, `qa-rewards.cjs`: cập nhật assertion theo thứ tự action mới; global QA dùng baseline trước tinh chỉnh trong `qa-artifacts/ui-scale/before.json`.

Ảnh ở 1440×900:

- [Home](frontend/qa-artifacts/ui-scale/after-home-1440.png)
- [Rewards](frontend/qa-artifacts/ui-scale/after-rewards-1440.png)
- [Account](frontend/qa-artifacts/ui-scale/after-account-1440.png)
- [Đối chiếu ba trang](frontend/qa-artifacts/ui-scale/comparison.png)

Kiểm tra đã hoàn tất:

- Frontend build: PASS; vẫn có Vite advisory chunk >500kB.
- Frontend unit/regression: 52/52 PASS.
- Global browser QA: 13/13 nhóm PASS, 7 viewport (1920, 1440, 1280, 1024, 768, 390, 360px), trên Home/Rewards/Account. Header geometry đồng nhất, Bluk ở cuối, không overlap/overflow; sách tăng dưới 10%, giữ headline/CTA/artwork; heading Rewards giữ kích thước và card styles/assets giữ nguyên so với baseline.
- Home browser regression: 10/10 PASS, gồm CTA/menu/cinematic transitions/reduced motion và responsive.
- Rewards browser regression: 16/16 PASS, gồm claim locks, balance thật, reload, history, network failures/reconciliation, hai tab, event states, admin và responsive.
- Guest browser QA: 4/4 viewport PASS (1440, 768, 390, 360px); một Bluk cuối cùng, không chồng logo.
- SPA Home → Rewards → Account → Home giữ cùng DOM header. Profile dropdown Escape, Bluk navigation, check-in/mở hộp và số dư API thật đều PASS.
- Browser tests dùng schema PostgreSQL tạm; đã dọn cả schema của lần chạy bị ngắt kết nối. Không đổi business logic.

Kết quả: [global UI checks](frontend/qa-artifacts/ui-scale/results.json), [Home regression](frontend/qa-artifacts/home-bright/results.json), [Rewards regression](frontend/qa-artifacts/rewards-completed-header/results.json).
