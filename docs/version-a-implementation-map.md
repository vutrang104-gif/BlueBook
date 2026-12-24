# Bảng đối chiếu Bluebook Version A

Nguồn triển khai và nghiệm thu là file Figma hiện tại `NryaShitPnpq9WYZKLnJkw` đã được chủ dự án xác nhận. Metadata xác minh danh mục frame. Ảnh, thông số và prototype của node tương ứng là căn cứ cho thay đổi thị giác.

Kết quả mới nhất gồm 249 ảnh tham chiếu có ảnh local tương ứng, đủ 56 màn sách trên QA và trên DB preview. Catalog preview có 151 sách, bao gồm 25 tựa tham chiếu Figma chưa nhập kho. Xem các cập nhật cuối tài liệu và `version-a-progress.md` để phân biệt các mục thiếu ở giai đoạn ban đầu với kết quả hiện tại.

## Nhóm giao diện và source local

| Nhóm / node đại diện | Route và component hiện tại | API và khả năng hiện tại | Khoảng cách, asset và cách triển khai |
| --- | --- | --- | --- |
| Điều hướng, menu `2:178`, `2:9`, `19:833` | `SiteLayout`, `SiteHeader`, `EditorialFooter`, `StoreDiscoveryDialog` | Tìm qua `/books?q=`; phiên từ auth, giỏ local, danh mục, thông báo, số dư Bluk | Header hai hàng có menu danh mục và overlay tìm kiếm dùng dữ liệu thật. Header Tài khoản, Bluk và tiến độ mua hàng có các biến thể riêng. Còn danh mục con theo taxonomy. |
| Trang chủ `2:176` | `/`, `HomePage`, `EditorialHome` | Books, recommendations, promotions, campaigns | Có hero cuối tuần, ba banner, hai thẻ bên phải, Sách mới, Bán chạy, Tâm điểm, Gợi ý, bộ sưu tập, các cặp sách và giới thiệu. Giá và tác giả lấy từ catalog. Luồng chiến dịch và voucher tiếp tục dùng nghiệp vụ hiện có. |
| Khám phá, đọc nhẹ, catalog và tìm `4:155`, `4:188`, `4:221`, `4:353`, `19:833` | `/books`, `BooksPage` và `StoreDiscoveryDialog` | `GET /api/books` có q, category, belowPrice, sort, page, limit | Catalog có sidebar và overlay tìm kiếm cùng giữ bộ lọc trong URL. Còn các view khám phá, danh mục chuyên biệt, bộ sưu tập và combo. |
| Danh mục `40:1995`…`40:2529` | `/books?category=…`, `BooksPage` | Books, categories | API danh mục đang theo slug. Cần đối chiếu danh mục con với catalog và xuất minh họa riêng. |
| Sách mới, bán chạy, combo, giới thiệu `40:1725`, `40:1788`, `40:1877`, `40:1942` | `/books?sort=newest`, `/books?sort=bestselling`, `/#combos`, `/#about` | Thứ tự từ server theo ngày tạo và số lượng trong đơn hoàn thành | Cặp sách dùng bìa minh họa Figma và link tìm từng cuốn. Còn quy tắc mua combo, màn chuyên biệt và trang About. |
| Chi tiết và xem nhanh `4:254`, `4:426` và biến thể | `/books/:id`, `BookDetail`; Quick View là overlay trên thẻ sách | Books detail, related, reviews, release reminder, giỏ | Đã thêm Quick View động và đồng bộ Đã lưu. Còn cần palette riêng theo từng sách, ảnh nền từ từng frame, metadata xuất bản và đối chiếu đủ 28 biến thể. |
| Đã lưu `4:287` | `/saved`, `SavedBooksPage`, `BookCard` | API `/api/account/saved-books` mới | Đã nối tải/lưu/bỏ lưu và chuyển vào giỏ qua Quick View. Dùng icon tim Figma, bìa catalog và header/footer Version A dùng chung với Trang chủ. |
| Xác thực `134:3141`, `134:3229`, `134:3298`, `134:3343` | `LoginModal` overlay | Auth login/register/google/me/logout | Có đăng nhập và đăng ký. Thiếu gửi email đặt lại mật khẩu. Tham chiếu riêng từng biến thể lỗi, đang xử lý và menu tài khoản. |
| Giỏ `4:320`, `2022:6965`, `2023:7656` | `/cart`, `CartPage`, `CartDrawer` | `/api/books/quotes`, `StoreContext` | Đã chuyển giỏ đầy đủ, giỏ nhanh và giỏ trống. Có chọn/bỏ chọn, thay đổi số lượng, xác nhận xóa trong giỏ đầy đủ và thông báo lỗi tồn kho. Giỏ trống dùng gợi ý catalog thật. |
| Checkout và kết quả `2098:12377`, `2098:12697`, `2098:10498`, `66:2696` | `/checkout`, `/payment/return`, `/payment/cancel`, `/order/success` | Orders quote/checkout, addresses, promotions, payments, rewards | Có tiến độ ba bước, popup chọn địa chỉ theo frame `2003:7214`, ghi chú, phương thức thanh toán, voucher, Bluk, biên nhận và kiểm tra trạng thái. Giá và giao dịch do backend xác nhận. Còn popup voucher và kiểm thử kết nối PayOS bên ngoài. |
| Hồ sơ và bảo mật `2073:10063`, `2073:11208`, `2073:10206` | `/account/profile`, `/account/profile?edit=1`, `/account/security`, `AccountLayout` | Profile/patch/avatar/change-password, addresses, VIP | Đã làm sidebar, logo, nhành cam, dữ liệu hạng VIP, thông tin cá nhân và form chỉnh sửa điện thoại riêng. Nội dung trang Bảo mật còn cần chuyển theo frame. |
| Sổ địa chỉ `2072:10492`, `2072:11037`, `2072:11525`, `2073:10779`, `2073:10925`, `2073:11071`, `2074:10736` | `/account/addresses`, `AddressesPage` | CRUD và địa chỉ mặc định | Có danh sách hai cột, chia bốn địa chỉ mỗi trang ở frontend, màn trống và một địa chỉ, form thêm/sửa, xác nhận xóa và thao tác đổi mặc định. Dùng minh họa và icon đã xuất từ Figma. |
| Hạng thành viên `2071:10058`, `2071:10252`, `2071:10445`, `2071:10651` | `/account/membership`, `MembershipPage` | `GET /api/vip/me` | Có backend VIP. Cần xác minh ngưỡng/quyền lợi theo cấu hình và xuất bốn Ex libris. |
| Voucher `2072:10621`, `2072:11620` | `/account/vouchers`, `VouchersPage`, `VoucherCard` | Account vouchers và used; orders voucher-candidates | Dùng ticket Page 06, phân trang/state và dùng liên kết đơn, số tiền thực khi response có. |
| Hoàn tiền `2072:10818`, `2072:11745`, `2073:11346` | `/account/refunds`, `RefundsPage` | Refund wallet, bank accounts, withdrawals | Dùng số dư server. Cần đối chiếu thẻ ví, tài khoản nhận, xác nhận và lịch sử chuyển trạng thái. |
| Đơn và vận đơn `2073:10481`, `2073:10629`, `2100:11786`, `2100:12351` | `/orders`, `OrdersPage`, chi tiết và vận đơn trong luồng | Orders, cancellation requests, `GET /api/orders/:id/shipping` | Đối chiếu ánh xạ từng trạng thái shipment với backend và UI lỗi vận đơn. |
| Đánh giá `2072:10937`, `2072:11864`, `2073:11720` | `OrdersPage`, `Reviews`, chi tiết sách | Reviews create/update/state; giới hạn sửa | Cần bố cục chọn đầu sách, read-only, feedback và layout đơn dài. |
| Thông báo `2097:11792`, `2098:12838`, `2080:10722` | `/notifications`, `NotificationBell`, `NotificationsPage` | Notifications list/unread/mark/read/release reminders | Có popup ba tin, danh sách năm tin mỗi trang, bộ lọc chưa đọc, badge, đọc tất cả và liên kết theo thông báo thực. Hiện dùng biểu tượng sách chung cho sự kiện mở bán. |
| Bluk `2120:10060`, `2121:10070`, `2123:10057`, `2123:10172`, `2123:10287` | `/rewards`, `/rewards?view=history`, `/rewards?view=rules`, `RewardsPage` | Rewards, check-in, hộp quà, ledger, giá trị thưởng tối đa | Đã dùng nền kem, điểm danh ngang, banner đào và sáu hộp từ sprite có lớp thân và nắp. Nhận thưởng sau phản hồi server. Lịch sử có tải thêm. Cần nghiệm thu các biến thể lỗi mạng và sự kiện tạm dừng. |
| Quản trị | `/admin/*`, `AdminApp` | Admin, inventory, campaigns, reporting và module nghiệp vụ | Các thay đổi CSS mới có selector gắn với chức năng cửa hàng. Kiểm tra đăng nhập, phân quyền và smoke dashboard. |

