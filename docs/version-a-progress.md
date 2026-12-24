# Tiến độ Bluebook Version A

## Đối chiếu theo node Figma · 24/12/2026

- Bảng `version-a-frame-audit.csv` đã ghi đủ 317 node. Có 314 frame giao diện được ghép ảnh Figma và ảnh local, còn ba tài nguyên dùng chung là carousel, sprite hộp quà và đồng xu. Bảng `.tmp/version-a/compare.html` có mục đối chiếu theo node, bao gồm cả các biến thể dùng chung ảnh. Kiểm tra đường dẫn của 314 cặp đều tồn tại. Việc ghép ảnh là căn cứ rà soát, chưa xác nhận mọi cặp đạt độ khớp thị giác.
- Đã lấy lại ảnh 34 frame tài khoản từ Figma MCP. Sửa màn chỉnh sửa đánh giá theo node 2073:11621, chỉnh tỷ lệ cột, nội dung hướng dẫn, chiều rộng nút và ô nhận xét. Kiểm tra trên QA đơn ba sách, phân trang đơn bốn sách, sửa một lần, voucher, COD, chọn địa chỉ và ngân hàng trống. Lượt thử trạng thái payOS chờ dùng dữ liệu QA cô lập.
- Đã triển khai ba popup combo CB01–CB03 trên trang chủ và trang Combo. Giá lấy từ catalog, tính tổng từng cuốn theo quyết định chủ dự án. Kiểm tra Edge trên desktop và mobile 360 px, đóng bằng Escape và mở trang bộ sách. Giá preview lần lượt 229.000đ, 264.000đ, 422.000đ.
- Chỉnh giỏ nhanh theo frame V2 B05, tăng vùng bấm số lượng, chỉnh khoảng cách phần tổng tiền và định dạng giá. Chụp lại giỏ hai cuốn, giỏ đầy đủ, voucher và form thêm địa chỉ. Build frontend đạt.
- Một số frame cũ dùng header/sidebar khác page 02, thông tin điền mẫu, giá ưu đãi và dữ liệu đơn khác với bản hiện tại. Các ảnh dùng chung đã ghi chú trong bảng. Cần tiếp tục so sánh chi tiết các biến thể cũ và ảnh QA thực tế trước khi ký nghiệm thu thị giác.

## Kiểm tra sau báo cáo Gemini · 24/12/2026

- Đã kết nối lại Figma MCP, đọc metadata trực tiếp và lưu danh sách 317 frame cấp page hoặc cấp section trong `version-a-figma-frames.csv`. Ba page có lần lượt 193, 34 và 90 frame. Bảng ảnh hiện có 249 ảnh Figma. Chênh lệch số lượng 68 chưa xác định được danh sách thiếu theo node ID vì một số ảnh là trạng thái con, một số frame là component hoặc biến thể trùng. Cần đối chiếu theo từng node để kết luận phạm vi còn thiếu.
- Đã khởi động lại Docker Desktop và preview, xác minh DB `bluebook_preview` có 151 sách hoạt động, 25 bản ghi nhập mới tồn kho 0. Edge đã kiểm tra lại 28 chi tiết, 28 Quick View, 9 route cửa hàng và 3 combo chưa đủ hàng trên preview. Toàn bộ đạt, không tạo đơn.
- Báo cáo `version-a-gemini-review-results.md` ghi nhận 7 lỗi đã sửa và 156 ca kiểm thử đạt trong môi trường QA của Gemini. Lượt kiểm tra bổ sung trên preview không chạy lại toàn bộ 156 ca. Điều kiện phát hành về SMTP, Google OAuth nếu sử dụng, payOS và dữ liệu thực tế của 25 tựa sách vẫn cần xác nhận.

## Hiện trạng mới nhất · 23/12/2026

- Phạm vi khách hàng đã triển khai và chạy trên preview `http://127.0.0.1:5173`. Đã đối chiếu 249 frame Figma đã tải, gồm 239 cặp ảnh độc lập và 10 frame dùng chung component, không còn ảnh tham chiếu thiếu ảnh local. Bảng xem ảnh `.tmp/version-a/compare.html` có thêm 31 ảnh local bổ sung.
- Catalog preview có đủ 28 tựa thiết kế trong tổng 151 sách. 25 tựa mới dùng dữ liệu tham chiếu Figma, tồn kho 0, chức năng mua bị khóa. 126 bản ghi trước đó giữ nguyên. Đã mở đủ 28 chi tiết và 28 Quick View bằng API preview, kiểm tra chín route cửa hàng và trạng thái ba combo chưa đủ tồn kho. CSV `version-a-catalog-intake.csv` lưu nguồn dữ liệu.
- Build frontend/backend thành công; hồi quy backend 102 ca đạt theo bốn suite, browser tổng hợp và các lượt chuyên biệt đạt. Dashboard quản trị đã qua smoke, source quản trị không có thay đổi trực tiếp.
- Điều kiện nghiệm thu phát hành còn lại gồm xác thực đúng ấn bản/giá và nhập tồn kho thật, cấu hình SMTP gửi khách hàng, kiểm thử nhà cung cấp payOS khi có điều kiện phù hợp với yêu cầu không giao dịch thật. Khác biệt giữa hình ảnh Figma và local gồm dữ liệu, trạng thái lưu sách, nền trang phía sau overlay thực, một số bố cục cũ dùng chung component, và chi tiết spacing/typography trong bảng ảnh. Không thể ký nghiệm thu 100% phát hành khi chưa xác minh các dịch vụ ngoài.

