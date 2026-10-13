Đã chuẩn hóa global layout cho Home, Rewards, Account và các customer routes dùng SiteLayout.

- Shared layout: `frontend/src/components/layout/SiteLayout.tsx` tạo một `site-shell`, một vùng content và footer có container bên trong. `SiteHeader.tsx` luôn render cùng một header, không chọn class/style khác theo route. `frontend/src/site-header.css` là nguồn style header duy nhất.
- Đã chuyển các rule header ra khỏi `styles.css`, `cinematic-home.css`, `customer-experience.css`, `cart-page.css`, `book-detail-figma.css`, `home-bright.css`, `qa-fixes.css` và `rewards.css`. Bỏ các observer trong HomePage chỉ dùng để đổi style hoặc ẩn header theo section. Nội dung và chuyển cảnh cinematic được giữ.
- Global container: `frontend/src/site-shell.css` dùng `min(1400px, calc(100% - 2 * gutter))`, margin auto; gutter mỗi bên 24px desktop/tablet và 12px mobile. Header, Home hero edges, Rewards, Account và footer inner cùng grid. AccountLayout và RewardsPage dùng thêm class `page-container`.
- Header giữ tỷ lệ của bright Home trước sửa: 58px desktop / 52px mobile; radius 30px; brand text 18px / 17px; logo slot 34px / 32px; nav 11px; Profile 36px; Cart 37px. Bluk cao 38px desktop / 29px mobile. Top offset 16px / 9px. Không dùng kích thước bản header 1400×72 cũ.
- Background tokens: `--page-base: #F5F9FF`, `--page-ice: #EEF5FF`, `--page-blue: #E8F2FF`, `--page-edge: #DDEBFF`; radial haze xanh và trắng rất nhẹ. Account dùng haze bằng một nửa Rewards. Home giữ gradient atmospheric của hero hiện tại.
- Surface tokens: trắng / `#FAFCFF`, border `#D8E6FA`, soft blue shadow. Account bỏ background trắng riêng và max-width 1536px; panel cùng container header, sidebar 240px desktop, 200px tablet. Giữ menu, form, card và active state hiện có; mobile tiếp tục dùng thanh navigation cuộn ngang.
- Vertical spacing: nội dung Rewards/Account bắt đầu sau header 24px desktop / 16px mobile. Home giữ khoảng thở editorial của hero. Footer background full width, nội dung bên trong cùng grid.
- Bluk vẫn dùng BlukBalanceProvider và API thật; một control ở giữa Profile và Cart; không thay logic nhận thưởng, order, payment hoặc account.

Geometry đo trên cả Home / Rewards / Account:

| Viewport | Header width | X | Y | Height | Content width |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1920 | 1400 | 260 | 16 | 58 | 1400 |
| 1440 | 1392 | 24 | 16 | 58 | 1392 |
| 1280 | 1232 | 24 | 16 | 58 | 1232 |
| 1024 | 976 | 24 | 16 | 58 | 976 |
| 768 | 720 | 24 | 16 | 58 | 720 |
| 390 | 366 | 12 | 9 | 52 | 366 |
| 360 | 336 | 12 | 9 | 52 | 336 |

Screenshots ở cùng viewport 1440×900:

- [Home](frontend/qa-artifacts/global-layout/after-home-1440.png)
- [Rewards](frontend/qa-artifacts/global-layout/after-rewards-1440.png)
- [Account](frontend/qa-artifacts/global-layout/after-account-1440.png)
- [Ba ảnh cạnh nhau](frontend/qa-artifacts/global-layout/comparison.png)
- [Trang đối chiếu](frontend/qa-artifacts/global-layout/comparison.html)

Validation hoàn tất:

- `npm run build` trong frontend: PASS. Vite vẫn báo advisory chunk >500kB.
- `node --test tests/*.spec.cjs`: 52/52 PASS, gồm book detail/review, cart state, checkout quote, voucher và operational UX.
- `node qa-global-layout.cjs`: 13/13 nhóm kiểm tra PASS. Chụp và đo 3 route ở 7 viewport; so header geometry/control/nav style giữa các route; so Home copy/typography/CTA/artwork và Rewards inner styling/assets với baseline trước sửa. Header/content/footer cùng grid, không overflow hoặc chồng brand/actions.
- Global browser QA kiểm tra thêm Catalog, Cart, Checkout, Orders, Addresses, Security; SPA Home → Rewards → Account → Home giữ cùng DOM header; Bluk click, API check-in / mở hộp và balance cập nhật/persist; Escape dropdown; reduced-motion CTA.
- `qa-home-bright.cjs`: 10/10 nhóm regression PASS, gồm CTA, cinematic transitions, featured/explore menu, responsive và reduced motion.
- `qa-rewards.cjs`: 16/16 nhóm regression PASS, gồm claim locks, history, reload, network failure/reconciliation, hai tab, kết thúc sự kiện và admin access. Chỉ đổi selector kiểm tra shared header để phù hợp class thống nhất.
- Các browser suites dùng schema PostgreSQL tạm, API thực và tự dọn schema sau chạy. Không dùng fixture balance trong UI hay viết vào dữ liệu production.
- Không có browser JavaScript errors. `git diff --check` trên các tracked files liên quan: PASS.

Kết quả chi tiết: [global layout](frontend/qa-artifacts/global-layout/results.json), [Home regression](frontend/qa-artifacts/home-bright/results.json), [Rewards regression](frontend/qa-artifacts/rewards-completed-header/results.json). Baseline và các ảnh ở đủ viewport nằm trong `frontend/qa-artifacts/global-layout/`.