## Kiểm kê frame theo metadata

### Cập nhật route và component giai đoạn 23/12/2026

| Nhóm thiết kế | Source hiện tại | Trạng thái nghiệm thu |
| --- | --- | --- |
| 28 chi tiết, 28 Quick View | `BookDetail`, `BookArtwork`, `QuickBookView`, `bookPresentation.ts` | Đủ bộ artwork và ảnh tham chiếu từ MCP. Danh sách 28 cuốn dùng chung với fixture QA; tiếp tục rà soát dữ liệu và sai khác kích thước. |
| Khám phá, cuối tuần, mới, bán chạy, combo, giới thiệu, thư | `/discover`, `/collections/weekend`, `/new`, `/bestselling`, `/combos`, `/about`, `StoreEditorialPage` | Đã có route và dữ liệu catalog theo luồng thực. Quy tắc combo giảm giá chờ nghiệp vụ. |
| Bảy danh mục | `/category/:categorySlug`, `StoreEditorialPage`, `storeEditorialData.ts` | Nội dung theo tuyển chọn của thiết kế, tìm sách từ API. Taxonomy cấp con còn thiếu. |
| Thành viên, bảo mật | `/account/membership`, `/account/security`, `MembershipPage`, `SecurityPage` | Bốn artwork và biểu mẫu đổi mật khẩu, trạng thái Google. |
| Voucher, hoàn tiền | `/account/vouchers`, `/account/refunds`, `VouchersPage`, `RefundsPage`, `VoucherCard`, checkout picker | Đã nối API thẻ/ví/điều kiện, phân trang, tài khoản nhận tiền và yêu cầu rút. |
| Đơn và đánh giá | `/orders?orderId=…`, `OrdersPage`, `OrderDetailView`, `AccountReviews` | Có bảng đơn, chi tiết, carrier và đánh giá từng cuốn. Cần ảnh từng trạng thái vận đơn. |
| Xác thực | `LoginModal` | Login/register và màn yêu cầu khôi phục. Mail khôi phục cần backend. |

