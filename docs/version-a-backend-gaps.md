# Đối chiếu nghiệp vụ Bluebook Version A

## Hiện trạng mới nhất

Các nghiệp vụ tài khoản, giỏ, COD, Bluk, voucher, đơn, vận đơn, đánh giá và quản trị đã được chạy kiểm thử trên DB QA. Luồng khôi phục mật khẩu đã chạy qua SMTP STARTTLS QA, luồng webhook payOS đã chạy qua SDK thật và HMAC trên localhost. Catalog preview hiện có 151 sách, đủ 28 tựa thiết kế, trong đó 25 tựa tham chiếu tồn kho 0. Còn cần điều kiện phát hành gồm dữ liệu bán hàng chính thức cho các tựa mới, SMTP bên ngoài và kiểm thử payOS theo ràng buộc không giao dịch thật; combo đã thống nhất dùng giá từng cuốn. Các bảng dưới đây là nhật ký nghiệp vụ theo từng giai đoạn.

| Màn hình | Dữ liệu và API hiện tại | Đã thực hiện / còn thiếu |
| --- | --- | --- |
| Đã lưu, thẻ sách, chi tiết, Quick View | Books list/detail/quotes cung cấp thông tin catalog, tồn kho và khả năng đặt mua | Bổ sung `GET /api/account/saved-books`, `PUT /api/account/saved-books/:bookId` và `DELETE /api/account/saved-books/:bookId`. ID người dùng lấy từ phiên đã xác thực. Khóa chính ghép ngăn lưu trùng. Sách ngừng bán còn hiển thị trong danh sách của người đã lưu và vẫn bỏ lưu được. |
| Khám phá, tìm kiếm, danh mục | `GET /api/books` có tìm kiếm theo tên/tác giả, category và phân trang. `GET /api/categories` trả danh mục hiện có | Đã thêm `belowPrice` và `sort` với thứ tự mới nhất, theo số lượng trong đơn hoàn thành và theo giá. Catalogue giữ tiêu chí trong URL. Còn thiếu danh mục con và mô hình bộ sưu tập, combo. Cần thống nhất đơn vị bán và quy tắc giảm giá combo trước khi áp dụng vào giỏ. |
| Chi tiết và sách sắp bán | Books detail/related, reviews, trạng thái phát hành và thông báo nhắc mở bán | Quick View dùng giá, tác giả, bìa và tồn kho catalog. Cần rà trường ISBN, nhà xuất bản, năm xuất bản, giá khuyến mãi hiệu lực và chính sách nhận thông báo nhập lại đối với sách đã mở bán. |
| Xác thực | Login, register, Google, me, logout và đổi mật khẩu đã đăng nhập | Chưa có quy trình gửi email đặt lại mật khẩu. Cần cấu hình nhà cung cấp email và hoàn thiện phát hành token một lần, hết hạn, giới hạn tần suất và giao diện đặt lại. |
| Hồ sơ / thông tin nhận hàng | Account profile, cập nhật tên, avatar. Addresses CRUD lưu điện thoại người nhận | Hai frame `2073:10063` và `2073:11208` cho thấy trường điện thoại trong hồ sơ chỉnh sửa được độc lập với địa chỉ. API hồ sơ đọc và cập nhật `phone`, sử dụng cột nullable `profile_phone`. Nếu request cũ chỉ có tên, cột điện thoại được giữ nguyên. Địa chỉ mặc định lấy từ API sổ địa chỉ. |
| Sổ địa chỉ và chọn khi mua | Addresses CRUD, đặt mặc định và checkout theo ID địa chỉ thuộc tài khoản | Form sổ địa chỉ lưu địa chỉ đầy đủ từ ô nhập theo Figma. Khi hậu tố hành chính cũ còn nguyên, phường, quận và tỉnh đã lưu được giữ theo từng trường. Form thêm trong checkout tiếp tục dùng danh mục hành chính. Phân trang sổ địa chỉ dùng danh sách API hiện có. |
| Thành viên | `GET /api/vip/me` trả hạng và chi tiêu; promotions/orders dùng quyền lợi VIP | Cần kiểm thử bốn mức chi tiêu mẫu trên schema QA và đối chiếu tier/chiết khấu quy định với cấu hình live trước khi duyệt UI. |
| Voucher | Account saved/used, Promotions discovery, Orders voucher-candidates và pricing quote | Cần rà đầy đủ dữ liệu lý do không áp dụng, tổng tiết kiệm thực, đơn liên quan và các trạng thái đã hết lượt, hết hạn, bị vô hiệu. |
| Giỏ và checkout | Giỏ local theo user; Books quotes; Orders pricing, checkout, COD; PayOS; Bluk quote/reserve | Receipt dùng `cash_payable`, trạng thái thanh toán và trạng thái Bluk từ đơn đã lưu. Luồng thành công trừ đúng số lượng đã mua khỏi giỏ hiện tại và giữ sản phẩm không được chọn. API hiện dùng `useBluk` boolean cho quy tắc tự dùng tối đa đến số tiền trước Bluk. Đợt này chưa thay đổi schema hoặc hợp đồng giá. |
| Đơn và vận đơn | Orders, status history, cancellation requests, shipping projection | Đối chiếu từng trạng thái vận đơn Page 03 và điều kiện hủy với domain hiện tại. Kiểm tra lỗi nguồn carrier riêng với trạng thái đơn. |
| Hoàn tiền và rút tiền | Refund wallet, bank accounts, withdrawal requests, ledger | Rà từng trạng thái đang xử lý, bị từ chối và liên kết đến đơn. Dùng giao dịch QA cô lập để nghiệm thu. |
| Đánh giá | Reviews state/create/update, quyền đánh giá từ đơn hoàn thành và giới hạn chỉnh sửa | Cần kiểm tra UI chọn từng cuốn trong đơn dài, trạng thái chỉ xem, hết lượt sửa và thao tác thất bại. |
| Thông báo | Notifications, số chưa đọc, đánh dấu đọc, nhắc sách ra mắt | `GET /api/notifications?unread=true` lọc và phân trang chưa đọc trên server theo tài khoản. Số chưa đọc tổng vẫn dùng để đồng bộ badge bất kể tab đang xem. |
| Bluk | Rewards overview, chu kỳ điểm danh, mở hộp, ledger và xác nhận kết quả server | Đã đưa sprite sáu hộp, trạng thái chọn và nhận thưởng vào UI. Overview trả `maxRewardAmount` từ cấu hình phần thưởng để hiển thị mức tối đa. Cần nghiệm thu thêm các trạng thái tạm dừng, mất mạng và vòng đời chiến dịch trong browser. |

