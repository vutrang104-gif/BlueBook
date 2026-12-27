# Kiểm tra độc lập và sửa lỗi Bluebook Version A

Bạn là kỹ sư full-stack phụ trách nghiệm thu độc lập. Làm việc trực tiếp trong `D:\dattht\BlueBook` bằng PowerShell. Kiểm tra bản hiện tại, tự sửa các lỗi có bằng chứng trong phạm vi dưới đây, chạy lại kiểm thử và cập nhật báo cáo. Đừng dừng ở danh sách đề xuất. Nếu thiếu quyền truy cập một nguồn, ghi rõ phần bị giới hạn và tiếp tục các phần còn lại.

## 1. Xác minh hiện trạng

- Đọc `git status --short`, diff, cả file mới chưa được Git theo dõi, hướng dẫn repo, scripts trong package.json và các tài liệu `docs/version-a-progress.md`, `docs/version-a-implementation-map.md`, `docs/version-a-backend-gaps.md`, `docs/version-a-catalog-intake.csv`, `.tmp/version-a/compare.html`. Đối chiếu kết luận cũ với code và kết quả chạy mới. Giữ các thay đổi đang có. Không reset, commit, push hoặc deploy.
- Chuẩn thiết kế là [file Figma hiện tại](https://www.figma.com/design/NryaShitPnpq9WYZKLnJkw/) với key `NryaShitPnpq9WYZKLnJkw`. Chỉ đọc. Kiểm kê cả ba page khách hàng `0:1`, `2071:10057` và `2120:10057` qua Figma MCP nếu truy cập được. Nếu thiếu kết nối, dùng ảnh `figma-*.png` đã lưu và ghi rõ giới hạn. Không cần checkpoint cũ.
- Báo cáo trước ghi 249 ảnh Figma, 239 cặp độc lập và 10 frame dùng chung ảnh local. Kiểm tra thực tế từng frame, kể cả popup, overlay, trạng thái lỗi, trống và tương tác. Kiểm tra riêng 10 frame dùng chung để phát hiện khác biệt bị che khuất. Đối chiếu danh sách frame với page nguồn để tìm màn chưa được chụp.

## 2. Kiểm tra trên trình duyệt

- Xác minh website `http://127.0.0.1:5173` và API `http://127.0.0.1:3000/api/health`. Dùng Edge hoặc Playwright. Chỉ đọc dữ liệu trên preview. Dùng môi trường QA riêng cho đăng ký, đặt hàng, thay đổi hồ sơ, hoàn tiền, đánh giá, điểm danh và mọi thao tác ghi.
- So sánh ảnh cùng kích thước với Figma ở desktop, tablet và mobile. Kiểm tra font, chiều cao, lề, crop bìa, icon, màu, vị trí nút, độ tràn, animation và nội dung trước khi cuộn. Tách sai lệch do dữ liệu khỏi lỗi bố cục. Sửa lỗi có thể tái hiện, chụp lại và kiểm tra kết quả.
- Kiểm tra đủ 28 chi tiết và 28 Quick View, bao gồm bìa, tác giả, giới thiệu, lưu sách, số lượng, hết hàng, nhắc mở bán, mua ngay, thêm giỏ, đánh giá và sách liên quan. So sánh dữ liệu mẫu QA với hiển thị từ API preview.
aq  - Rà trang chủ, tìm kiếm, bộ lọc, danh mục, trang biên tập, combo, thông báo, đăng nhập, giỏ, checkout, biên nhận và trạng thái thanh toán. Kiểm tra giá combo bằng tổng giá từng cuốn và khóa mua bộ khi thiếu hàng. Không áp dụng giá ưu đãi mẫu.
- Rà toàn bộ tài khoản theo page `2071:10057`. Kiểm tra hồ sơ, địa chỉ, bốn hạng thành viên, voucher, ngân hàng, hoàn tiền, bảo mật, đơn, vận đơn, hủy đơn và đánh giá đơn một hoặc nhiều sách. Kiểm tra quyền sở hữu dữ liệu.
- Rà Bluk theo page `2120:10057`. Kiểm tra điểm danh bảy ngày, sáu hộp, 36 trạng thái chọn/mở/nhận, số dư, lịch sử, thể lệ, hết lượt, tải lại, nhấn liên tiếp và lỗi mạng. Phần thưởng phải dựa trên phản hồi server.

## 3. Ràng buộc dữ liệu và dịch vụ

- Catalog preview `bluebook_preview` dự kiến có 151 sách. Giữ nguyên 126 bản ghi ban đầu. 25 tựa bổ sung dùng giá và metadata tham chiếu Figma, tồn kho 0. Xác minh API và UI đều chặn mua 25 tựa này. Không tự thay đổi giá, nhập kho, xóa sách hoặc ghi dữ liệu thử vào preview.
- Kiểm tra cấu hình SMTP bằng tên biến và trạng thái có/thiếu. Không in secrets hoặc gửi email cho khách thật. Nếu cần, dùng mailbox STARTTLS nội bộ trong `integration-tests/version-a-smtp-qa.py`. Kiểm tra token một lần, hết hạn và thu hồi phiên. Ghi rõ cấu hình phát hành còn thiếu.
- Tuyệt đối không tạo giao dịch thật, link thanh toán thật, chuyển tiền hoặc gọi payOS bằng khóa thật. Kiểm tra webhook bằng SDK và khóa QA cục bộ, gồm sai chữ ký, sai số tiền, sai loại tiền, callback trùng và trạng thái thành công/thất bại. Ghi riêng phần chưa xác minh trực tiếp với nhà cung cấp.
- Giữ nguyên giao diện, chức năng, API tương thích và phân quyền quản trị. Sau thay đổi CSS hoặc module chung, kiểm tra dashboard, quyền quản trị và truy cập của khách hàng.

## 4. Sửa và nghiệm thu

- Trước khi chạy test có ghi dữ liệu, xác minh cả `DATABASE_URL` và `TEST_DATABASE_URL` đều trỏ về PostgreSQL QA cô lập. Một số suite đọc trực tiếp `DATABASE_URL`. Không dùng DB preview làm đích test. Kiểm tra cấu hình tiến trình con để tránh kế thừa khóa thật từ .env. Nếu cụm QA đang dừng, kiểm tra thư mục `.tmp/version-a/postgres-qa` và port 55432 trước khi khởi động lại.
- Đọc `integration-tests/version-a-saved-books.cjs` để chạy bộ tổng hợp và các chế độ chuyên biệt phù hợp. Các cờ gồm `BLUEBOOK_QA_BOOK_FRAMES`, `BLUEBOOK_QA_GIFT_FRAMES`, `BLUEBOOK_QA_DESIGN_VISUALS`, `BLUEBOOK_QA_ARTWORK`, `BLUEBOOK_QA_PAYOS_WEBHOOK` và `BLUEBOOK_QA_SMTP`. Chạy các chế độ loại trừ nhau lần lượt. Kiểm tra backend, frontend, typecheck, build và hồi quy theo scripts thực tế.
- Ưu tiên lỗi nghiệp vụ, bảo mật, dữ liệu, quyền truy cập, lỗi thao tác rồi đến sai lệch thị giác. Sửa trực tiếp bằng component và API hiện có. Bổ sung kiểm thử hồi quy cho lỗi mới phát hiện khi cần. Không giả lập thành công trên ứng dụng thật hoặc thay nội dung bằng ảnh chụp Figma.
- Lưu bằng chứng trước/sau vào `.tmp/version-a/`. Cập nhật bảng đối chiếu và ba tài liệu tiến độ, bản đồ triển khai, backend gaps. Kiểm tra đường dẫn ảnh, diff và các lỗi console. Ghi kết quả vào `docs/version-a-gemini-review-results.md`.
- Báo cáo cuối bằng tiếng Việt, nêu lỗi phát hiện, mức độ, cách tái hiện, file sửa, ảnh đối chiếu, lệnh và kết quả kiểm thử thực tế. Liệt kê phần chưa kiểm tra, lý do và dữ liệu hoặc cấu hình cần chủ dự án cung cấp. Chỉ xác nhận hoàn tất khi có bằng chứng đủ cho từng phần. Nếu phát hiện việc cần quyết định kinh doanh hoặc thao tác không thể hoàn tác, hỏi chủ dự án trước khi thực hiện.