Ảnh chụp Figma và local nằm trong `.tmp/version-a/compare.html`. Các frame bên dưới là danh mục nguồn; một frame có tên trong danh mục chưa đồng nghĩa đã nghiệm thu ảnh và nghiệp vụ của frame đó.

### Page 01


#### 01A • Trang chủ và khám phá (`193:3007`)

- `2:176` A   /   Bluebook • Trang chủ
- `4:155` D01 · Khám phá
- `4:188` D02 · Đọc nhẹ cuối tuần
- `4:221` C02 · Tất cả sách
- `4:353` C02 · Dưới 120.000₫
- `40:1725` 30 / Sách mới
- `40:1788` 30 / Bán chạy
- `40:1877` 30 / Combo sách
- `40:1942` 32 / Về Bluebook

#### 01B • Menu, tìm kiếm và popup (`193:3008`)

- `2:9` A/Danh mục
- `2:134` A / CB01
- `2:148` A / CB02
- `2:162` A / CB03
- `19:833` 29 / Tìm và lọc
- `39:1723` 30 / Lời nhắn

#### 02 • Danh mục (`193:3009`)

- `40:1995` 30 / Văn học
- `40:2106` 30 / Tâm lý & kỹ năng
- `40:2205` 30 / Kinh tế & kinh doanh
- `40:2292` 30 / Giáo dục & ngoại ngữ
- `40:2367` 30 / Khoa học & tri thức
- `40:2454` 30 / Thiếu nhi
- `40:2529` 30 / Đời sống & nghệ thuật

#### 05 • Giỏ hàng, đặt hàng và đã lưu (`193:3010`)

- `4:287` W01 · Đã lưu
- `4:320` B01 · Giỏ hàng
- `66:2694` 31 / CK01 · Đặt hàng / Thông tin trống
- `66:2695` 31 / CK01 · Đặt hàng / Đã điền
- `66:2696` 31 / CK02 · Đặt hàng thành công

#### 06 • Popup xác thực (`193:3011`)

- `134:3141` R38 / Đăng nhập
- `134:3171` R38 / Đăng nhập · Đã điền
- `134:3200` R38 / Đăng nhập · Hiện
- `134:3229` R38 / Đăng ký
- `134:3264` R38 / Đăng ký · Đã điền
- `134:3298` R38 / Quên mật khẩu?
- `134:3321` R38 / Quên mật khẩu? · Đã điền
- `134:3343` R38 / Đã gửi hướng dẫn
- `134:3358` R37 / Menu tài khoản
- `134:3383` R38 / Đăng nhập · Lỗi
- `134:3404` R38 / Đăng ký · Lỗi
- `134:3430` R38 / Đăng ký · Hiện