## Migration

`version_a_saved_books` thêm bảng `user_saved_books` và chỉ mục theo book ID. Hai khóa ngoại dọn bản ghi liên kết khi bản ghi cha được xóa. Nest áp dụng migration trong giao dịch khi khởi động, theo cơ chế `schema_migrations` hiện có. Tích hợp QA dùng schema dùng một lần. Cấu hình ứng dụng và dữ liệu khách hàng trong schema hiện tại chưa được dùng để thử mutation.

`version_a_profile_phone` thêm trường `users.profile_phone` nullable. Hồ sơ cũ hiển thị trạng thái chưa cập nhật cho đến khi chủ tài khoản lưu số.

## Cập nhật nghiệp vụ 23/12/2026

| Nhóm | Kết quả hiện tại và phần còn thiếu |
| --- | --- |
| Sách | API cập nhật/đọc metadata xuất bản nullable, giữ giá/tồn kho và dữ liệu thật. Cần dữ liệu xuất bản/ISBN thực cho các cuốn chưa có thông tin; chưa có giá so sánh/khuyến mãi cấp sách độc lập và nhắc nhập lại. |
| Khám phá và combo | Các trang biên tập truy vấn catalog thật; mới/bán chạy theo API. Cần taxonomy cấp con, bộ sưu tập do quản trị cấu hình, giá giảm và tồn kho combo nếu bán theo mã combo. |
| Thành viên và bảo mật | UI bốn hạng dùng chi tiêu thực; đổi mật khẩu qua API. Khôi phục mật khẩu qua email còn thiếu provider, token một lần và endpoint đặt lại. |
| Voucher | Ví phân trang, điều kiện, tiết kiệm theo giá trị đã dùng, liên kết đơn; checkout nhận ứng viên và quote thực. Cần rà thêm trạng thái promotion bị tắt/hết lượt trên dữ liệu đa dạng. |
| Hoàn tiền | Kết nối ví, tài khoản ngân hàng và yêu cầu rút. Đã thử thêm tài khoản và gửi yêu cầu trong schema QA; không chuyển tiền. Cần nghiệm thu trạng thái xử lý/từ chối và đối chiếu lịch sử với nhiều giao dịch. |
| Đơn, đánh giá, vận đơn | Danh sách khách đọc trạng thái shipment từ DB; API quyền sở hữu và vòng đời carrier đã qua suite shipping. Đánh giá từng sách trong đơn hoàn thành, chỉnh sửa một lần theo API. Cần hoàn tất đối chiếu hình ảnh tất cả trạng thái carrier, lỗi tải và hủy. |
| Bluk | 14 test rewards đạt; xác nhận số dư, điểm danh, chọn hộp, idempotency, đồng thời, phân trang và rollover theo ngày Việt Nam. Cần đối chiếu trạng thái animation, sự kiện hết hạn và lỗi trong browser. |
| PayOS | Cấu hình local hiện chưa xác nhận có sandbox riêng. Kiểm thử hợp đồng với giao dịch mô phỏng trong QA. Chưa kiểm thử kết nối provider sandbox và không thực hiện giao dịch tài chính thật. |