## Nhật ký triển khai ban đầu

- Đã đọc sáu page từ Figma MCP và kiểm kê frame ba page khách hàng. Đã lấy thông số và prototype cho Trang chủ, ba biến thể carousel, catalog, thông tin cá nhân, chỉnh sửa hồ sơ, Bluk, Sách đã lưu và Quick View.
- Chủ dự án xác nhận file Figma hiện tại `NryaShitPnpq9WYZKLnJkw` là chuẩn triển khai và nghiệm thu Version A. Các ảnh Figma trong thư mục QA lấy từ file này.
- Đã triển khai Đã lưu từ database đến giao diện. Danh sách lưu theo tài khoản. Thẻ sách, chi tiết, Quick View và trang `/saved` dùng chung trạng thái. Khách chưa đăng nhập đi qua Auth hiện có. Từ Quick View có thể thêm sách đang bán vào giỏ.
- Đã thêm Quick View dưới dạng dialog dùng chung, có đóng bằng Escape, liên kết chi tiết, thao tác lưu và mua bằng dữ liệu catalog. Trường hợp chưa có ảnh bìa có trạng thái riêng.
- Trang chủ có carousel ba banner, nút phát và dừng, Sách mới, Bán chạy, Bộ sưu tập, Tâm điểm, Gợi ý, Đọc cùng nhau và giới thiệu. Dữ liệu catalog và giá lấy qua API. Lối vào chiến dịch đã xuất bản, đề xuất cá nhân và lưu voucher vẫn hoạt động qua các luồng có sẵn.
- Catalog có sidebar bộ lọc, tìm kiếm tên sách, tác giả và danh mục, giá dưới ngưỡng, sắp xếp và phân trang từ API. Tiêu chí nằm trong URL. Bán chạy dựa vào số lượng trong các đơn đã hoàn thành.
- Header và footer mới phục vụ Trang chủ, Catalog và Sách đã lưu. Tài khoản và Bluk dùng header tinh giản. Sidebar tài khoản dùng hạng thành viên thực và có đăng xuất. Hồ sơ có tên, điện thoại riêng, email, địa chỉ mặc định và cập nhật ảnh đại diện.
- Sổ địa chỉ có bố cục hai cột khi đủ rộng, bốn địa chỉ mỗi trang, màn trống và màn chỉ có một địa chỉ với minh họa Figma. Các màn thêm, sửa và xác nhận xóa dùng chung sidebar tài khoản. Đổi mặc định, thêm, sửa và xóa dùng API địa chỉ hiện có.
- Bluk có điểm danh, sáu hộp dùng sprite Figma, phản hồi mở nắp, màn nhận thưởng, lịch sử và thể lệ. Backend xác nhận lượt chơi, phần thưởng và số dư. Khi tải lại trang, UI dùng trạng thái server.
- Giỏ nhanh, giỏ đầy đủ và giỏ trống dùng bố cục từ các frame hiện có. Lựa chọn sách được giữ trong phiên trình duyệt. Sau khi đặt hàng, chỉ số lượng đã mua được trừ khỏi giỏ hiện tại.
- Checkout có thanh tiến độ, trạng thái chưa có sách, hỗ trợ COD, payOS và Bluk theo quote server. Các trang xác nhận đơn và kết quả thanh toán dùng chung biên nhận với mã đơn, sản phẩm, địa chỉ, voucher và trạng thái giữ hoặc hoàn Bluk.
- Popup chọn địa chỉ checkout hiển thị địa chỉ đã lưu, cho chọn tạm rồi xác nhận hoặc đóng để giữ lựa chọn trước đó. Có lối mở form thêm địa chỉ ngay trong checkout. Backend lưu bản chụp địa chỉ được xác nhận vào đơn hàng.
- Điều hướng cửa hàng có menu danh mục và lớp tìm kiếm với dữ liệu catalog thật. Có thể lọc giá, chọn Văn học khi danh mục có sẵn, sắp xếp theo giá, mở Quick View và sang trang kết quả với bộ lọc được giữ trong URL. Danh mục con còn phụ thuộc dữ liệu taxonomy.
- Trung tâm thông báo và popup nhanh dùng chung trạng thái đã đọc và số lượng trên chuông. Có bộ lọc chưa đọc, đơn hàng, thanh toán và sách ra mắt, phân trang phía server và liên kết tới nội dung liên quan.
- Asset local trong `frontend/public/bluebook/version-a/` gồm artwork carousel, bìa minh họa, mascot, nhành cam, icon tài khoản, đồng xu, banner và sprite Bluk. Be Vietnam Pro, Fraunces và Barlow Condensed được lưu kèm giấy phép OFL.
- Source `frontend/src/admin` và route quản trị không có diff. Kiểm tra smoke xác minh khách bị chuyển về hồ sơ và tài khoản quản trị vào được dashboard.

