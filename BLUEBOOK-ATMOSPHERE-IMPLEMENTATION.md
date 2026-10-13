# BlueBook atmosphere

Chuẩn hóa màu và background theo ba tầng: shell icy-blue chung → tint nhẹ theo khu vực → surface/card trắng xanh. Shared Header, Home hero, grid, kích thước, font, radius, artwork và business logic giữ nguyên.

## A. Tokens và style

Tokens đặt tại `frontend/src/site-shell.css`; phối màu từng khu vực tập trung tại `frontend/src/atmosphere.css`. `SiteLayout` chỉ bổ sung metadata `data-area="catalog"` / `"book-detail"` để chọn tint, không thay route hay cấu trúc.

| Lớp | Tokens / giá trị |
| --- | --- |
| Shell | `--page-base: #F5F9FF`, `--page-ice: #EEF5FF`, `--page-blue: #E8F2FF`, `--page-edge: #DDEBFF` |
| Haze | `rgba(120,170,255,.18)`, `rgba(170,210,255,.16)`, `rgba(255,255,255,.72)`; Account giảm cường độ haze |
| Text | `--bluebook-ink: #0E3268`, `--bluebook-secondary: #163A76`, `--bluebook-accent-ink: #1C3F7D`, `--bluebook-muted: #7084A6` |
| Surface | `--surface: #FFFFFF`, `--surface-ice: #FAFCFF`, `--surface-soft: #F8FBFF` |
| Border | `--surface-border: #D7E5F7`, `--surface-border-soft: #DCE8F8` |
| Shadow | `--surface-shadow: 0 10px 28px rgba(70,120,180,.08)` |

Giữ token màu hiện tại của Header để không làm đổi anchor thương hiệu. Các trang Core có vùng đầu 160px white-blue và radial haze, sau đó chuyển mềm sang tint riêng. Recommendations dùng cùng nguyên tắc ngay trong section hiện có trên Home.

## B–C. Nhóm màu và tint riêng

| Khu vực | Nhóm | Background / tinh chỉnh |
| --- | --- | --- |
| Home | Core / Commerce | Giữ hero airy sky-blue và artwork; dùng hệ surface chung cho card sách |
| Books Listing | Core / Commerce | `#F5F9FF → #EDF5FD → #EAF3FC`; filter/search pale blue, heading navy, card trắng |
| Book Detail | Core / Commerce | `#F5F9FF → #EEF4FB → #E9F1FA`; bỏ nền xám đục của main để shell hiện liên tục; product/detail/review card trắng; giá đỏ và stock xanh giữ nguyên |
| Account | Core / Commerce | `#F5F9FF → #F5F9FF → #F0F6FF`; shell trắng, sidebar icy-white, active item navy hiện tại |
| Rewards | Loyalty | Giữ background brighter icy-blue và gradient surface hiện tại; chuẩn hóa border/shadow; giữ cyan, mint success và orange streak |
| Recommendations | Personalized | `#F2F7FD` trong 160px đầu → `#EEF4EF → #EAF1E7`; radial sage `rgba(187,207,180,.22)` tại 80%/35%; heading/giá navy, secondary blue-gray; brown giảm saturation `#8E7B68` chỉ cho nhãn nhỏ |

## D. Screenshot trước / sau

Tất cả ảnh desktop cùng viewport **1440 × 900** và cùng trạng thái khách hàng QA; ngoài ra có bộ ảnh ở 1280, 1024, 768, 390 và 360px.

- [So sánh trước/sau từng khu vực, đặt cạnh nhau](frontend/qa-artifacts/atmosphere/comparison.html)
- [Ảnh tổng hợp trước/sau](frontend/qa-artifacts/atmosphere/comparison.png)
- [Sáu khu vực trước chỉnh](frontend/qa-artifacts/atmosphere/before-comparison.png)
- [Sáu khu vực sau chỉnh](frontend/qa-artifacts/atmosphere/after-comparison.png)