## Cập nhật sau khi khôi phục Figma MCP

- Chủ dự án xác nhận duy trì giá combo theo giá từng cuốn cho đến khi cấu hình khuyến mãi combo. Checkout tiếp tục tính tiền theo catalog thật; giá ưu đãi mẫu trong Figma chưa được kích hoạt.
- Migration `version_a_category_hierarchy` bổ sung danh mục cha/con và khai báo taxonomy từ Figma. Không di chuyển bản ghi sách sang danh mục khác. Các danh mục cũ có nhóm cha tương ứng giữ ID; bộ lọc nhóm cha trả cả sách trong danh mục con đang hoạt động. Cần bổ sung phân loại chi tiết cho sách thực tế chưa được gắn đúng danh mục con.
- Migration `version_a_password_recovery` và API `/api/auth/password-reset/request`, `/api/auth/password-reset/complete` hỗ trợ token băm một lần, hạn 30 phút, giới hạn yêu cầu, SMTP TLS và hủy hiệu lực phiên cũ sau khi đổi mật khẩu. Người dùng Google/quản trị không dùng luồng khôi phục khách hàng. Kiểm thử PostgreSQL dùng transport thu nhận email cô lập đạt 5 ca; môi trường local chưa có SMTP thực nên API trả 503 khi yêu cầu gửi.
- Chi tiết đơn hàng dùng dữ liệu carrier, timeline và trạng thái thanh toán thực. API đơn bổ sung trường `author` của sách hiện có. Các bản ghi cũ thiếu tác giả vẫn hiển thị được. Màn chuẩn bị, đang vận chuyển, giao hàng, đã hoàn, đã hủy và lỗi tải có bố cục theo Figma.

## Kết quả kiểm thử bổ sung

