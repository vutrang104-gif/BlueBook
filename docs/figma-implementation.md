# BlueBook — triển khai Figma

Nguồn thiết kế: [BlueBook — Reference Reconstruction](https://www.figma.com/design/ye871BLzio8g0yv1D0kyNj/BlueBook?node-id=0-1). Chỉ đọc Figma, không sửa file thiết kế. Chọn nhóm **Bản cải tiến** cho ba màn cửa hàng, giữ các màn gốc làm tham chiếu lịch sử.

## Ánh xạ màn hình

| Route / trạng thái | Frame chuẩn | Thay đổi |
| --- | --- | --- |
| `/` | `275:4601` | Hero, SVG chuyển tiếp, sáu minh họa danh mục, tuyển chọn ngang, ưu đãi, tác giả |
| `/books` | `275:6021` | Hero pastel, danh mục từ API, tìm kiếm qua URL, grid, phân trang, loading/empty/error |
| `/books/:id` | `275:7261` | Sân khấu minh họa, bìa động, mua hàng, ảnh lớn, giới thiệu, đánh giá, sách liên quan |
| `/cart` | `214:4306` và các trạng thái cùng nhóm | Chọn sách, số lượng, xác nhận xóa, giỏ rỗng, tổng tiền của sách đã chọn |
| `/checkout` | `18:3` | Địa chỉ xanh pastel, ghi chú, COD/QR, voucher/Bluk, tổng tiền từ server |
| `/order/success?orderId=…` | `59:454` | Route mới; đọc đơn thật qua API, không giả định đã thanh toán |
| `/payment/return`, `/payment/cancel` | `18:6`, `18:7` | Minh họa và nền kết quả; giữ phân biệt paid/pending/failed/cancelled/expired |
| `/account/profile` | `93:1758`, `97:1106` | Khung sách mở, danh tính thật, ảnh và chỉnh sửa tên |
| `/account/addresses` | `103:1283` và nhóm `110:*`, `211:*` | Khung chung, danh sách gọn; giữ thêm/sửa/xóa/đặt mặc định |
| `/account/vouchers` | `126:1671` | Khung chung, header vé lượn sóng và biểu tượng thỏ gốc; dữ liệu voucher động |
| `/account/security` | `180:3018` và nhóm `180:*` | Màn cài đặt và hộp đổi mật khẩu; giữ lỗi xác nhận và lỗi server |
| `/account/membership` | `198:3761`, `185:3545`, `189:3625`, `189:3736` | Áp dụng khung chung; giữ hạng, chi tiêu, quyền lợi và artwork theo API |
| `/orders` và chi tiết nội bộ | `135:1831`, `151:2021` cùng nhóm trạng thái | Khung tài khoản; giữ toàn bộ trạng thái đơn, giao hàng, hủy và quyền đánh giá |

Header `275:6020` và footer `275:6019` dùng chung cho các route khách hàng. Không có frame riêng cho `/admin/*`, `/account/refunds`, `/notifications`, `/rewards`; các màn này giữ cấu trúc nghiệp vụ hiện tại, không được xem là đã duyệt theo Figma.

## Dữ liệu và responsive

- Sách, bìa, giá, tồn kho, đánh giá, danh mục, chiến dịch, voucher, Bluk, địa chỉ và đơn hàng tiếp tục lấy từ API. Không gán bìa mẫu theo tên/id sản phẩm.
- Thông tin hồ sơ hiện chỉ có tên, email, ảnh, nhà cung cấp đăng nhập; không thêm giả số điện thoại, giới tính hay ngày sinh như dữ liệu mẫu trong frame.
- Tiêu đề phụ và nội dung biên tập riêng của từng sách trong Figma chưa có trường API tương ứng. Dùng nội dung chung và mô tả sách thật; không gán câu trích dẫn của sách mẫu cho sách khác.
- Số danh mục, số sản phẩm và số dòng sách liên quan phụ thuộc dữ liệu thực nên chiều cao trang có thể khác frame mẫu.
- Figma chỉ có frame desktop 1122 px. Cách xếp ở 1024, 768, 390, 360 px được suy ra từ thiết kế desktop: grid thu cột, menu thu gọn, hero và form xếp dọc.
- Campaign ra mắt vẫn dùng dữ liệu server và `ProductLaunchActions`/`ReleaseReminder`, hiển thị trong ô sắp ra mắt. Voucher discovery và gợi ý cá nhân vẫn xuất hiện khi API cung cấp.

## Mã và asset

- `frontend/src/components/home/ApprovedHome.tsx`: các phần trang chủ.
- `frontend/src/approved-design.css`: token và bố cục cửa hàng/header/footer.
- `frontend/src/approved-detail.css`: chi tiết sách.
- `frontend/src/approved-account-commerce.css`: khung tài khoản và thanh toán.
- `frontend/public/figma-assets/`: ảnh và SVG tải trực tiếp từ design context. Tên file lưu node nguồn; không sử dụng URL Figma tạm trong runtime, không dùng screenshot toàn frame làm giao diện.
- Font được đóng gói local bằng Fontsource; bỏ phụ thuộc tải Google Fonts khi mở trang.
- Checkout nhận `?books=id,id` từ giỏ và chỉ đặt các sách đã chọn. Sau đặt thành công, sách chưa chọn vẫn ở giỏ.

## Kiểm chứng

- `npm run build`: backend và frontend **qua**; frontend được build lại sau các chỉnh sửa cuối.
- `node --test frontend/tests/*.spec.cjs`: **100/100 qua**. Các kiểm thử phụ thuộc bố cục giới thiệu cũ được cập nhật cho bố cục editorial và ảnh lớn mới; kiểm thử nghiệp vụ vẫn giữ.
- `BLUEBOOK_QA_URL=http://127.0.0.1:5174 node frontend/qa-figma-design.cjs`: chụp trang chủ/tủ sách ở 1122, 1440, 1024, 768, 390, 360; kiểm tra menu bàn phím, tìm kiếm, overflow, ảnh lỗi.
- `BLUEBOOK_QA_URL=http://127.0.0.1:5174 node frontend/qa-figma-flows.cjs`: API thật trong schema PostgreSQL tạm; chụp 13 route ở sáu kích thước, kiểm tra ảnh lớn, đổi mật khẩu không khớp, chọn sách, đặt COD, giữ sách chưa mua và xác nhận xóa. Schema kiểm thử được dọn sau chạy.
- Ảnh tham chiếu Figma: `frontend/qa-artifacts/figma-reference/`. Ảnh website và báo cáo JSON: `frontend/qa-artifacts/figma-design/`, `frontend/qa-artifacts/figma-flows/` (không commit artifact).
- Kết quả trình duyệt: 13 route đã chụp ở sáu kích thước; sau sửa CSS chạy lại 360/768/1122. Lượt cuối ở 1122 px chụp 14 ảnh gồm xác nhận COD, toàn bộ thao tác nghiệp vụ trên **qua**, không có lỗi JavaScript. `figma-design/report.json` kiểm tra riêng 12 tổ hợp trang chủ/tủ sách; `figma-flows/report.json` lưu lượt kiểm tra cuối với API thật.

Chưa xác nhận giao dịch payOS thật với ngân hàng; kiểm tra QR dừng ở lựa chọn phương thức. Không tuyên bố mọi frame/trạng thái khớp pixel tuyệt đối: đã đối chiếu các màn chính, còn các trạng thái phụ dùng chung cấu trúc và logic hiện có. Build có cảnh báo kích thước bundle trên 500 kB. Không sửa backend/hợp đồng API; không push hoặc merge. Các thay đổi ban đầu trong `integration-tests/shipping.e2e.cjs` và `docs/demo-checklist.md` được giữ nguyên.