| View | Trước | Sau |
| --- | --- | --- |
| Home | [Ảnh](frontend/qa-artifacts/atmosphere/before-home-1440.png) | [Ảnh](frontend/qa-artifacts/atmosphere/after-home-1440.png) |
| Books | [Ảnh](frontend/qa-artifacts/atmosphere/before-books-1440.png) | [Ảnh](frontend/qa-artifacts/atmosphere/after-books-1440.png) |
| Detail | [Ảnh](frontend/qa-artifacts/atmosphere/before-detail-1440.png) | [Ảnh](frontend/qa-artifacts/atmosphere/after-detail-1440.png) |
| Recommendations | [Ảnh](frontend/qa-artifacts/atmosphere/before-recommendations-1440.png) | [Ảnh](frontend/qa-artifacts/atmosphere/after-recommendations-1440.png) |
| Rewards | [Ảnh](frontend/qa-artifacts/atmosphere/before-rewards-1440.png) | [Ảnh](frontend/qa-artifacts/atmosphere/after-rewards-1440.png) |
| Account | [Ảnh](frontend/qa-artifacts/atmosphere/before-account-1440.png) | [Ảnh](frontend/qa-artifacts/atmosphere/after-account-1440.png) |

Database seed QA chưa có ảnh bìa upload, nên Books/Detail/Recommendations hiển thị placeholder thật của ứng dụng. Source ảnh, màu bìa inline và reward assets được đối chiếu trước/sau. Các test dùng PostgreSQL schema tạm và API riêng, không ghi dữ liệu reward vào database đang dùng.

## E–F. Kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| `npm run build` | PASS, TypeScript + Vite production build |
| `node --test tests/*.spec.cjs` | 52/52 PASS: book detail/reviews, cart, checkout quote, voucher và operational UX |
| `node qa-atmosphere.cjs` | 9/9 nhóm checks PASS, gồm 36 view ở 1440×900, 1280×800, 1024×768, 768×1024, 390×844 và 360×740 |
| `node qa-home-bright.cjs` | 10/10 PASS: hero responsive, CTA/menu, chuyển scene, reduced motion và shared Bluk/header |
| `node qa-rewards.cjs` | 16/16 PASS: reward claims, balance, reload, lỗi mạng/reconciliation, hai tab, responsive, lịch sử, event hết hạn và admin |

Browser QA đối chiếu before/after: geometry và appearance của header, kích thước/grid/spacing/radius/font của content, nguồn artwork và màu giá/stock. Không có overflow, overlap, JavaScript errors hoặc API request failures trong bộ atmosphere.

Kiểm tra luồng thật: search lọc ra đúng sách; tăng quantity lên 2 rồi thêm giỏ cập nhật badge 2; Bluk dẫn tới Rewards; điểm danh trả balance 200 từ API và cập nhật header; recommendation card dẫn tới detail.

Trong quá trình QA, selector thêm giỏ được thu hẹp vào action của product để tránh trùng các nút sách liên quan. Bài Rewards hai tab được bổ sung barrier giữ cả hai request trước khi trả response, tránh tab đầu khóa nút tab sau trước thao tác click của Playwright. Đây là thay đổi trong bài QA, không đổi logic ứng dụng. Các bộ checks được chạy lại và pass đầy đủ.

Vite vẫn báo advisory bundle >500kB; build thành công. Thay đổi lần này chỉ dùng CSS màu/background cùng metadata trình bày, không thêm dependency.

- [Chi tiết kết quả atmosphere](frontend/qa-artifacts/atmosphere/results.json)
- [Snapshot trước](frontend/qa-artifacts/atmosphere/before.json)
- [Snapshot sau](frontend/qa-artifacts/atmosphere/after.json)

Đã xem trực tiếp ảnh desktop của sáu khu vực và ảnh mobile Detail/Recommendations: vùng quanh header liên tục, Detail giảm gray cast, Recommendations còn sage nhẹ, Books icy-blue, Rewards giữ playful blue và Account sáng/trắng.