#### 07 • Luồng cửa hàng → tài khoản  ·  Giao diện chính ở page 02 (`193:3012`)

- `143:3130` R38 / Thông tin cá nhân
- `143:3131` R38 / Chỉnh sửa
- `143:3132` R38 / Chỉnh sửa · Mẫu
- `143:3133` R38 / Đơn hàng của tôi
- `143:3134` R38 / Chưa có đơn
- `143:3135` R38 / Chi tiết đơn
- `234:4539` R44 / Chi tiết đơn BB-3092
- `234:4703` R44 / Chi tiết đơn BB-3071

#### 03 • Chi tiết (28 sách) (`193:3013`)

- `4:254` P01 · Cây cam ngọt của tôi
- `36:889` P01 / BB2
- `36:1008` P01 / BB3
- `36:1098` P01 / BB4
- `36:1316` P01 / BB5
- `36:1406` P01 / BB6
- `36:1496` P01 / BB7
- `36:1586` P01 / BB8
- `36:1676` P01 / BB9
- `36:1766` P01 / BB10
- `36:1856` P01 / BB11
- `36:1946` P01 / BB12
- `36:2036` P01 / BB13
- `36:2126` P01 / BB14
- `36:2216` P01 / BB15
- `36:2306` P01 / BB16
- `37:1277` P01 / BB17
- `37:1367` P01 / BB18
- `37:1457` P01 / BB19
- `37:1547` P01 / BB20
- `37:1637` P01 / BB21
- `37:1727` P01 / BB22
- `37:1817` P01 / BB23
- `37:1907` P01 / BB24
- `37:1997` P01 / BB25
- `37:2087` P01 / BB26
- `37:2177` P01 / BB27
- `37:2267` P01 / BB28

#### 04 • Xem nhanh (28 sách) (`193:3014`)

- `4:426` Quick / 1
- `4:440` Quick / 2
- `4:454` Quick / 3
- `4:468` Quick / 4
- `4:482` Quick / 5
- `4:496` Quick / 6
- `4:510` Quick / 7
- `4:524` Quick / 8
- `4:538` Quick / 9
- `4:552` Quick / 10
- `4:566` Quick / 11
- `4:580` Quick / 12
- `4:594` Quick / 13
- `4:608` Quick / 14
- `4:622` Quick / 15
- `4:636` Quick / 16
- `4:650` Quick / 17
- `4:664` Quick / 18
- `4:678` Quick / 19
- `4:692` Quick / 20
- `4:706` Quick / 21
- `4:720` Quick / 22
- `4:734` Quick / 23
- `4:748` Quick / 24
- `4:762` Quick / 25
- `4:776` Quick / 26
- `4:790` Quick / 27
- `4:804` Quick / 28

#### 08 • Component dùng chung (`193:3015`)

- `2:90` A/Carousel

#### 09 • Thành phần thẻ bạn đọc (`193:3016`)


#### 10 • Trạng thái tài khoản trong luồng mua  ·  Giao diện chính ở page 02 (`2002:4740`)

- `2002:4741` V2 A01 / Sổ địa chỉ
- `2002:4905` V2 A02 / Thêm địa chỉ
- `2002:5077` V2 A03 / Địa chỉ trống
- `2002:5218` V2 A04 / Chỉnh sửa địa chỉ
- `2002:5390` V2 A05 / Hạng thành viên
- `2002:5540` V2 A06 / Ví voucher
- `2002:5702` V2 A07 / Voucher trống
- `2002:5850` V2 A08 / Chi tiết voucher
- `2002:5996` V2 A09 / Ví hoàn tiền
- `2002:6146` V2 A10 / Tài khoản ngân hàng
- `2002:6292` V2 A11 / Thêm tài khoản ngân hàng
- `2002:6450` V2 A12 / Rút tiền
- `2002:6604` V2 A13 / Lịch sử rút tiền
- `2002:6761` V2 A14 / Bảo mật
- `2002:6915` V2 A15 / Đổi mật khẩu thành công

#### 11 • Đặt hàng, payOS & đánh giá  ·  Thanh toán Bluk ở page 03 (`2002:7056`)