- Nhắc mở bán đã được kiểm tra đăng ký, hủy đăng ký, đồng bộ giữa các thẻ và chuyển đúng sang trạng thái bán khi đến thời điểm mở bán. Không có dữ liệu giả thành công trên trang thật.
- Ví voucher đã kiểm tra mã sai, lưu/bỏ/lưu lại, phân trang, điều kiện và áp dụng thực trong checkout COD. Các cấu hình ưu đãi cụ thể của chiến dịch lấy từ dữ liệu promotion.
- Ba đơn payOS ở trạng thái đã trả được tạo riêng trong schema QA. API yêu cầu hủy và duyệt hủy đã tạo đúng ba giao dịch hoàn tiền nội bộ, tổng số dư bằng tổng tiền thanh toán lưu trong fixture, lịch sử phân trang 2 giao dịch. Không có luồng chuyển tiền thật.
- Phần còn cần cấu hình ngoài gồm SMTP TLS để gửi email khôi phục thực, payOS sandbox để kiểm thử provider, dữ liệu ISBN/xuất bản và phân loại sách thực, quy tắc combo khi có khuyến mãi, cấu hình bộ sưu tập và ưu đãi theo sách. Khả năng kiểm tra provider không ảnh hưởng luồng COD hoặc Bluk đã nghiệm thu.

## Kiểm toán DB preview và môi trường cung cấp dịch vụ