## Kiểm tra

- `npm run build`. NestJS và Vite hoàn tất. Vite vẫn có cảnh báo bundle trên 500 kB giống baseline.
- `npm run typecheck --prefix backend`. Đã chạy type checking.
- Suite Bluk gồm 14 kiểm tra, suite carrier gồm 13 kiểm tra và suite vận đơn HTTP gồm 14 kiểm tra đều đạt trên PostgreSQL local. Vận đơn chạy NestJS và mock-carrier ở hai tiến trình riêng với schema riêng. Kịch bản PayOS dùng hợp đồng giả lập trong fixture.
- Suite `integration-tests/version-a-saved-books.cjs` chạy Edge/Playwright với NestJS, Vite và PostgreSQL thật trong schema QA. Kiểm tra catalog, Đã lưu, giỏ qua Quick View, hồ sơ, carousel, Bluk, menu danh mục, tìm và lọc, giỏ trống, COD cho sách đã chọn với một phần Bluk, thanh toán trọn đơn bằng Bluk và kết quả payOS cập nhật qua API với giao dịch mô phỏng. Suite kiểm tra dashboard, lỗi JavaScript và lỗi asset Version A.
- Ma trận chín viewport đã qua cho Trang chủ, Catalog, Hồ sơ, Đã lưu, Quick View, Bluk, giỏ, checkout và biên nhận đại diện. Bộ test thông báo PostgreSQL đạt sáu kiểm tra. Playwright kiểm tra popup, phím Escape, badge, phân trang, trang cuối, mở đơn, đọc tất cả, trạng thái trống và khung nhìn 320 px. Ở kịch bản lỗi tải, Playwright giữ request để chụp trạng thái chờ, trả HTTP 503 rồi kiểm tra nút Thử lại tải được dữ liệu từ API.
- Sổ địa chỉ được kiểm thử qua API thật và Playwright. Kiểm tra lỗi nhập liệu, số điện thoại có khoảng trắng, thêm địa chỉ, sửa ghi chú của địa chỉ có đủ đơn vị hành chính, đổi mặc định, phân trang, giữ hoặc xóa địa chỉ và xác nhận địa chỉ giao trên đơn COD. Hai kiểm tra nghiệp vụ xác thực địa chỉ checkout của backend đạt.
- Còn nghiệm thu trình duyệt cho hoàn tiền, đánh giá và các biến thể thanh toán chưa được tạo trong QA. Kết nối sandbox payOS của nhà cung cấp cần cấu hình riêng.

## Đối chiếu ảnh

Ảnh lưu trong `.tmp/version-a/`. Trang chủ, catalog, hồ sơ, chỉnh sửa hồ sơ, Đã lưu, Quick View, giỏ, checkout, biên nhận, menu danh mục, tìm kiếm, thông báo và popup thông báo ở 1440 × 900. Bàn quà và màn nhận Bluk ở 1440 × 752. Tiêu chí đối chiếu gồm chiều rộng container, tỷ lệ dialog, độ cao vùng bìa, vị trí hành động, cuộn và tràn nội dung. Dữ liệu hiệu lực trên màn QA lấy từ fixture PostgreSQL.

Sai biệt còn lại gồm số dư và lịch điểm danh theo ngày thật trong QA, dữ liệu catalog, màu bìa theo từng cuốn, menu danh mục chi tiết, biểu tượng dùng chung cho thông báo sách ra mắt, bố cục mobile suy ra từ frame desktop và các biến thể chưa triển khai. Mở `.tmp/version-a/compare.html` để xem hai ảnh cạnh nhau.

## Chạy môi trường local

`npm run dev` dùng PostgreSQL cấu hình sẵn của dự án và khởi động frontend tại `http://127.0.0.1:5173` cùng API tại `http://localhost:3000/api`. PostgreSQL cần chạy tại địa chỉ trong cấu hình. Nest chạy migration mới khi khởi động. Build trước khi chạy `node integration-tests/version-a-saved-books.cjs`. Có thể dùng `TEST_DATABASE_URL` cho PostgreSQL local độc lập và `BLUEBOOK_QA_BROWSER` nếu Edge được cài ở vị trí khác. Script QA dùng các cổng 5182 và 3012 trong thời gian chạy.