- `2002:7057` V2 C01 / Đặt hàng · địa chỉ, voucher, payOS
- `2002:7280` V2 C02 / Đang xác nhận thanh toán
- `2002:7438` V2 C03 / Thanh toán thành công
- `2002:7596` V2 C04 / Hủy hoặc hết hạn
- `2002:7754` V2 O01 / Yêu cầu hủy đơn
- `2002:7903` V2 O02 / Đơn đã hủy
- `2002:8047` V2 O03 / Đánh giá sách
- `2002:8195` V2 O04 / Đã đánh giá
- `2002:8338` V2 P01 / Chi tiết sách · số lượng, mua ngay, đánh giá
- `2003:7214` V2 C05 / Chọn địa chỉ nhận hàng
- `2003:7394` V2 C06 / Chọn voucher · đủ điều kiện
- `2003:7576` V2 C07 / Đặt hàng · voucher đã áp dụng
- `2003:7768` V2 C08 / Đặt hàng · chọn payOS

#### 12 • V2 / Trạng thái bổ sung (`2004:6377`)

- `2004:6378` V2 A16 / Thay ảnh đại diện
- `2004:6547` V2 A17 / Bảo mật Google
- `2004:6706` V2 A18 / Xóa địa chỉ
- `2004:6873` V2 A19 / Voucher không hợp lệ
- `2005:6661` V2 D02 / Tất cả sách · Trang 2
- `2005:6832` V2 D03 / Không tải được danh mục
- `2005:7625` V2 O / Đang xử lý
- `2005:7809` V2 O / Hoàn thành
- `2005:7993` V2 O / Không thành công

#### 13 • V2 / Bổ sung luồng nghiệp vụ (`2022:6964`)

- `2022:6965` V2 B02 / Giỏ hàng trống
- `2022:7060` V2 B03 / Giỏ hàng · Tồn kho thay đổi
- `2022:7193` V2 B04 / Giỏ hàng · Không xác minh được tồn kho
- `2022:7327` V2 D04 / Không tìm thấy sách
- `2022:7548` V2 P02 / Sách không còn khả dụng
- `2022:7627` V2 X01 / Đăng nhập để tiếp tục
- `2022:7706` V2 A20 / Ví hoàn tiền · Số dư trống
- `2022:7838` V2 A21 / Xác nhận xóa tài khoản ngân hàng
- `2022:7900` V2 O05 / Xác nhận hủy đơn đang chờ
- `2022:7987` V2 O06 / Xem đánh giá · Hết lượt chỉnh sửa
- `2023:7656` V2 B05 / Giỏ hàng nhanh · Đã thêm sách
- `2023:7761` V2 C09 / Thanh toán · Chưa có sách
- `2023:7840` V2 C10 / Mã voucher không hợp lệ
- `2038:7837` V2 B01 / Giỏ hàng · Đã đăng nhập
- `2053:8649` V2+ / payOS • BLUEBOOK10
- `2053:8873` V2+ / Đã nhận đơn • 237.000₫
- `2053:9498` V2+ / Đã nhận đơn • 213.300₫
- `2053:9834` V2+ / Đã thanh toán • 213.300₫
- `2053:10059` V2+ / Xác nhận • 213.300₫
- `2054:8209` V2+ / Chưa liên kết ngân hàng
- `2054:8261` V2+ / Hết hạn
- `2054:8419` V2+ / WELCOME30
- `2054:8577` V2+ / Đã bỏ lưu BLUEBOOK10
- `2054:8735` V2+ / Đã bỏ lưu WELCOME30
- `2054:8893` V2+ / Chưa lưu mã
- `2056:8637` V2+ / Sửa địa chỉ Hải Phòng
- `2056:8715` V2+ / Xóa địa chỉ Hà Nội
- `2056:8767` V2+ / Mặc định Hải Phòng
- `2056:8872` V2+ / Chỉ Hà Nội
- `2056:8977` V2+ / Chỉ Hải Phòng
- `2056:9541` V2+ / Đã lưu ưu đãi
- `2056:9744` V2+ / Địa chỉ khi mua
- `2057:9176` V2+ / Sửa nhận xét lần cuối
- `2057:9371` V2+ / Chọn mã khi dùng payOS
- `2057:9634` V2+ / Giao tại Hải Phòng
- `2057:9877` V2+ / Nhận đơn Hải Phòng
- `2058:9326` V2+ / Hải Phòng • payOS
- `2058:9572` V2+ / Đơn Hải Phòng 1
- `2058:9725` V2+ / Xác nhận Hải Phòng 1
- `2058:9832` V2+ / Hải Phòng • COD giảm
- `2058:10076` V2+ / Đơn Hải Phòng 2
- `2058:10228` V2+ / Hải Phòng • payOS giảm
- `2058:10384` V2+ / Đơn Hải Phòng 3
- `2058:10536` V2+ / Xác nhận Hải Phòng 3
- `2058:10681` V2+ / Địa chỉ • 0
- `2058:10938` V2+ / Nhận sách • 0
- `2058:11032` V2+ / Địa chỉ • 1
- `2058:11289` V2+ / Nhận sách • 1
- `2058:11409` V2+ / Địa chỉ • 2
- `2058:11666` V2+ / Nhận sách • 2
- `2058:11786` V2+ / Địa chỉ • 3
- `2058:12043` V2+ / Nhận sách • 3