- Đã chạy qua SMTP STARTTLS trên loopback với chứng chỉ QA, mailbox nhận email, reset bằng liên kết thật trong email, đăng nhập với mật khẩu mới, thu hồi phiên cũ và từ chối token đã dùng. Cấu hình SMTP gửi email người dùng thật vẫn cần được cung cấp cho môi trường phát hành.
- Theo [tài liệu chính thức của payOS](https://payos.vn/docs/moi-truong-test/), payOS hiện vận hành API sản xuất và không có môi trường sandbox/staging riêng. `.env` gốc có các khóa payOS nhưng môi trường preview không được xác nhận là kênh kiểm thử độc lập. Vì chủ dự án cấm giao dịch tài chính thực, chỉ suite payment hợp đồng và dữ liệu QA được chạy. Không tạo payment link trên provider trong phiên nghiệm thu này.
- DB `bluebook_preview` thực có 126 sách đang hoạt động, 120 sách có URL bìa, 6 sách chưa được gắn ảnh. Cả 126 sách có mô tả. Các trường `publication_language`, `publication_pages`, `publication_format` mới đều trống. Không thấy giá trị số trang, hình thức bìa hoặc ISBN có cấu trúc trong mô tả hiện có. Cần thông tin đúng ấn bản của catalog để điền các trường này.
- Sau migration `version_a_legacy_category_parents`, tổng sách theo nhóm cha là Văn học 31, Tâm lý & kỹ năng 26, Kinh tế & kinh doanh 13, Khoa học & tri thức 28, Thiếu nhi 20, Đời sống & nghệ thuật 8, Giáo dục & ngoại ngữ 0. Không thay đổi giá/stock hay chuyển ID sách. Preview chưa có doanh số đơn hoàn tất cho xếp hạng bán chạy; UI hiển thị lời giải thích và sách mới thật.
- Danh sách 28 title/author/artwork đã đối chiếu trong `integration-tests/version-a-book-frames.json`. Preview hiện trùng tên ba tựa Cây cam ngọt của tôi, Một thoáng ta rực rỡ ở nhân gian và Vũ trụ. 25 tựa còn lại chưa có bản ghi catalog hoạt động.

  - Văn học và tâm lý: Thư viện nửa đêm, Điều kỳ diệu của tiệm tạp hóa Namiya, Rừng Na Uy, Nhà giả kim, Bước chậm lại giữa thế gian vội vã, Tư duy nhanh và chậm, Tuổi trẻ đáng giá bao nhiêu, Thay đổi tí hon, hiệu quả bất ngờ, Dám bị ghét.
  - Kinh doanh và học tập: Tâm lý học về tiền, Từ tốt đến vĩ đại, Tiếp thị 5.0, Khởi nghiệp tinh gọn, Tôi tự học, English Grammar in Use, Học cách học.
  - Tri thức và văn hóa: Sapiens — Lược sử loài người, Ngàn năm áo mũ, Những tù nhân của địa lý.
  - Thiếu nhi và nghệ thuật: Hoàng tử bé, Chuyện con mèo dạy hải âu bay, Chú sâu háu ăn, Miếng ngon Hà Nội, Những cách thấy, Nghệ thuật bài trí của người Nhật.

  Bản ghi bán hàng cần đúng ấn bản, giá và tồn kho được cung cấp bởi Bluebook. Artwork tham chiếu và fixture hình ảnh đã có trong workspace để sử dụng khi catalog bổ sung tựa tương ứng.

## Cập nhật catalog và kiểm thử sau quyết định của chủ dự án

- Chủ dự án giao lựa chọn phương án bổ sung catalog preview. Đã nhập đủ 25 tựa còn thiếu bằng nghiệp vụ tạo sách/tác giả hiện có, với giá và metadata tham chiếu Figma, tồn kho 0. Tổng 151 sách đang hoạt động; cả 126 bản ghi cũ giữ nguyên. Tất cả 28 tựa thiết kế hiện có ID thật trong DB local. Chi tiết nguồn và trạng thái từng tựa nằm trong `version-a-catalog-intake.csv`. Khi mở bán, cần xác nhận giá và ấn bản tham chiếu, nhập tồn kho thật. Ba tựa đã tồn tại giữ nguyên giá, tồn kho và trường xuất bản của DB.
- Đã bổ sung xác thực cấu trúc dữ liệu có chữ ký của webhook payOS sau bước xác minh bằng SDK. Test HTTP QA sử dụng HMAC thật, từ chối dữ liệu sửa đổi, mã kết quả thiếu, số tiền sai, loại tiền khác VND, callback trùng chỉ ghi nhận một lần, và kiểm tra UI kết quả. Điều kiện còn thiếu là kiểm thử giao tiếp trực tiếp với payOS theo giới hạn không phát sinh giao dịch tài chính thật. Nhà cung cấp hiện không có sandbox riêng.
- SMTP STARTTLS đã nghiệm thu trên mailbox QA, cần cung cấp SMTP nhà phát hành để gửi email cho khách hàng thực. Giá combo tiếp tục tính theo từng cuốn như quyết định trước. Các combo có thành viên hết hàng tắt nút mua bộ; tựa có sẵn vẫn mua riêng theo giá catalog.

## Xác minh độc lập ngày 24/12/2026

- Xác minh biến môi trường (chỉ đọc tên biến và trạng thái): `.env` gốc có `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` (không dùng cho test); `backend/.env` thiếu toàn bộ biến SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `PASSWORD_RESET_BASE_URL`) và `GOOGLE_CLIENT_ID` đang rỗng.
- Toàn bộ 156 ca kiểm thử backend & carrier và các lượt HTTP/Playwright (bao gồm webhook payOS ký HMAC bằng khóa QA ngẫu nhiên và SMTP STARTTLS loopback) đều chạy đạt trên PostgreSQL QA cô lập (port 55432), không ghi vào `bluebook_preview` và không tạo giao dịch thật.
- Sửa thêm lỗ hổng client-side ở `CartDrawer` (khóa nút tăng số lượng khi sản phẩm không còn `available`), nhãn lưu sách (`SaveBookButton`/`BookDetail`/`QuickBookView`) và quyền hiển thị admin trên `BookDetail`. Điều kiện phát hành còn thiếu vẫn giữ nguyên: xác nhận giá/ấn bản & tồn kho thật cho 25 tựa mới, cấu hình SMTP gửi khách hàng, Google OAuth Client ID (nếu dùng đăng nhập Google) và kiểm thử trực tiếp cổng payOS khi có tài khoản/kênh phù hợp. Chi tiết xem `docs/version-a-gemini-review-results.md`.