## Tiếp tục từ đây

### Giai đoạn tiếp theo · cập nhật 23/12/2026

- Đọc lại metadata của cả ba page khách hàng theo file Figma hiện tại. Đã tải đủ 28 frame chi tiết sách và 28 frame Quick View. Danh sách fixture đối chiếu nằm trong `integration-tests/version-a-book-frames.json`.
- Chi tiết sách và Quick View dùng chung artwork theo tên và tác giả, hình bìa từ catalog khi có, nền theo từng cuốn, giá/tồn kho thực, lưu sách, mua theo số lượng, giới thiệu, thông tin xuất bản và đánh giá. Thêm các trường xuất bản nullable vào API; dữ liệu chưa nhập được hiển thị rõ.
- Triển khai bốn thẻ thành viên với artwork Ex libris, bảo mật đổi mật khẩu, ví voucher có tab và phân trang, điều kiện voucher, ví hoàn tiền và quản lý tài khoản nhận tiền. Popup voucher checkout dùng quy tắc đủ điều kiện từ API.
- Danh sách đơn có trạng thái carrier; chi tiết đơn giữ lịch sử nghiệp vụ, vận đơn và yêu cầu hủy. Màn đánh giá hỗ trợ từng sách, phân trang, gửi và sửa một lần theo quyền backend.
- Bổ sung route Khám phá, Đọc nhẹ cuối tuần, Sách mới, Bán chạy, Đọc cùng nhau, Về Bluebook và bảy danh mục. Trang sử dụng dữ liệu catalog; thư giới thiệu có overlay. Combo hiện thêm các cuốn có tồn kho theo giá từng cuốn.
- Đăng nhập, đăng ký và quên mật khẩu dùng popup theo Figma. Gửi email khôi phục hiện hiển thị tình trạng chưa khả dụng.
- Build Node/NestJS và Vite đã đạt. Bộ kiểm tra backend hồi quy 59 ca đạt, suite rewards 14 ca, shipping domain/integration 24 ca và shipping HTTP 14 ca đạt trên PostgreSQL QA. Không thực hiện thanh toán hoặc chuyển tiền thật.
- Playwright đã chạy thành công bộ 28 chi tiết, 28 Quick View, 13 route biên tập, thư Khám phá, tài khoản, thanh toán COD/Bluk, voucher, rút tiền QA, đánh giá nhiều sách và dashboard. Ma trận chín viewport kiểm tra không tràn nội dung cho các trang đại diện. Bảng so sánh hiện có 122 cặp ảnh Figma/local.
- Đã sửa sau khi xem ảnh đối chiếu: tỷ lệ bìa sách, nền và vị trí title chi tiết, hàng nút Quick View, kích thước icon ví hoàn tiền, màu nút xác thực, crop ảnh danh mục và animation mở hộp Bluk. Trạng thái điểm danh hiển thị đúng lượng xu đã nhận, màn mở hộp chờ phản hồi API rồi mới hiện thưởng.
- Phiên xác thực Figma MCP bị hết ở lần tải bổ sung node `2123:10172`. Các ảnh đã tải vẫn có thể đối chiếu; cần kết nối lại ứng dụng Figma để tiếp tục lấy các frame còn thiếu.
- Đã chụp thêm màn vận đơn với bảy trạng thái carrier và HTTP 503, màn Bluk đang mở hộp, lịch sử, thể lệ. Các ảnh này được đưa vào phần chờ ảnh tham chiếu ở cuối bảng so sánh. Fixture trạng thái vận chuyển chỉ phục vụ kiểm tra cách hiển thị trên QA, kiểm thử chuyển trạng thái nghiệp vụ chạy ở suite shipping riêng.
- Lượt Playwright cuối đã đạt toàn bộ các kiểm tra mở hộp, tải lại trạng thái hết lượt, vận đơn, 56 biến thể sách, 13 route biên tập và admin smoke. Kiểm tra cả 258 đường ảnh trong `compare.html` đều tồn tại.
- Figma MCP đã được chủ dự án xác thực lại. Đã kiểm tra xác thực thành công và tải bổ sung 19 ảnh tham chiếu về mở hộp, lịch sử/thể lệ Bluk, vận chuyển và các kết quả thanh toán. Bảng so sánh có thêm 12 cặp ảnh, nâng tổng số lên 134. Ảnh vận đơn cho thấy bố cục chi tiết đơn hiện tại còn khác đáng kể so với frame chuẩn; cần tiếp tục sửa và chụp lại. Các frame thanh toán mới có ảnh tham chiếu, chưa có đủ ảnh local tương ứng.

### Giai đoạn đối chiếu sau khi kết nối lại Figma