### Page 02

- `2071:10058` Hạng thành viên · Member
- `2071:10252` Hạng thành viên · Silver
- `2071:10445` Hạng thành viên · Gold
- `2071:10651` Hạng thành viên · Platinum
- `2072:10492` Sổ địa chỉ / Danh sách
- `2072:10621` Ví voucher / Hiện có
- `2072:10818` Ví hoàn tiền / Yêu cầu rút
- `2072:10937` Đánh giá sách / Chưa chọn sao
- `2072:11037` Sổ địa chỉ / Trống
- `2072:11130` Ví voucher / Hết hiệu lực
- `2072:11318` Ví hoàn tiền / Chưa có số dư
- `2072:11425` Đánh giá sách / Đã đăng
- `2072:11525` Sổ địa chỉ / Một địa chỉ
- `2072:11620` Ví voucher / Đã dùng
- `2072:11745` Ví hoàn tiền / Lịch sử
- `2072:11864` Đánh giá sách / Hết lượt sửa
- `2073:10063` Thông tin cá nhân · Member
- `2073:10206` Bảo mật · Member
- `2073:10348` Bảo mật / Google
- `2073:10481` Đơn hàng của tôi · Member
- `2073:10629` Đơn #3107 · Member
- `2073:10779` Thêm địa chỉ · Member
- `2073:10925` Sửa địa chỉ · Member
- `2073:11071` Xóa địa chỉ? · Member
- `2073:11208` Chỉnh sửa hồ sơ · Member
- `2073:11346` Yêu cầu rút tiền · Member
- `2073:11485` Tài khoản nhận tiền · Member
- `2073:11621` Đánh giá / Đang sửa
- `2073:11720` Đánh giá / Đơn dài
- `2073:11820` Ví / Giao dịch cũ
- `2074:10388` Đánh giá / Đã lưu
- `2074:10489` Đánh giá / Đã gửi
- `2074:10591` Cuối tuần đọc sách · Member
- `2074:10736` Sổ địa chỉ / Đổi mặc định

### Page 03

- `2120:10058` Bộ quà • Giấy và lụa
- `2120:10059` Bluk • Hai mặt
- `2120:10060` 01 • Quà mỗi ngày
- `2121:10070` 02 • Đã điểm danh
- `2122:10296` Đã mở • Chưa điểm danh
- `2122:10413` Đã mở • Đã điểm danh
- `2123:10057` Rừng xanh • Chọn • 3 ngày
- `2123:10172` Rừng xanh • Bật nắp • 3 ngày
- `2123:10287` Rừng xanh • Nhận Bluk • 3 ngày
- `2123:10411` Mận chín • Chọn • 3 ngày
- `2123:10527` Mận chín • Bật nắp • 3 ngày
- `2123:10643` Mận chín • Nhận Bluk • 3 ngày
- `2123:10765` Bạc hà • Chọn • 3 ngày
- `2123:10881` Bạc hà • Bật nắp • 3 ngày
- `2123:10997` Bạc hà • Nhận Bluk • 3 ngày
- `2123:11119` Mật ong • Chọn • 3 ngày
- `2123:11235` Mật ong • Bật nắp • 3 ngày
- `2123:11351` Mật ong • Nhận Bluk • 3 ngày
- `2123:11473` Hoa đào • Chọn • 3 ngày
- `2123:11589` Hoa đào • Bật nắp • 3 ngày
- `2123:11705` Hoa đào • Nhận Bluk • 3 ngày
- `2123:11827` Lá biếc • Chọn • 3 ngày
- `2123:11943` Lá biếc • Bật nắp • 3 ngày
- `2123:12059` Lá biếc • Nhận Bluk • 3 ngày
- `2123:12181` Rừng xanh • Chọn • 4 ngày
- `2123:12297` Rừng xanh • Bật nắp • 4 ngày
- `2123:12413` Rừng xanh • Nhận Bluk • 4 ngày
- `2123:12535` Mận chín • Chọn • 4 ngày
- `2123:12651` Mận chín • Bật nắp • 4 ngày
- `2123:12767` Mận chín • Nhận Bluk • 4 ngày
- `2123:12889` Bạc hà • Chọn • 4 ngày
- `2123:13005` Bạc hà • Bật nắp • 4 ngày
- `2123:13121` Bạc hà • Nhận Bluk • 4 ngày
- `2123:13243` Mật ong • Chọn • 4 ngày
- `2123:13359` Mật ong • Bật nắp • 4 ngày
- `2123:13475` Mật ong • Nhận Bluk • 4 ngày
- `2123:13597` Hoa đào • Chọn • 4 ngày
- `2123:13713` Hoa đào • Bật nắp • 4 ngày
- `2123:13829` Hoa đào • Nhận Bluk • 4 ngày
- `2123:13951` Lá biếc • Chọn • 4 ngày
- `2123:14067` Lá biếc • Bật nắp • 4 ngày
- `2123:14183` Lá biếc • Nhận Bluk • 4 ngày
- `2123:14305` Thể lệ • 01 • Quà mỗi ngày
- `2123:14428` Lịch sử • 01 • Quà mỗi ngày
- `2123:14547` Thể lệ • 02 • Đã điểm danh
- `2123:14670` Lịch sử • 02 • Đã điểm danh
- `2123:14789` Thể lệ • Đã mở • Chưa điểm danh
- `2123:14892` Thể lệ • Đã mở • Đã điểm danh
- `2097:11792` Thông báo
- `2098:12838` Thông báo nhanh
- `2080:10207` Thông báo / Đơn hàng
- `2080:10333` Thông báo / Thanh toán và hoàn tiền
- `2080:10459` Thông báo / Sách ra mắt
- `2080:10578` Thông báo / Đã đọc
- `2080:10722` Thông báo / Trống
- `2080:10833` Thông báo / Đang tải
- `2080:10955` Thông báo / Lỗi
- `2080:11068` Thông báo / Trang cuối
- `2080:11186` Cửa hàng
- `2080:11699` Danh mục · Sắp bán
- `2080:11914` Sắp mở bán
- `2080:12027` Đã đăng ký
- `2080:12140` Đang bán
- `2082:11115` Trang chủ · Nhắc lịch
- `2082:11360` Trang chủ · Đã đăng ký
- `2098:12216` Checkout / Tắt
- `2098:12377` Checkout / Dùng Bluk
- `2098:12539` Checkout / Hết xu
- `2098:12697` Checkout / Trả đủ bằng xu
- `2098:10498` Đang xác nhận thanh toán
- `2098:10224` Thanh toán thành công
- `2098:10772` Thanh toán thất bại
- `2098:11046` Đã hủy thanh toán
- `2098:11320` Đã nhận đơn hàng
- `2098:11594` Đã thanh toán bằng Bluk
- `2082:10980` Thanh toán · Không dùng xu
- `2082:11020` Đơn #3109 · Không dùng xu
- `2082:10844` Đơn #3108 · Thanh toán bằng Bluk
- `2100:11786` Đang chuẩn bị
- `2100:11899` Đã bàn giao cho đơn vị vận chuyển
- `2098:11868` Đang vận chuyển
- `2100:12012` Đang giao hàng
- `2098:11985` Đã giao
- `2098:12099` Giao chưa thành công
- `2100:12125` Đã hủy đơn
- `2100:12238` Đã hoàn hàng
- `2100:12351` Chưa tải được vận đơn
- `2097:11529` Lịch sử Bluk
- `2079:12477` Lịch sử · Trống
- `2079:12590` Lịch sử · Tải thêm

## Kết quả đối chiếu bổ sung

- 28 chi tiết và 28 Quick View có artwork và tình trạng thực; fixture sách được liệt kê trong `integration-tests/version-a-book-frames.json`. Màn sách không khả dụng và yêu cầu đăng nhập tái sử dụng cùng cấu trúc `CustomerNotice`.
- Các frame nhắc mở bán dùng chung `ReleaseReminder`; trạng thái đã đăng ký và hủy đăng ký đã qua browser. Taxonomy cha/con dùng API thật.
- Page Bluk có 36 ảnh chọn, bật nắp và nhận quà theo sáu artwork và hai streak; đã kiểm tra reload hết lượt. Lịch sử có trạng thái trống, 20 dòng đầu và tải thêm theo cursor.
- Tài khoản có thêm ảnh các trạng thái avatar, bảo mật thành công, ngân hàng, hủy đơn, danh sách lọc, đánh giá nháp/đã gửi, voucher rỗng/sai/bỏ lưu và lịch sử hoàn tiền cũ. Đơn trả đủ Bluk và đơn COD/voucher ở Hải Phòng đã kiểm tra trên trình duyệt. Đơn payOS thành công dùng trạng thái DB QA vì chưa có sandbox provider.
- Bảng `.tmp/version-a/compare.html` ghi rõ 237 cặp độc lập và 10 frame dùng chung ảnh local (5 frame sách lặp, 3 frame địa chỉ, 1 frame đánh giá đơn dài, 1 frame điều kiện voucher). Một frame xác nhận gửi email còn chờ SMTP. Các ảnh dùng chung biểu diễn component tương ứng, có thể khác dữ liệu và chi tiết giữa phiên bản thiết kế cũ/mới.