- Thay bố cục chi tiết đơn vận chuyển của khách hàng bằng thẻ màu theo trạng thái, timeline thật có nút xem hành trình, hai cột sách và thanh toán, ngày và địa chỉ nhận. API vận đơn quản trị tiếp tục dùng component hiện có. Đã chụp các màn chuẩn bị và kết quả thanh toán trong lần chạy QA gần nhất; ảnh của các trạng thái còn lại đang được cập nhật.
- Biên nhận dùng kích thước thẻ 1016px, tên/tác giả, số lượng và tiền sách trước giảm giá, thông tin voucher/Bluk đã lưu, trạng thái thực và đường dẫn đến chi tiết đơn. Lượt PayOS được mô phỏng qua fixture trạng thái trong PostgreSQL QA, không phát sinh giao dịch tài chính.
- Tải đủ 36 frame mở hộp của sáu màu quà theo hai trạng thái ngày thứ ba và thứ tư. Dùng đúng hai mặt đồng xu, hiệu ứng chọn → bật nắp → nhận thưởng sau phản hồi server, banner nhận thưởng và lịch sử inline khi hết lượt. Bổ sung kịch bản browser dùng 12 tài khoản QA độc lập cho các frame này.
- Bổ sung migration taxonomy cha/con, bảy nhóm chính và 29 mục con từ thiết kế. Menu và API lọc cha/con đọc dữ liệu thực. Giữ nguyên ID và quan hệ sách hiện tại; nội dung từng danh mục phụ thuộc dữ liệu phân loại có sẵn.
- Bổ sung API SMTP khôi phục mật khẩu, token một lần có hạn và hủy phiên cũ sau khi đặt lại; màn hình trạng thái gửi và form đặt lại. Đã qua 5 ca PostgreSQL với transport kiểm thử cô lập. Chưa có cấu hình SMTP thật, giao diện sẽ hiển thị lỗi chưa khả dụng khi gửi.
- Chủ dự án xác nhận giá combo tiếp tục tính theo từng cuốn cho đến khi cấu hình khuyến mãi combo. Không kích hoạt giá mẫu thấp hơn tổng giá catalog.
- Build NestJS/Vite thành công sau chỉnh sửa. Hồi quy 59 ca backend, 24 ca shipping domain/integration, 14 ca Bluk đều đạt. Bộ browser tổng hợp được chạy lại để thu ảnh mới và chốt nghiệm thu.
- Tiếp tục nghiệm thu ảnh và hành vi trên từng trạng thái. Dữ liệu QA dẫn tới khác biệt giá, nội dung sách, số dư, ngày tháng và lịch sử so với Figma. Chưa xác nhận Version A hoàn tất.

### Việc cần xác minh tiếp

- Đối chiếu toàn bộ biến thể vận đơn, kết quả thanh toán, vòng đời và animation Bluk; ghi cụ thể các frame chưa được chụp hoặc còn lệch.
- Bổ sung catalogue taxonomy cấp con, dữ liệu xuất bản còn trống, cơ chế giảm giá combo, nghiệp vụ email khôi phục và kiểm thử sandbox payOS khi có cấu hình phù hợp.

### Kết quả tiếp tục nghiệm thu ngày 23/12/2026