## Nghiệm thu cuối trên preview

- `40:1788` Sách bán chạy và `88:3450` Hover vé 01 dùng texture, màu giấy, font Lora 600 italic, khuyết vé và icon từ Figma; click mở đúng sách trong catalog thật. Bổ sung trạng thái chưa có doanh số, dùng sách mới để gợi ý riêng trên UI.
- Frame xác nhận gửi hướng dẫn đặt lại mật khẩu đã có ảnh local sau khi nhận email qua SMTP STARTTLS thực trong môi trường QA. UI đặt lại mật khẩu và hoàn tất cũng có ảnh local bổ sung.
- `BookThumbnail` và `OrderThumbnail` hỗ trợ ảnh thật, artwork đúng tên/tác giả và fallback giao diện khi ảnh thiếu/lỗi; áp dụng qua tìm kiếm, thẻ, Quick View, chi tiết, giỏ, checkout, biên nhận và đơn hàng. Các route biên tập bổ sung sách theo nhóm cha thực tế, và không bán combo thiếu tựa.
- Preview hiện dùng 126 sách thật từ DB `bluebook_preview`; xem ảnh `local-preview-*` để đánh giá các khác biệt về dữ liệu catalog. Bảng đối chiếu lưu thêm hover và xác nhận gửi email, đủ 249 ảnh tham chiếu hiện có, gồm 239 cặp độc lập và 10 frame dùng chung component. Nghiệm thu với provider payOS thực tế còn chờ điều kiện giao dịch do payOS không có sandbox riêng.

## Bổ sung cuối catalog preview

- `integration-tests/version-a-book-frames.json` lưu 28 bộ dữ liệu Figma với node ID, danh mục, giá, tồn kho mẫu, mô tả và thông tin xuất bản. Chế độ `BLUEBOOK_QA_DESIGN_VISUALS=1` sử dụng dữ liệu mẫu trong schema QA để chụp 56 frame chi tiết và Quick View. Tồn kho mẫu chỉ được dùng trong QA.
- DB preview có 151 sách sau khi nhập 25 tựa được chủ dự án giao quyền quyết định. Cả 25 có tồn kho 0; toàn bộ 126 bản ghi cũ giữ nguyên. Xem `docs/version-a-catalog-intake.csv` để truy ra ID catalog, nguồn frame và thông tin từng tựa.
- `BLUEBOOK_QA_PAYOS_WEBHOOK=1` kiểm tra webhook ký HMAC với SDK thật qua HTTP local và UI kết quả, có ảnh `local-payos-webhook-*`. Không gọi cổng thanh toán bên ngoài.

## Kiểm tra độc lập 24/12/2026

- Đối chiếu lại metadata 3 page khách hàng (`0:1`: 193 frame, `2071:10057`: 34 frame, `2120:10057`: 90 frame, tổng 317 mục) với 249 ảnh `figma-*.png` đã lưu và `.tmp/version-a/compare.html` (239 cặp độc lập, 10 frame dùng chung, 31 ảnh local bổ sung, 0 đường dẫn lỗi). 68 mục còn lại chủ yếu là sprite sheet, component dùng chung (`2:90`) và các biến thể luồng trung gian/cũ ở Page 01 chưa xuất ảnh rời (không có kết nối Figma MCP trực tiếp trong phiên này).
- Đã kiểm tra riêng toàn bộ 10 frame dùng chung và phát hiện lỗi ẩn ở `figma-review-long-order.png` / `local-review-edit.png` (ô bìa sách trống hoàn toàn khi không có ảnh catalog/Figma) cùng các sai lệch nhỏ ở gạch chân nav đang chọn, quầng nền hộp quà Bluk khi mở, định dạng số điện thoại ở checkout/đơn hàng và khoảng trắng trước `₫` ở Quick View. Đã sửa trực tiếp bằng component/CSS hiện có, chụp lại toàn bộ ảnh đối chiếu và cập nhật `compare.html`. Xem kết quả chi tiết tại `docs/version-a-gemini-review-results.md`.