- Bộ Playwright tổng hợp đã đạt cho 28 chi tiết sách, 28 Quick View, 13 route biên tập, thông báo, đặt hàng, voucher, hoàn tiền, thành viên, đánh giá nhiều sách, bảy trạng thái carrier và lỗi vận đơn, bốn kết quả thanh toán, ma trận chín viewport và dashboard. Đã chạy lại cả 36 frame mở hộp của sáu màu quà theo hai trạng thái điểm danh. Mức thưởng được API xác nhận ngẫu nhiên theo cấu hình thật.
- Các lượt browser bổ sung đã đạt cho nhắc mở bán ở danh mục, chi tiết và trang chủ, đăng ký/hủy đồng bộ, mở bán đúng thời gian, tài khoản ngân hàng, mật khẩu, lưu/bỏ voucher, lọc đơn, hủy đơn và đánh giá. Bổ sung bố cục lịch sử Bluk với ảnh xu, trạng thái không giao dịch và tải thêm 22 giao dịch. Đã sửa trạng thái sách ngừng bán và yêu cầu đăng nhập dùng chung artwork; nút Quick View có chiều rộng đúng bố cục.
- Chạy luồng checkout COD có voucher, nhận đơn ở Hải Phòng và trả đủ bằng Bluk qua API thực trong schema QA. Với ba đơn payOS đã thanh toán được tạo bằng fixture cô lập, chạy yêu cầu hủy của khách và duyệt hủy qua API quản trị thực, xác minh ví nhận đúng ba giao dịch hoàn tiền, phân trang và chụp lịch sử. Không gọi provider payOS trong các lượt fixture.
- Các frame cũ và mới có một số khác biệt về sidebar/header và trạng thái xác nhận. Đã chọn sidebar và header tinh giản theo page tài khoản chính thức, đồng thời chỉnh các form ảnh đại diện, thêm ngân hàng, gửi yêu cầu hủy và trạng thái đổi mật khẩu thành công theo bố cục inline của frame tương ứng.
- Tài liệu ảnh `.tmp/version-a/compare.html` có 248 ảnh tham chiếu Figma được tải từ file chính thức, trong đó 237 cặp ảnh local riêng và 10 frame tái sử dụng ảnh cùng component, có ghi nhãn trong bảng. Còn một ảnh tham chiếu `figma-auth-reset-sent.png` chờ cấu hình SMTP thực. Lượt test backend hồi quy mới nhất có 59 ca, shipping 24 ca, rewards 14 ca và password reset 5 ca đạt, tổng 102 ca. Shipping HTTP 14 ca đã đạt ở lượt trước.
- Các ảnh được rà theo nhóm màn hình. Khác biệt còn lại gồm nội dung dữ liệu QA so với dữ liệu mẫu, nền overlay chụp Figma và nền trang thật, header/sidebar giữa các biến thể thiết kế cũ, số dòng lịch sử Bluk trước khi tải thêm (API trả 20 dòng), một số bố cục biên nhận đời cũ, trạng thái trống và artwork của sách thực chưa có ảnh. Các trường xuất bản, danh mục con và nội dung bộ sưu tập cần dữ liệu chính thức. Giá combo theo quyết định của chủ dự án tiếp tục là tổng giá từng cuốn.
- Chưa ký nghiệm thu tuyệt đối Version A. Thiếu xác minh email trên SMTP được cấu hình và thanh toán payOS sandbox từ nhà cung cấp; còn các sai lệch hình ảnh nêu trên cần chủ dự án xem xét bằng bảng đối chiếu. Không xác nhận giao dịch tài chính thật từ fixture.

### Nghiệm thu tiếp trên catalog preview hiện có · 23/12/2026

- Đã khởi động lại Docker Desktop và cơ sở dữ liệu `bluebook_preview` hiện có. Website preview đang chạy tại `http://127.0.0.1:5173`, API tại `http://127.0.0.1:3000/api`. Áp dụng sáu migration Version A qua cơ chế migration hiện có. Kiểm tra trước và sau migration đều có 126 sách đang hoạt động; giữ nguyên dữ liệu giá, tồn kho và ID sách. Thêm quan hệ cha cho các danh mục cũ `kinh-doanh`, `khoa-hoc-kham-pha`, `nghe-thuat-sang-tao` để kệ mới đọc được sách thực tế.
- Kiểm toán catalog thực cho thấy 3/28 tựa Figma hiện có trong DB preview. Các kệ biên tập ưu tiên tựa theo thiết kế và bổ sung sách hiện có trong cùng danh mục khi thiếu. Combo thiếu tựa hiển thị artwork tham khảo và trạng thái chưa thể đặt đủ bộ, đồng thời bán từng tựa còn hàng đúng giá đã cấu hình. Bảng bán chạy dùng đơn hoàn tất; preview chưa có sách bán chạy nên hiển thị trạng thái trống và gợi ý sách mới có thật. Nhóm Giáo dục & ngoại ngữ hiện có 0 sách theo dữ liệu phân loại.
- Đồng nhất ảnh bìa giữa tìm kiếm, thẻ sách, chi tiết/Quick View, giỏ, checkout, biên nhận, danh sách đơn và đánh giá. Dùng ảnh catalog khi tải được, artwork đã xác nhận từ Figma cho đúng tên/tác giả khi ảnh catalog thiếu hoặc lỗi và placeholder tên sách nếu cả hai nguồn đều thiếu. Chỉnh màu nền thẻ sách theo frame, phân trang, hàng giá/nút, trạng thái đơn trống. Nghiệm thu COD hai cuốn với ảnh fallback và không có giao dịch tài chính thật.
- Đọc lại node Figma `40:1788` và state hover `88:3450`, tải texture giấy và icon chính thức. Căn lại thứ hạng, hai khuyết vé, đường xé, giá và chiều cao hàng tiêu đề. Hover nâng bìa đúng state, giữ vùng bấm cố định; nhấn vé/arrow đi tới chi tiết theo prototype. Đã có cặp ảnh Figma/local riêng cho hover.
- SMTP QA nội bộ đã nhận email thật qua kết nối STARTTLS với chứng chỉ QA được tin cậy bởi tiến trình Node thử nghiệm. Đã mở liên kết nhận được trên Edge, đặt lại mật khẩu, kiểm tra phiên cũ bị hủy, mật khẩu mới đăng nhập được và token cũ bị từ chối. Chụp ảnh xác nhận gửi, form và thành công. UI giữ thông báo chung để bảo vệ riêng tư tài khoản. SMTP của môi trường phát hành vẫn cần nhà cung cấp/cấu hình thực.
- Tài liệu chính thức [môi trường test payOS](https://payos.vn/docs/moi-truong-test/) xác nhận nhà cung cấp hiện chỉ có API thực tế. Theo ràng buộc không giao dịch thật, nghiệm thu tiếp tục dùng suite hợp đồng/webhook và giao dịch DB QA. Tiến trình preview hiện được chạy với thông tin payOS/SMTP trống để phục vụ xem giao diện; cấu hình `.env` giữ nguyên.
- Browser preview dùng trực tiếp API/database 126 sách, kiểm tra trang chủ, catalog, bán chạy, văn học, kinh doanh, khoa học, nghệ thuật, giáo dục và combo ở desktop/mobile. Các ảnh mới có tiền tố `local-preview-`. Bộ hồi quy backend mới nhất 59 + 24 + 14 + 5 = 102 ca đạt, build Nest/Vite và smoke dashboard QA đạt.
- Còn việc dữ liệu phát hành cần chủ catalog cung cấp 25 tựa Figma chưa có trong DB, trường xuất bản thực, và SMTP nhà cung cấp. Các sai lệch do artwork của ấn bản thật, dữ liệu giá, tồn kho và không có doanh số được ghi rõ. Hệ thống giữ nghiệp vụ thật và đã chụp đủ các frame tham chiếu đã lưu, gồm state SMTP QA và hover vé bán chạy. Chất lượng thị giác có thể xem trực tiếp trên preview hoặc bảng ảnh.

Chạy lại SMTP QA với PostgreSQL cô lập: cài `aiosmtpd` và `cryptography` vào `.tmp/version-a/smtp-deps` bằng `python -m pip install --target .tmp/version-a/smtp-deps aiosmtpd cryptography`, chạy `python integration-tests/version-a-smtp-qa.py`, đặt `TEST_DATABASE_URL` trỏ đến PostgreSQL QA và `BLUEBOOK_QA_SMTP=1` rồi chạy `node integration-tests/version-a-saved-books.cjs`. Máy chủ nhận email chỉ lắng nghe loopback và chỉ nhận địa chỉ `@qa.local`.

### Chốt dữ liệu preview và kiểm thử webhook · 23/12/2026

- Chủ dự án giao quyền chọn phương án nhập catalog. Đã chọn bổ sung 25 tựa còn thiếu vào DB local `bluebook_preview` bằng `AuthorsService` và `BooksService`, dùng artwork, tác giả, giá, mô tả và thông tin xuất bản tham chiếu từ frame Figma. Tồn kho của cả 25 tựa bằng 0; API trả không thể đặt mua. So sánh toàn bộ bản ghi trước/sau xác nhận 126 sách ban đầu giữ nguyên mọi trường. Catalog hiện có 151 sách đang hoạt động và đủ 28 tựa thiết kế. CSV `docs/version-a-catalog-intake.csv` ghi ID, giá, tồn kho và nguồn frame của từng tựa. Dữ liệu tham chiếu cho 25 tựa cần xác nhận đúng ấn bản và nhập kho khi phát hành bán hàng.
- Kiểm thử lại toàn bộ 56 màn với tên, mô tả, giá, số trang, loại bìa, tồn kho mẫu Figma trong schema QA cô lập. Sửa nền giấy hai tông, khoảng cách và typography Quick View, nhãn hết hàng màu đỏ, số lượng bằng 0 và nút mua vô hiệu hóa. Đã build frontend thành công, chụp lại tất cả các khung sách; có thêm ảnh Quick View mobile.
- Webhook payOS được kiểm tra bằng SDK thật và HMAC với khóa QA ngẫu nhiên qua HTTP local. Kiểm tra chữ ký, số tiền, mã kết quả, loại tiền VND, dữ liệu sai cấu trúc, hai webhook hợp lệ đồng thời chỉ ghi nhận một lần, browser chuyển từ chờ sang thành công và thất bại. Không gọi API nhà cung cấp hoặc tạo giao dịch thật. Backend build thành công.
- Hồi quy 59 ca backend được chạy lại với `DATABASE_URL` trỏ tới schema migration riêng trên cụm PostgreSQL QA port 55432, độc lập DB preview. Lượt browser tổng hợp (bao gồm 28 chi tiết, 28 Quick View, 36 frame mở quà, tài khoản, đơn/checkout, 13 route biên tập và dashboard) đã đạt. Lượt đối chiếu chuyên biệt 56 frame sau chỉnh CSS và kiểm tra admin cũng đạt.
- Đã mở toàn bộ 28 tựa trên preview bằng Edge, kiểm tra HTTP detail, giá/tồn kho theo DB, ảnh bìa và 28 dialog tương ứng. 25 tựa tham chiếu có `is_purchasable=false`, số lượng 0 và không mua được. Chín route cửa hàng và ba combo cũng đạt; không tạo đơn trên preview. Ghi thêm 10 ảnh chi tiết/Quick View đại diện trên DB preview. Lượt kiểm tra artwork qua COD QA, biên nhận, thứ hạng bán chạy, hover và admin đạt.

### Kiểm tra độc lập và sửa lỗi · 24/12/2026

- Nghiệm thu độc lập kiểm tra toàn bộ diff, 249 ảnh Figma đã lưu (`compare.html`: 239 cặp độc lập + 10 frame dùng chung + 31 ảnh local bổ sung; 0 ảnh thiếu), 317 frame kiểm kê trên 3 page nguồn và đối chiếu 10 frame dùng chung. Ghi nhận giới hạn: phiên này không có kết nối Figma MCP trực tiếp; dịch vụ Docker Desktop (`com.docker.service`) đang dừng nên DB `bluebook_preview` (port 5433) và server preview (`127.0.0.1:5173`, `127.0.0.1:3000`) chưa chạy để đọc trực tiếp.
- Phát hiện và sửa 7 lỗi có bằng chứng: (1) thiếu khung fallback bìa sách trong màn Đánh giá (`AccountReviews`) cho sách ngoài 28 tựa Figma không có ảnh; (2) nút `+` trong `CartDrawer` thiếu kiểm tra `cartLineAvailability` với sách sắp mở bán/ngừng bán, đồng thời bổ sung fallback bìa cho `CartDrawer`, `CartPage`, `StoreDiscoveryDialog` và `EditorialHome`; (3) nhãn `Lưu sách` / `Lưu để đọc sau` không bấm được và tài khoản admin thấy chữ `Lưu sách` mồ côi trên chi tiết sách; (4) gạch chân cong và gạch kép ở tab điều hướng editorial đang chọn (`store-editorial.css`); (5) viền hộp chữ nhật mờ do nhân màu hai lần ở nắp/thân hộp quà Bluk (`rewards.css`); (6) định dạng số điện thoại chưa thống nhất ở checkout/chi tiết đơn/biên nhận; (7) khoảng trắng thừa trước ký hiệu `₫` ở `QuickBookView`. Lưu ảnh trước/sau `before-*.png` và `local-*.png` trong `.tmp/version-a/`.
- Chạy lại đầy đủ sau khi sửa trên cụm PostgreSQL QA cô lập (`.tmp/version-a/postgres-qa`, port 55432, cả `DATABASE_URL` và `TEST_DATABASE_URL` trỏ về QA, không dùng khóa payOS/SMTP thật): `backend` typecheck + full `npm run build` đạt; 156 ca backend/carrier đạt (59 hồi quy chính, 14 Bluk rewards, 24 shipping, 6 notifications, 21 campaigns, 5 password-reset, 13 mock-carrier, 14 shipping E2E); toàn bộ các chế độ Playwright đạt (tổng hợp + `BLUEBOOK_QA_BOOK_FRAMES`, `BLUEBOOK_QA_FOCUSED` + `BLUEBOOK_QA_GIFT_FRAMES` 36 frame quà, `BLUEBOOK_QA_ARTWORK`, `BLUEBOOK_QA_PAYOS_WEBHOOK`, `BLUEBOOK_QA_FINANCE_STATES`, `BLUEBOOK_QA_SMTP` qua STARTTLS nội bộ, `BLUEBOOK_QA_DESIGN_VISUALS` và 9 ca hồi quy lỗi/biên mới). Chi tiết đầy đủ ghi trong `docs/version-a-gemini-review-results.md`.

## 24/12/2026 ? C?n t? l? desktop

??i chi?u 30 m?n h?nh tr??c v? sau, th?m 4 popup v? 3 tr?ng th?i ??n h?ng t?i 1366, 1440 v? 1920 px. Xem [?nh desktop](../.tmp/version-a/desktop-review.html). Ki?m tra tr?n ngang ??t. Build frontend th?nh c?ng. Lu?ng QA hai s?ch ?p voucher, xem ??n v? t?i l?i tr?ng th?i ch? thanh to?n ??t.

T?ng k?ch th??c b?a trong gi?, checkout, danh m?c v? s?ch ?? l?u. C?n l?i c?t chi ti?t, gi?i h?n chi?u r?ng bi?u m?u, ch?nh khung th?nh vi?n, banner v? h?p qu?. Ch?p l?i combo v? s?ch ?? l?u sau khi s?a kho?ng c?ch b?a, n?n v? h?ng gi?. D? li?u QA c? ?t s?ch trong m?t s? danh m?c. Ch?a r? t?ng t?a v? m?i tr?ng th?i d? li?u trong l??t n?y.

## Local preview ranking demo

Preview database contains completed demo order #31 with note `BLUEBOOK_LOCAL_PREVIEW_RANKING_DEMO`, generating five ranked books. This synthetic order affects preview admin order and sales statistics. No stock was changed. Four of the books have zero stock.
