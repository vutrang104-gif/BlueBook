# Kiểm tra chéo LOCAL-AUDIT — BlueBook

> **Trạng thái mới nhất:** **mục 8** ghi sửa các lỗi còn mở sau commit `f660a07` và kiểm chứng lại trên Docker ngày 27/12/2026; web QA ở `http://127.0.0.1:5188`, cổng DB QA hiện là **15488**. Mục 1–7 giữ lịch sử audit và các lần kiểm chứng trước. Không dùng kết quả FAIL hoặc cấu hình cổng lịch sử để mô tả bản hiện tại.

Ngày kiểm tra: **27/12/2026, GMT+7**. Chỉ audit; không sửa source, cấu hình `.env`, báo cáo cũ hoặc dữ liệu preview; không checkout/reset/commit/push/deploy. Chỉ kiểm tra trình duyệt desktop **1366×768**, không kiểm tra mobile/tablet.

## 1. Bản kiểm tra, môi trường và cách lấy bằng chứng

### Git và giới hạn của bằng chứng cũ

- Branch hiện tại: **`vutrang2`**, HEAD **`80a4d47`**, trùng bản được báo cáo trước. `git diff` không có thay đổi tracked.
- Working tree đầu phiên **không hoàn toàn sạch**: có `?? docs/LOCAL-AUDIT.md`. Đây là báo cáo có sẵn, giữ nguyên; không phải thay đổi source. Cuối phiên thêm duy nhất báo cáo crosscheck này vào danh sách untracked.
- SHA-256 của báo cáo cũ: `80579543999D58B54196B27AA5FA39DE2420BAD433B0DD20945337645907C9CC`.
- Đã đọc script, log cũ trong `.tmp/local-audit/` và xem trực tiếp ảnh checklist mật khẩu, giỏ trống, đơn RETURNED, Dashboard, Doanh thu.
- **Log cũ kết thúc bất thường**: `full-desktop-audit.log` báo timeout ở `.bo-cover-image button`, tại script dòng 578. Không có `full-desktop-audit-results.json`. Có 66 dòng đo desktop PASS trước đó, nhưng không thể suy ra toàn bộ script đã hoàn tất. Các bước kiểm tra nút ảnh, refresh URL sâu và tổng kết nằm sau điểm timeout không có bằng chứng hoàn tất từ script này. BUG-08 được kiểm chứng lại độc lập bên dưới.

### Môi trường thực tế đầu phiên

| Thành phần | Quan sát hiện tại |
| --- | --- |
| Frontend `127.0.0.1:5173` | Không có listener; HTTP `ECONNREFUSED` |
| API `127.0.0.1:3000` | Không có listener; `/api/health/ready` không kết nối được |
| Mock-carrier `127.0.0.1:4010` | Không có listener; `/health` không kết nối được |
| PostgreSQL `5433` / `bluebook_preview` | Không có listener; kết nối URL cấu hình trả `ECONNREFUSED` |
| PostgreSQL `5432` | Có listener, process `postgres`; chưa xác thực DB/schema hoặc dữ liệu bên trong |
| QA `127.0.0.1:55432` | Kết nối được: DB `postgres`, timezone `Asia/Bangkok`; có `public` và ba schema QA cũ |
| Docker Desktop | `docker info` không kết nối được named pipe Linux Engine; không khởi động Docker |

Vì vậy **không có ứng dụng preview đang chạy để khẳng định nó hiện dùng schema nào**. `backend/.env` chỉ cho biết cấu hình dự kiến, không phải bằng chứng kết nối runtime hiện tại.

Cấu hình đọc được, không công bố secret:

- Backend trỏ `localhost:5433/bluebook_preview`, với `options=-c search_path=bb_catalog_trial_20261125,public`; `FRONTEND_ORIGIN` dùng `127.0.0.1:5173`, PayOS return/cancel dùng `localhost:5173`.
- `GOOGLE_CLIENT_ID` rỗng; không có nhóm `SMTP_*` và `PASSWORD_RESET_BASE_URL` trong file backend. Không coi file này là cấu hình của server triển khai.
- Carrier trỏ cùng DB preview nhưng **`MOCK_DATABASE_SCHEMA=mock_carrier` đã được đặt**. `mock-carrier/src/database.cjs` thực sự dùng giá trị này qua connection `options`, và tạo schema nếu thiếu. Không đủ căn cứ nói tiến trình carrier hiện tại đang ghi vào `public`.
- `backend/src/database/database.module.ts` còn hỗ trợ `DATABASE_HOST_OVERRIDE` / `DATABASE_PORT_OVERRIDE`; khi chẩn đoán một tiến trình chạy thật phải kiểm tra cả biến override. Các tiến trình crosscheck đặt chúng rỗng để không bị trỏ nhầm.
- Trên kết nối QA đọc riêng, đã xác minh PostgreSQL bỏ qua schema không tồn tại trong search path: khai báo `bb_crosscheck_schema_that_does_not_exist,public` cho `current_schema() = public`, `current_schemas(false) = {public}`. Điều này chứng minh cơ chế fallback, **không chứng minh schema preview hiện có/không có**, vì DB `5433` đang tắt.

### Môi trường tái hiện độc lập

Build lại backend/frontend từ working tree hiện tại; chạy API và proxy frontend trên cổng local ngẫu nhiên, carrier là tiến trình riêng. API và carrier dùng hai schema mới `bb_crosscheck_<timestamp>` / `bb_crosscheck_<timestamp>_mc` trong **QA `55432/postgres`**, không có fallback `public` trong search path của app.

Lần tái hiện hoàn tất cuối dùng API `60080`, carrier `60081`, web `60082`; `current_schema()` của app là `bb_crosscheck_1798369819818`. Các cổng chỉ tồn tại trong lúc kiểm tra. Đã dừng tiến trình và drop **chỉ các schema mới do crosscheck tạo**. Test shipping còn tự tạo/drop schema và role QA riêng; không reset DB, xóa volume hoặc sửa schema QA cũ.

Khóa session/carrier/webhook là giá trị QA sinh mới trong bộ nhớ; Google, SMTP và khóa PayOS của harness được vô hiệu hóa. Không tạo link thanh toán thật, không gửi email thật, không upload hoặc xóa ảnh. Trình duyệt dùng Edge headless với profile tạm; ảnh fixture là SVG data URL. Không dùng session trình duyệt cá nhân.

Skill áp dụng: `browser-testing-with-devtools`. Không có Chrome DevTools MCP trong phiên, nên dùng `playwright-core` đã cài trong project để điều khiển Edge và đo DOM. Không thay source để mô phỏng UI.

Bằng chứng mới lưu trong **`.tmp/local-audit-crosscheck/`**, tách khỏi thư mục cũ:

- `environment.cjs`, `environment.log`: trạng thái cấu hình đã che bí mật, HTTP và DB.
- `runtime.cjs`, `runtime.json`, `runtime.log`: harness độc lập, kết quả HTTP/SQL/DOM và cleanup.
- `password-desktop.png`, `cart-desktop.png`, `returned-desktop.png`, `admin-images-desktop.png`.
- `build-backend.log`, `build-frontend.log`, `reviews.log`, `shipping-e2e.log`, `carrier.log`, `password-reset.log`.
- `data-readonly.cjs`, `data-readonly.log`: đọc schema QA, dò tham chiếu upload và thử search path trên connection riêng.

Các lần thử harness đầu có lỗi fixture bắt buộc `gross_subtotal`; đã bổ sung **trong script QA**, chạy lại hoàn tất, không tính lỗi dựng fixture đó là bug ứng dụng. Log/runtime JSON hiện tại là lần chạy cuối; không ghi đè bằng chứng cũ.

## 2. Kết luận cho BUG-01 đến BUG-09

| Mã | Kết luận | Phân loại và phạm vi |
| --- | --- | --- |
| BUG-01 | **Xác nhận** | Lỗi thu hồi phiên, tái hiện HTTP trên QA |
| BUG-02 | **Xác nhận một phần** | Lệch host và thiếu cấu hình local có thật; trạng thái DB preview cũ không xác minh được; cấu hình schema carrier cần điều chỉnh nhận định |
| BUG-03 | **Xác nhận** | Checklist UI không bao phủ password policy backend |
| BUG-04 | **Xác nhận** | Validation trả thông báo regex tiếng Anh ở ba luồng |
| BUG-05 | **Xác nhận một phần** | Link hoàn tiền COD gây hiểu nhầm có thật; nút yêu cầu hủy phù hợp nghiệp vụ backend hiện tại |
| BUG-06 | **Xác nhận một phần** | Fallback bìa bị co có thật; lọc gợi ý mua được là cải thiện nội dung, chưa có căn cứ là quy tắc bắt buộc |
| BUG-07 | **Xác nhận** | Fixture test thiếu cột, không chứng minh lỗi trên DB đã migrate |
| BUG-08 | **Xác nhận** | Đã tái hiện mới, icon xóa bìa rộng 0px |
| BUG-09 | **Xác nhận một phần** | Bỏ sót dữ liệu thiếu history có thật; KPI khác kỳ không đương nhiên sai; không thấy đếm trùng theo history |

### BUG-01 — Phiên cũ sau đổi mật khẩu và admin reset

**Căn cứ code:** `backend/src/modules/auth/auth.service.ts`, các hàm `changePassword`, `adminResetPassword`, `createToken`, `userFromToken`; `account.controller.ts` và `admin.controller.ts`. Hai hàm đổi password chỉ cập nhật hash, không tăng `session_version`; middleware đọc lại version trong DB để kiểm tra JWT.

**Tái hiện mới:** tạo user QA qua đăng ký, đăng nhập thêm trước khi đổi, giữ cookie cũ và gọi endpoint thật:

| Thao tác | Kết quả |
| --- | --- |
| Đổi password đúng | `201`; DB `session_version` vẫn `0` |
| Cookie đăng nhập trước đó gọi `/api/auth/me` | **`200`** |
| Đăng nhập bằng password cũ | `401` — chứng minh password đã đổi thực sự |
| Admin reset password cho cùng user | `200` |
| Dùng tiếp cookie trước đổi/reset gọi `/api/auth/me` | **`200`** |
| Đăng nhập bằng password admin vừa đặt | `201` |

Không chỉ là kết quả mock service. `runtime.log` có `BUG01_change` và `BUG01_admin_reset`, khớp log cũ. Đối chứng: `PasswordResetService.reset()` có tăng version; chạy lại `password-reset.postgres.spec.ts` đạt **5/5 tính cả parent**, gồm ca completion đồng thời và thu hồi phiên cũ, không gửi mail thật.

**Ảnh hưởng:** người giữ token cũ vẫn truy cập được sau khi chủ tài khoản đổi/reset mật khẩu, cho tới khi token hết hạn hoặc có sự kiện khác vô hiệu hóa phiên. Token hiện cấp hạn 7 ngày; thời gian còn lại phụ thuộc thời điểm phát hành.

**Hướng sửa tối thiểu:** tăng version nguyên tử cùng cập nhật password ở cả hai hàm; nếu muốn giữ người vừa đổi mật khẩu đăng nhập thì cấp JWT/cookie theo version mới. Giữ các phiên cũ làm regression case. Không cần thay thuật toán JWT.

### BUG-02 — Host, cấu hình dịch vụ ngoài và schema

**Lệch host được xác nhận độc lập:** cùng cookie QA đã đăng nhập trên `127.0.0.1`, gọi `/api/auth/me` qua proxy cùng host nhận **`200`**, qua `localhost` cùng cổng nhận **`401`**. Cookie host-only không tự chuyển giữa hai hostname. `frontend/src/App.tsx` bảo vệ cả `/payment/return` và `/payment/cancel` bằng `CustomerRoute`, nên redirect sang host chưa có session có thể yêu cầu đăng nhập lại. Nếu người dùng đã có phiên riêng trên `localhost`, kết quả có thể khác; không kết luận mọi lần redirect đều mất đăng nhập.

**Cấu hình ngoài:** QA với `GOOGLE_CLIENT_ID` rỗng trả `401` cho credential không rỗng; SMTP host rỗng trả `503` ngay khi request reset. Đây là fail-closed đúng của code, cùng kiểu thiếu cấu hình đọc được ở file local. Chưa xác minh Google/SMTP thật và không gọi PayOS. Không được suy từ `.env` local rằng môi trường deploy cũng thiếu các biến này.

**Điều chỉnh báo cáo cũ:**

- DB preview đang tắt: chưa kiểm tra lại được số bảng, migration, số sách/user, schema `bb_catalog_trial_20261125` hoặc bảng carrier trong `public`.
- Carrier hiện đã cấu hình `mock_carrier`; bảng cũ trong `public` nếu có có thể là di sản, không đủ để kết luận tiến trình mới vẫn dùng chúng.
- `PASSWORD_RESET_BASE_URL` có fallback sang `FRONTEND_ORIGIN`; không bắt buộc phải khai báo riêng nếu origin đúng. SMTP user/pass cũng không bắt buộc với mọi relay: code cho phép cả hai cùng trống, nhưng host/from phải có.
- `/api/health/ready` chỉ `SELECT 1`; response OK không chứng minh schema nghiệp vụ đúng, Google hoặc SMTP đã được cấu hình.

**Ảnh hưởng / sửa tối thiểu:** chuẩn hóa URL trình duyệt về cùng host; kiểm tra `current_database`, `current_schema`, `current_schemas(false)` trên connection thật khi khởi động preview; cấu hình dịch vụ nào cần dùng trên môi trường đích. Không đổi URL DB hoặc chạy migration trên preview trong phiên audit này. Phân loại đây là **cấu hình local**, không gộp toàn bộ thành lỗi source mức HIGH.

### BUG-03 — Checklist password

Đã đọc `SecurityPage.tsx`, `ChangePasswordDto`, DTO đăng ký/reset/admin. Checklist chỉ kiểm tra dài ≥6, có chữ+số, xác nhận khớp; backend yêu cầu thêm hoa/thường/ký tự đặc biệt/không khoảng trắng.

Edge desktop nhập `abc1234` ở hai ô mới/xác nhận: **3/3 tick**, submit trả thông báo `Mật khẩu mới phải có chữ hoa, chữ thường, số và ký tự đặc biệt`. Ảnh mới `password-desktop.png` khớp ảnh cũ.

**Ảnh hưởng:** chỉ dẫn trước submit gây hiểu nhầm; backend vẫn chặn mật khẩu không hợp lệ, không phải bypass validation. Min 6 của màn đổi password khớp DTO đổi password; min 8 nằm ở DTO admin reset là chênh chính sách riêng, không phải nguyên nhân của ca này.

**Sửa tối thiểu:** hiển thị đầy đủ điều kiện backend trong checklist; thống nhất policy giữa các luồng nếu sản phẩm yêu cầu, không tự tăng min-length chỉ để sửa ca này.

### BUG-04 — Thông báo validation

Đã đọc `save-voucher.dto.ts`, `save-promotion.dto.ts`, `PasswordResetDto` trong `auth.controller.ts`. `@Matches` tương ứng thiếu `message` tùy chỉnh.

Gửi ba request độc lập trên API QA, dùng payload promotion **camelCase hợp lệ cho các trường còn lại** để tránh lỗi fixture: voucher/promotion với `code: "MÃ LỖI!"`, reset với `token: "bad-token"` và password hợp lệ. Cả ba trả **`400`**, message chứa `must match ... regular expression`. Log cuối promotion chỉ còn lỗi regex code, không lẫn lỗi tên trường DTO.

**Ảnh hưởng:** thông báo kỹ thuật/tiếng Anh tới người dùng, không phải hệ thống chấp nhận mã sai hoặc lộ secret. Regex `minimumVipTier` cũng chưa có message nhưng trường tùy chọn này chưa tái hiện riêng qua UI.

**Sửa tối thiểu:** thêm thông báo tiếng Việt cho các decorator liên quan; giữ nguyên quy tắc kiểm tra trừ khi có yêu cầu nghiệp vụ.

### BUG-05 — RETURNED, hoàn tiền, hủy đơn

Đã đối chiếu `CustomerShipmentStatus.tsx`, `OrderDetailView.tsx`, `ShippingService.webhook`, `OrdersService.requestCancellation/reviewCancellation/cancelLocked`, `RefundsService.creditForOrder`, ảnh cũ và luồng mới.

Đơn COD tạo qua API, admin duyệt, tạo vận đơn thật trên mock-carrier rồi đổi trạng thái qua HTTP. Khi nhận webhook RETURNED:

- DB: `orders.status=approved`, `inventory_reserved=true`, `shipments.status=RETURNED`, payment `unpaid`, refunds **0**.
- UI: banner “Đã hoàn hàng”, link “Xem tình trạng hoàn tiền →”, vẫn có **1 nút “Yêu cầu hủy”**. `returned-desktop.png` và `runtime.json` ghi nhận mới.
- Khách thực sự gửi yêu cầu hủy: **`201`**. Admin duyệt: **`200`**, đơn thành `cancelled`, `inventory_reserved=false`, refunds vẫn **0**. Backend không chặn yêu cầu theo trạng thái shipment; đây là luồng xử lý hiện có, không phải nút chết.

**Kết luận cần sửa:** không có căn cứ yêu cầu ẩn nút hủy riêng cho RETURNED. Việc đó có thể loại bỏ một cách khách đề nghị admin kết thúc đơn còn `approved`. RETURNED chỉ mô tả vận chuyển; hiện không tự hủy/hoàn kho/hoàn tiền.

**Phần xác nhận:** link “tình trạng hoàn tiền” xuất hiện cả khi chưa trả tiền và không có refund, gây hiểu nhầm. `shipment.provider` được render thẳng ở một số trạng thái; tên `standalone-mock` và việc chỉ thấy tracking trong hành trình là vấn đề trình bày/khả năng tìm thông tin, không phải lỗi cập nhật đơn.

**Sửa tối thiểu:** dùng lời dẫn trung tính hoặc dựa trên refund/tiền thực tế đã thu để hiển thị link; không hứa đã hoàn tiền chỉ vì `RETURNED` hoặc `payment_method=payos`. Có thể dùng nhãn provider chung và hiện mã vận đơn rõ hơn. Giữ nút yêu cầu hủy theo policy hiện tại, trừ khi nghiệp vụ được chủ sản phẩm thay đổi đồng bộ backend/UI. Chưa chạy UI RETURNED cho PayOS/Bluk trong lần crosscheck này.

### BUG-06 — Giỏ trống

Đọc `CartPage.tsx` (`EmptyCart`), `BookArtwork.tsx`, CSS liên quan và helper `bookIsPurchasable`. `EmptyCart` lấy hai sách mới nhất, không lọc điều kiện mua được, và chỉ có link “Xem sách”.

Fixture QA có sách còn hàng, sách stock 0 và sách scheduled tương lai; hai cuốn mới nhất cố ý là stock 0/scheduled. Edge hiển thị đúng hai cuốn không mua ngay được. Bìa fallback đo được **18.890625×90px, `flex-shrink:1`** ở cả hai thẻ; ảnh `cart-desktop.png` cho thấy dải dọc như ảnh cũ.

**Phân biệt:** lỗi tỷ lệ fallback được xác nhận. Việc gợi ý sách không mua ngay được là hành vi có thật, nhưng nút hiện là “Xem sách”, không phải “Mua ngay”; chưa thấy đặc tả buộc loại sách sắp mở bán/hết hàng khỏi khu vực khám phá. Không suy ra backend cho phép đặt hàng sai.

**Sửa tối thiểu:** khóa kích thước/tỷ lệ và khả năng co của bìa fallback. Nếu xác định mục tiêu là chuyển đổi mua ngay thì lọc `bookIsPurchasable`, lấy đủ ứng viên trước khi slice; nếu vẫn dùng để khám phá thì hiển thị nhãn tình trạng. Không mặc định thay thuật toán gợi ý là sửa lỗi bắt buộc.

### BUG-07 — Fixture reviews.postgres

Chạy lại nguyên file test trên QA bằng `TEST_DATABASE_URL` riêng. Lỗi tái hiện chính xác **`42703: column new_book.release_status does not exist`** trong ca related rating/count. Node báo **6 pass, 2 fail** khi tính cả parent suite: **một subtest gốc fail kéo parent fail**, không phải hai lỗi độc lập. Không có test bị skip.

Fixture dựng bảng books thủ công và chỉ thêm các cột cũ; `BooksService.related()` dùng selection badge có cột phát hành mới. App QA đã chạy migration vẫn đọc danh mục/chi tiết bình thường trong các ca trên.

**Ảnh hưởng:** test regression đỏ; chưa chứng minh bug related/review ở môi trường migrate đầy đủ. **Sửa tối thiểu:** bổ sung cột phát hành phù hợp schema thật vào fixture, hoặc dựng schema test theo migrations nếu thích hợp. Không sửa production query để chiều theo fixture thiếu cột. Chưa sửa fixture hoặc tuyên bố bộ backend toàn bộ xanh.

### BUG-08 — Nút ảnh admin

Code `BooksPage.tsx` và `admin-polish.css`: `.bo-cover-image button` / `.bo-additional-images button` bị rule `.bo-shell button` ở sau ghi đè một số thuộc tính cùng specificity.

Khác với lần audit cũ bị timeout, lần này mở **đúng hàng sách QA có hai ảnh**, bấm “Chỉnh sửa”, đo computed style/box và chụp riêng vùng quản lý ảnh:

| Nút | Kích thước | Padding | SVG rộng |
| --- | --- | --- | --- |
| Xóa ảnh bìa | `30×39px` | `0 14px` | **`0px`** |
| Đặt làm bìa ảnh phụ | khoảng `77.4×60.5px` | `0 14px` | khoảng `7.1px` |
| Xóa ảnh phụ | `46×60.5px` | `0 14px` | `16px` |

Ảnh `admin-images-desktop.png` xác nhận nút xóa bìa trắng trống và nút ảnh phụ xuống nhiều dòng. Chỉ mở modal; không bấm xóa hoặc lưu dữ liệu.

**Ảnh hưởng:** khó nhận ra thao tác xóa ảnh bìa, nút ảnh phụ lệch bố cục. **Sửa tối thiểu:** tăng specificity cho đúng các control ảnh và đặt kích thước/padding/icon rõ ràng; không sửa rule toàn cục cho mọi button.

### BUG-09 — Doanh thu: kỳ, history, timezone và join

Đã đọc `ReportingService.dashboard/revenue`, UI `DashboardPage` / `RevenuePage`, migration tạo history và script seed audit cũ. Phải so **tổng chart theo kỳ với KPI Revenue cùng kỳ**, không lấy “đỉnh kỳ” hoặc KPI toàn thời gian để so trực tiếp.

Code hiện tại:

- KPI Dashboard: cộng `orders.total` của **mọi** đơn hiện `completed`, không lọc ngày.
- Chart Dashboard: 7/30 ngày gần nhất, dùng ngày hoàn tất theo `Asia/Ho_Chi_Minh`.
- Revenue: khoảng `from/to` bao gồm hai đầu, mặc định 7 ngày; cùng timezone, cùng trạng thái `completed`.
- Cả chart và Revenue đều dùng CTE **`DISTINCT ON (order_id)`**, lấy history completed **sớm nhất** theo `created_at,id`. Không join trực tiếp tất cả dòng lịch sử.
- Revenue theo tác giả phân bổ toàn phần cho mỗi đồng tác giả và UI có ghi chú không cộng các dòng để suy ra doanh thu cửa hàng. Không nhầm điều đó với KPI bị đếm trùng do history.

**Tái hiện số liệu qua endpoint thật**, đơn vị đồng; chart là **tổng các điểm**, không phải đỉnh:

| Dữ liệu QA tích lũy | KPI Dashboard toàn thời gian | Tổng chart 7 ngày | Revenue 21–27/12 | Số đơn trong Revenue |
| --- | ---: | ---: | ---: | ---: |
| Một COD 108.000 giao thành công qua webhook | 108.000 | 108.000 | 108.000 | 1 |
| Thêm completed 10.000, cố ý không có completed history | 118.000 | 108.000 | 108.000 | 1 |
| Thêm completed 20.000, có **hai** completed history | 138.000 | 128.000 | 128.000 | 2 |
| Thêm completed 30.000 cách 40 ngày và cancelled 40.000 có history completed | 168.000 | 128.000 | 128.000 | 2 |

Đơn 20.000 hoàn tất lúc **00:05 +07 ngày 27/12** (vẫn là 26/12 theo UTC); truy vấn Revenue riêng **27–27/12** trả `128.000`, 2 đơn. Trường hợp biên này được tính đúng ngày Việt Nam. Đơn cancelled không góp doanh thu dù có history completed. Hai history của cùng đơn 20.000 chỉ góp đúng một lần.

**Điều chỉnh nguyên nhân/phạm vi:**

1. Bỏ sót đơn thiếu completed history là có thật với dữ liệu bất toàn; seed audit cũ tự `INSERT status='completed'` mà không tạo history, trực tiếp tạo tình huống này.
2. Migration tạo history **có backfill** hiện trạng cho orders cũ chưa có history; vì vậy giả thuyết “đơn trước khi có bảng history đương nhiên bị rơi” không đúng với quy trình migrate bình thường. Các chuyển trạng thái ứng dụng cũng ghi history. Chưa chứng minh một luồng người dùng bình thường làm mất history.
3. KPI toàn thời gian khác Revenue 7 ngày là hợp lệ khi có đơn cũ. Không nên sửa để các con số “không bao giờ lệch” nếu vẫn khác kỳ.
4. Không tái hiện đếm trùng do join completed history. `LEFT JOIN` thẳng tất cả history như một bản sửa đơn giản có thể làm mất bảo đảm hiện có.
5. `updated_at` không nhất thiết là lúc hoàn tất, `created_at` càng không phải; fallback các mốc đó cần quy tắc rõ và nhãn dữ liệu ước tính.

**Ảnh hưởng / sửa tối thiểu:** đây là khả năng báo cáo bỏ sót dữ liệu import/seed/DB bị sửa tay, cộng với UI chưa diễn giải KPI toàn thời gian thật rõ. Ưu tiên sửa fixture/import để ghi history, đặt nhãn “toàn thời gian” cho KPI; nếu cần hỗ trợ legacy thật thì thống nhất nguồn thời điểm hoàn tất với đúng **một bản ghi mỗi order**, có fallback được thống nhất nghiệp vụ. Không bỏ `DISTINCT ON` hoặc đổi sang raw history join. Chưa có đơn preview thực tế để xác định mức ảnh hưởng dữ liệu hiện hữu.

## 3. CODE-RISK: tách lỗi hiện tại khỏi rủi ro cấu hình khác

| Mã | Kết luận kiểm tra chéo | Ảnh hưởng và xử lý tối thiểu |
| --- | --- | --- |
| CODE-RISK-01 — CORS thiếu credentials | **Không gây lỗi trong mô hình cùng origin hiện tại.** `httpClient.ts` gọi `/api` tương đối; Vite và Nginx đều proxy `/api`. Login, API và logout qua proxy QA hoạt động. `main.ts` thiếu `credentials:true` có thật, nhưng chỉ trở thành vấn đề khi gọi API cross-origin bằng cookie. | Không xếp P0 cho cùng origin. Nếu đổi kiến trúc sang cross-origin, kiểm tra CORS credentials, origin cụ thể và SameSite/Secure theo mô hình site; không phải chỉ thêm một cờ là đảm bảo mọi cấu hình hoạt động. |
| CODE-RISK-02 — clearCookie khác cờ | **Kết luận sai nếu coi đây là lỗi logout đã có hoặc bắt buộc sửa trước deploy.** Set/clear hiện cùng tên, host, path `/`, không khai báo Domain. Express local tạo cookie rỗng có expiry quá khứ khi clear. | Logout API thật qua HTTP làm `/auth/me` từ 200 thành **401**. Thử thêm Edge qua **HTTPS local thực**, dùng chứng chỉ QA và đúng các cờ set `Secure/HttpOnly/SameSite=Lax`, clear chỉ `{path:'/'}`: request trước clear có cookie, request sau clear không còn cookie. Chênh cờ này không tự chứng minh cookie không xóa. Chỉ cần sửa nếu đổi phạm vi domain/path hoặc có lỗi tái hiện cụ thể. Không đề nghị đổi source cho nhận định hiện tại. |
| CODE-RISK-03 — Giữ row lock trong HTTP carrier | **Xác nhận bằng code, chưa chứng minh sự cố tải thực tế.** `ShippingService.create` khóa order trước khi await provider; `HttpShippingProvider` timeout 10 giây. | Rủi ro phụ thuộc upstream chậm, vẫn tồn tại dù cùng origin. Lock cũng đang bảo vệ tính nhất quán/idempotency. Test outage/retry hiện pass; không tự chuyển network call ra ngoài transaction vì có thể tạo race mới. Đo contention rồi mới thiết kế tách pha nếu cần. |
| CODE-RISK-04 — Campaigns/ảnh mồ côi | **Xác nhận một phần với code; thiếu bằng chứng để gọi ảnh là rác có thể xóa.** `CampaignsModule` và các admin campaign page không được mount trong app/router hiện tại; vẫn có type/helper campaign được các component khác import. | Không xóa cả nhóm theo tên thư mục. Có **20 file** upload ngoài `.gitkeep`. Dò mọi cột text/varchar/json/jsonb trong các schema QA truy cập được không thấy chuỗi `/uploads/`; đây chỉ là một phạm vi kiểm tra. DB preview đang tắt, DB 5432 chưa xác thực, chưa quét mọi nguồn snapshot/backup/nội dung hoặc URL biến thể. Giữ nguyên toàn bộ ảnh; không đủ căn cứ dọn. |

Lưu ý đối với CODE-RISK-02: bài thử HTTPS là server Express local dùng cùng tùy chọn cookie, không phải chứng nhận cấu hình TLS/Nginx của môi trường triển khai. Nó bác bỏ suy luận “khác ba cờ thì không xóa được” trong trường hợp đang xét. Cookie bị sao chép vẫn có thể replay sau logout vì endpoint không tăng session version; đó là chính sách thu hồi token phía server khác với việc trình duyệt xóa cookie, không gộp hai vấn đề.

## 4. Luồng vận chuyển đã chạy lại

Không chỉ đọc Postman collection. Harness gọi HTTP thật:

1. Khách tạo đơn COD → admin duyệt → `POST /api/admin/orders/:id/shipment`.
2. BlueBook gọi `POST /shipments` trên mock-carrier qua API key; lưu tracking/event CREATED.
3. Driver đóng vai Postman gọi `PATCH /shipments/:trackingCode/status` với `X-API-Key`.
4. Carrier gửi webhook tới `/api/integrations/shipping/webhook` có secret QA; mỗi lần cập nhật yêu cầu `delivery.state=SUCCEEDED`.
5. Kiểm tra DB và API đọc đơn; mở UI desktop RETURNED.

Hai nhánh đã đi hết:

- `CREATED → PICKED_UP → IN_TRANSIT → OUT_FOR_DELIVERY → DELIVERED`: đơn `completed`; shipping E2E kiểm tra tác động COD/thanh toán và không lặp hiệu ứng khi replay.
- `CREATED → PICKED_UP → IN_TRANSIT → OUT_FOR_DELIVERY → DELIVERY_FAILED → OUT_FOR_DELIVERY → DELIVERY_FAILED → RETURNED`: 8 event đúng thứ tự; đơn vẫn `approved`, COD `unpaid`, chưa hoàn kho/tiền tự động; tiếp tục yêu cầu hủy/duyệt admin được như BUG-05.

Chạy lại test hiện có:

| Kiểm tra mới | Kết quả |
| --- | --- |
| Backend build | Đạt |
| Frontend build | Đạt; còn cảnh báo bundle lớn, không phải build fail |
| Shipping HTTP E2E, hai tiến trình và role/schema QA riêng | **14/14 pass, không skip** |
| Mock-carrier unit/DB/HTTP | **13/13 pass, không skip** |
| Password reset PostgreSQL | **5/5 pass tính parent, không skip** |
| Reviews PostgreSQL | **6 pass, 2 fail tính parent**; một nguyên nhân fixture như BUG-07 |
| Harness crosscheck HTTP/SQL/Edge | Hoàn tất, `complete.ok=true`, cleanup schema thành công |

Shipping E2E bao gồm tạo lặp/đồng thời, trạng thái sai, outage/restart/retry, replay idempotent, callback bị từ chối khi có yêu cầu hủy chờ duyệt, quyền sở hữu và role carrier không đọc được bảng BlueBook. Ca PayOS trong E2E dùng **contract dữ liệu QA**, không gọi dịch vụ thanh toán thật. Không tuyên bố đã chạy trực tiếp ứng dụng Postman hoặc tích hợp hãng vận chuyển bên ngoài.

## 5. Tổng hợp ưu tiên và phần chưa kiểm chứng

### Lỗi đã xác nhận cần ưu tiên

1. **P1 / High — BUG-01:** thu hồi phiên khi đổi/reset mật khẩu. Đây là lỗi ứng dụng có tác động bảo mật rõ nhất đã tái hiện.
2. **P2 — BUG-03, BUG-08, phần layout BUG-06:** chỉ dẫn password và control ảnh bị lỗi, có số đo/ảnh desktop mới.
3. **P2 — phần UX BUG-05, BUG-04:** lời dẫn hoàn tiền sai ngữ cảnh và validation tiếng Anh; không đổi nghiệp vụ hủy chỉ để làm khớp báo cáo cũ.
4. **P2 — BUG-07:** sửa fixture để khôi phục bộ test; không phải lỗi DB migrate production được chứng minh.
5. **P2 có điều kiện — BUG-09:** xử lý dữ liệu thiếu history nếu có import/legacy thực; làm rõ kỳ KPI. Chưa có bằng chứng sai số trong luồng giao hàng bình thường hoặc đếm trùng history.

BUG-02 cần xử lý khi chạy/deploy các tính năng tương ứng: khởi động đúng DB, kiểm tra schema thực, thống nhất hostname và điền cấu hình dịch vụ. Không xếp CORS same-origin hoặc clearCookie vào danh sách sửa bắt buộc. Các đề xuất LOW về nhãn tiếng Anh/toast/bố cục có thể giữ dưới dạng UX; chưa tái hiện lại toàn bộ LOW-01..06 nên không nâng thành lỗi mới được xác nhận trong phiên này. Sidebar có vùng cuộn: ảnh bị cắt ở một vị trí cuộn không tự chứng minh mục điều hướng không truy cập được.

### Kết luận cũ cần điều chỉnh

- Phân biệt trạng thái môi trường **đang tắt** với lỗi source và kết quả của lần audit trước.
- Không khẳng định carrier hiện dùng public khi file hiện cấu hình `mock_carrier`; chưa truy vấn được DB preview.
- Không ẩn nút yêu cầu hủy RETURNED theo suy đoán; đã có luồng backend cho phép và xử lý được.
- Không yêu cầu KPI toàn thời gian bằng KPI theo kỳ; không coi đỉnh chart là tổng kỳ; không thay history join mà làm mất dedup.
- Không coi lỗi fixture reviews là lỗi production query.
- Không yêu cầu đồng bộ các cờ clearCookie chỉ vì khác setCookie; thử trình duyệt HTTP và HTTPS đều xóa được.
- Không tuyên bố script audit cũ đã chạy hết hoặc có JSON tổng kết khi log thực tế timeout trước đó.
- Không xóa 20 ảnh hoặc cả nhóm campaign chỉ dựa trên một lần dò tham chiếu.

### Chưa kiểm chứng / bị chặn

- **DB preview `5433`:** schema/tables/migrations/dữ liệu/ảnh hiện hữu; chưa khởi động lại cụm đó để giữ nguyên phạm vi môi trường. Không xác minh lại được các con số 42 bảng, 126 sách, 240 URL của báo cáo cũ.
- **DB hệ thống `5432`:** chỉ xác nhận listener/process, chưa xác thực nội dung hoặc tham chiếu ảnh.
- **Docker/Nginx triển khai:** engine tắt, không chạy Compose. Proxy QA là HTTP Node local; không coi kết quả của nó là nghiệm thu Nginx/container.
- **Google OAuth, SMTP, PayOS thật:** không kiểm thử ngoài; không gửi mail/tạo giao dịch thật. Bài thử reset dùng fixture SMTP của test sẵn có.
- **PayOS/Bluk RETURNED UI, tải đồng thời upstream chậm, browser ngoài Edge, desktop 1920×1080:** chưa chạy lại trong phiên này. Không kiểm tra mobile/tablet theo yêu cầu.
- **Toàn bộ backend specs, mọi route và URL ảnh ngoài:** chưa chạy lại toàn bộ, không sao chép số PASS của báo cáo cũ thành kết quả mới.

Sau kiểm tra, tracked source vẫn sạch, HEAD vẫn `80a4d47`; báo cáo cũ được giữ nguyên. Chỉ tạo báo cáo này và bằng chứng tạm mới; không thực hiện commit/push/deploy.

## 6. Bản sửa tối thiểu và kiểm tra lại — 27/12/2026

Thực hiện theo yêu cầu sửa tiếp sau audit. Branch vẫn `vutrang2`, HEAD vẫn `80a4d47`; thay đổi nằm trong **working tree chưa commit**. Báo cáo gốc `LOCAL-AUDIT.md` giữ nguyên SHA-256 đã ghi ở mục 1. Không chỉnh `.env`, dữ liệu preview, ảnh upload hoặc các schema QA cũ; không commit/push/deploy.

### 6.1. Thay đổi và kết quả xác minh từng lỗi

| Hạng mục | Sửa tối thiểu | Kiểm tra lại sau sửa |
| --- | --- | --- |
| BUG-01 — đổi mật khẩu | `AuthService.changePassword` cập nhật hash và tăng `session_version` trong cùng lệnh UPDATE; đối chiếu hash cũ ở điều kiện UPDATE để tránh hai yêu cầu ghi đè nhau. `AccountController` cấp cookie theo user/version vừa lưu, giữ response `{success:true}` và cờ cookie hiện có. | HTTP đổi password `201`, version từ 0 thành 1; cookie trước đổi `/auth/me` **401**, cookie mới **200**. Đổi sai password không cấp cookie/không thu hồi phiên hợp lệ. Hai yêu cầu đồng thời cùng password cũ chỉ một thành công. |
| BUG-01 — admin reset | Tăng `session_version` cùng cập nhật hash, không cấp cookie của khách cho admin. | Reset `200`; cả cookie cũ và cookie vừa được cấp khi đổi password đều **401**. Đăng nhập bằng password admin đặt thành công. |
| BUG-03 — checklist | Hiển thị đủ độ dài 6–72, chữ thường, chữ hoa, số, ký tự đặc biệt, không khoảng trắng, xác nhận khớp. **Không thay regex hoặc min/max backend.** | Edge với `abc1234` báo chưa đạt chữ hoa/ký tự đặc biệt, không còn 3/3 điều kiện đạt như trước. Password hợp lệ 6 ký tự đạt 7/7, submit UI thành công và `/auth/me` vẫn **200** bằng cookie trình duyệt tự nhận. Các ca thiếu hoa/thường, có khoảng trắng báo đúng điều kiện chưa đạt. |
| BUG-04 — validation | Thêm message tiếng Việt cho regex voucher code, promotion code, `minimumVipTier`, reset token. | Ba endpoint voucher/promotion/reset trả **400** với message tiếng Việt, không còn `must match` / `regular expression`. Kiểm tra trực tiếp DTO cho minimumVipTier cũng đạt; mã hợp lệ và policy password cũ vẫn được chấp nhận như trước. |
| BUG-06 — bìa fallback | Chỉ khóa kích thước/flex của fallback trong thẻ gợi ý giỏ trống bằng selector thắng được rule typography. | Edge desktop đo cả hai fallback **55×82px**, `flex-shrink:0`; đã xem ảnh sau sửa. Không đổi nguồn gợi ý hoặc lọc tồn kho ngoài phạm vi yêu cầu. |
| BUG-08 — nút ảnh admin | Ghi đè đúng các nút ảnh bìa/phụ, padding và SVG, không đổi toàn bộ button admin. | Nút xóa bìa **30×30px**, SVG **14px**; hai nút ảnh phụ cao **30px**, SVG **14px**. Đã xem ảnh vùng editor, không còn nút trống/icon bị ép hoặc chữ xuống ba dòng. Không bấm xóa/lưu ảnh. |
| BUG-07 — reviews fixture | Thêm `release_status` mặc định `on_sale` và `release_at` vào bảng books dựng tay của test. | Toàn bộ `reviews.postgres.spec.ts` **8/8 pass tính parent**, gồm ca related rating/count trước đó lỗi `42703`. Không thay production query của sách/review. |

Các nguồn thay đổi chính:

- `backend/src/modules/auth/auth.service.ts`, `backend/src/modules/account/account.controller.ts`.
- DTO trong `account/dto/save-voucher.dto.ts`, `promotions/dto/save-promotion.dto.ts`, `auth/auth.controller.ts`.
- `frontend/src/pages/account/SecurityPage.tsx`, `frontend/src/pages/commerce-version-a.css`, `frontend/src/admin-polish.css`.
- `backend/src/modules/reviews/reviews.postgres.spec.ts`.

### 6.2. Doanh thu: đã tái hiện trước khi sửa, không đổi cách cộng tiền

Thêm regression test `backend/src/modules/reporting/reporting.revenue.postgres.spec.ts`, chạy **trước khi sửa ReportingService** trên schema QA mới đã migrate. Pool test đặt timezone PostgreSQL **UTC**, còn report vẫn dùng `Asia/Ho_Chi_Minh` để kiểm tra độc lập ảnh hưởng timezone.

Dữ liệu gồm năm đơn hiện `completed`, tổng **1.600**, và một đơn `cancelled` không được tính. Mọi đơn đều nằm trong khoảng ngày rộng 60 ngày dùng để so với KPI Dashboard; có hai đơn completed cố ý thiếu history. Một đơn có hai dòng history completed; một đơn có history cũ nhưng updated_at mới; một đơn có history lúc 23:59 hôm trước theo +07. Không dùng KPI toàn thời gian để so trực tiếp kỳ 7 ngày.

| Kiểm tra trên cùng fixture | Trước sửa | Sau sửa |
| --- | ---: | ---: |
| KPI Dashboard toàn thời gian | 1.600 | 1.600 |
| Revenue trong khoảng bao phủ toàn bộ đơn QA | **1.000** | **1.600** |
| Tổng chart Dashboard 7 ngày | 700 | 900 |
| Revenue đúng cùng 7 ngày | 700 | 900 |
| Revenue chỉ ngày hiện tại theo +07 | 100 | 300 |

Test trước sửa thất bại thực sự tại `1000 !== 1600`, có diagnostic trong `.tmp/local-audit-fixes/revenue-before.log`. Test sau sửa đạt toàn bộ assertion, không skip.

**Phạm vi thay đổi:** `ReportingService` dùng chung một CTE thời điểm hoàn tất cho chart Dashboard và các truy vấn Revenue. Vẫn chỉ tính **order hiện `status='completed'`**, vẫn cộng **`orders.total`**, KPI Dashboard vẫn toàn thời gian, `from/to` và timezone báo cáo giữ nguyên. Với đơn có history, vẫn lấy completed history **sớm nhất** theo `created_at,id`; `LIMIT 1` giữ đúng một dòng mỗi order khi history trùng. Với đơn thiếu completed history, dùng `updated_at`, rồi `created_at` làm mốc dự phòng. Không thêm/sửa history hoặc backfill DB.

**Giới hạn của mốc dự phòng:** đó là thời điểm cuối cùng biết được của order, không khôi phục được ngày hoàn tất thật đã mất. Các order có history đầy đủ không bị chuyển ngày do updated_at mới. Nếu dữ liệu import có ngày hoàn tất chính xác, nên nhập history đúng để báo cáo dùng mốc đó. Thay đổi này xử lý bỏ sót dữ liệu bất toàn, không thay định nghĩa doanh thu hoặc coi đơn `approved`/`cancelled` là doanh thu.

Fixture `reporting.operational.spec.ts` bổ sung cột `updated_at` tương ứng bảng thật để tiếp tục kiểm tra Dashboard. Không thay kỳ hoặc nhãn UI doanh thu trong bản sửa này.

HTTP qua bản build cũng được chạy lại trên fixture audit:

- Một đơn giao thật qua mock-carrier: KPI/chart/Revenue đều **108.000**.
- Thêm completed thiếu history cùng kỳ: cả ba **118.000**, Revenue đếm 2 đơn.
- Thêm completed có hai history ở sát đầu ngày +07: cả ba **138.000**, Revenue đếm 3 đơn, không đếm trùng.
- Thêm completed 40 ngày trước và cancelled có history completed: KPI toàn thời gian **168.000**, chart/Revenue 7 ngày cùng **138.000**, đúng khác biệt kỳ; đơn cancelled không góp doanh thu.

### 6.3. Kiểm thử, build và phạm vi giữ nguyên

| Bộ kiểm tra sau sửa | Kết quả mới |
| --- | --- |
| `password-change.postgres`, `password-reset.postgres`, `reporting.revenue.postgres`, `reporting.operational`, `reviews.postgres` | **21/21 pass**, không skip, tính cả parent |
| `orders/voucher-validation` và `promotions/promotion-distribution.postgres` | **7/7 pass**, không skip |
| `integration-tests/shipping.e2e.cjs` | **14/14 pass**, không skip |
| Validation DTO và payload hợp lệ | Đạt |
| Harness HTTP/SQL/Edge desktop 1366×768 | `complete.ok=true`; mọi assertion đạt |
| `npm run typecheck --prefix backend` | Đạt |
| `npm run build --prefix backend` | Đạt |
| `npm run build --prefix frontend` | Đạt; còn cảnh báo bundle lớn như trước |

Tổng **42/42** test Node đã chạy đạt, không có skip. Đây là các bộ liên quan, không phải tuyên bố đã chạy toàn bộ backend specs.

Thêm hai file regression test lâu dài: `auth/password-change.postgres.spec.ts` và `reporting/reporting.revenue.postgres.spec.ts`. Để chạy lại nhóm chính, từ thư mục `backend`, đặt `TEST_DATABASE_URL` trỏ DB QA local rồi chạy:

```powershell
node --test --test-concurrency=1 -r ts-node/register src/modules/auth/password-change.postgres.spec.ts src/modules/auth/password-reset.postgres.spec.ts src/modules/reporting/reporting.revenue.postgres.spec.ts src/modules/reporting/reporting.operational.spec.ts src/modules/reviews/reviews.postgres.spec.ts
```

**Hành vi được giữ nguyên và kiểm chứng:** source Orders/Shipping, CustomerShipmentStatus/OrderDetailView và `clearCookie` không sửa. Luồng RETURNED vẫn cho gửi yêu cầu hủy **201**, admin duyệt **200**, giải phóng giữ kho, không hoàn tiền cho COD chưa trả. HTTP logout làm session trình duyệt hết hiệu lực; thử cookie qua HTTPS local thực vẫn xóa được. Không sửa lời dẫn hoàn tiền RETURNED hoặc các cải thiện khác ngoài danh sách yêu cầu.

**Bằng chứng sau sửa:** `.tmp/local-audit-fixes/` chứa `revenue-before.log`, `backend-related.log`, `voucher-promotion.log`, `shipping-e2e.log`, `validation.log`, `runtime.cjs/json/log`, log typecheck/build và ảnh desktop sau sửa. Harness được điều chỉnh từ script crosscheck để assert kết quả sau sửa; giữ nguyên mọi bằng chứng trong `.tmp/local-audit/` và `.tmp/local-audit-crosscheck/`.

API, carrier và trình duyệt kiểm tra dùng cổng local ngẫu nhiên, schema QA mới `bb_crosscheck_1798370524733` và schema carrier riêng; đã dừng tiến trình và drop riêng các schema do test tạo. Các giới hạn preview/Docker/dịch vụ thật ở mục 5 vẫn áp dụng; không dùng thao tác ghi trên DB preview để nghiệm thu.

## 7. Kiểm chứng Docker Compose + Nginx — 27/12/2026

### 7.1. Kiểm kê trước khi chạy và bảo toàn preview

Lúc bắt đầu Docker Engine chưa phản hồi; đã yêu cầu khởi động Docker Desktop theo chỉ dẫn người dùng. Sau khởi động, engine **28.5.1** hoạt động và các container có restart policy tự chạy lại. Không reset DB, không xóa volume hoặc di chuyển dữ liệu.

Đã kiểm kê trước khi `compose up`:

- PostgreSQL hệ thống trên host giữ `5432`; PostgreSQL QA host giữ `55432`.
- Container **`bluebook-preview-db-1`** healthy trên **`127.0.0.1:5433`**, mount **`bluebook-preview_postgres_data`**.
- Container **`bluebook-db-1`** ở trạng thái **Created**, có volume riêng **`bluebook_postgres_data`**; giữ nguyên trạng thái đó.
- Các project Docker khác trên máy được giữ nguyên. Cổng `3000/5173/4010` không có ứng dụng BlueBook chạy lúc đầu; các cổng QA mới `3088/5188/4088/55488` còn trống.

**Đã báo xung đột trước khi xử lý:** Compose mặc định lấy `DB_PORT=5433` từ môi trường local sẽ đụng DB preview. Chọn project và cổng QA mới thay vì dừng preview, dùng volume cũ hoặc chuyển dữ liệu.

Đọc preview bằng truy vấn chỉ đọc sau khi Docker lên cho kết quả khác lần audit trước:

- DB thực tế: **`bluebook_preview`**, timezone DB **UTC**.
- URL `backend/.env` hiện kết nối được và chọn đúng **`current_schema()=bb_catalog_trial_20261125`**, effective schemas `{bb_catalog_trial_20261125,public}`.
- Schema `bb_catalog_trial_20261125` có **43 bảng**, `mock_carrier` có **3 bảng**, `public` có **40 bảng**, cùng một số schema thử nghiệm cũ. Không còn cơ sở áp dụng nhận định “schema cấu hình không tồn tại, tự rơi về public” cho cụm Docker preview hiện tại.
- Đây là kết quả đọc DB; không có API preview ở `3000` để tuyên bố ứng dụng preview đang chạy với connection đó.

Sau nghiệm thu, đã kiểm tra mount của cả hai container BlueBook có sẵn vẫn như trước, không đổi volume; container `bluebook-db-1` vẫn Created. Diff source có cùng SHA-256 trước/sau lượt kiểm tra Docker, báo cáo gốc vẫn nguyên hash ở mục 1. Không chỉnh source hoặc `.env` trong lượt này.

### 7.2. Stack Docker QA riêng đang chạy

Dùng nguyên `docker-compose.yml`, Dockerfile backend/frontend và `frontend/nginx.conf` của repo, cộng override QA trong `.tmp/docker-audit/`; không sửa các file triển khai của repo. Override đặt connection, cổng, volume upload và các giá trị QA; bổ sung container mock-carrier bằng Dockerfile tạm chỉ đóng gói source hiện tại.

Project: **`bluebook-docker-qa-1798371218588`**.

| Service | Địa chỉ trên host | Runtime / trạng thái |
| --- | --- | --- |
| frontend | **http://127.0.0.1:5188** | Nginx **1.30.9**, healthy |
| backend | http://127.0.0.1:3088/api/health/ready | Node **v22.23.5**, healthy |
| mock-carrier | http://127.0.0.1:4088/health | Container riêng, healthy |
| db | `127.0.0.1:55488` | PostgreSQL **16.15**, healthy |

- DB ứng dụng: **`bluebook_docker_qa`**, schema `public`; carrier dùng schema `mock_carrier_qa` trong DB QA này. Đã truy vấn identity thật và kiểm tra backend env trỏ `db:5432/bluebook_docker_qa`.
- Volume DB mới: **`bluebook-docker-qa-1798371218588_postgres_data`**.
- Volume upload mới: **`bluebook-docker-qa-1798371218588_docker_qa_uploads`**, mount `/app/uploads`; **không bind `backend/uploads` của preview**.
- Dữ liệu trong stack là dữ liệu seed/fixture QA mới. Không copy/import bất kỳ dữ liệu preview nào.
- Build cả backend/frontend/carrier trong Docker thành công; `compose up -d --build --wait` hoàn tất. `nginx -t` bên trong container đạt. Không chỉ dùng lại `frontend/dist` hoặc proxy Node của lần audit trước.
- Stack và hai volume QA **được giữ lại đang chạy** để người dùng mở kiểm tra; không chạy `down -v`, prune hoặc xóa volume.

Lệnh quản lý đúng project QA (từ thư mục repo, cấu hình chứa giá trị QA nằm trong thư mục tạm được Git ignore):

```powershell
node .tmp/docker-audit/compose.cjs ps
node .tmp/docker-audit/compose.cjs up -d --wait
# Nếu cần dừng sau khi xem, lệnh này chỉ dừng project QA, giữ nguyên volume:
node .tmp/docker-audit/compose.cjs stop
```

### 7.3. Kết quả trực tiếp trên container qua Nginx

Toàn bộ request ứng dụng trong harness Docker đi qua **`http://127.0.0.1:5188/api/...`**, không đi qua proxy Node cũ. Kết quả:

| Hạng mục | Kết quả thực tế |
| --- | --- |
| Frontend `/` | **200**, header server Nginx |
| `/api/health`, `/api/health/ready`, `/api/books` | **200**, đi qua Nginx; direct backend health trên 3088 cũng **200** |
| Đăng nhập thường | Nhập email/password bằng **form thật** trên Edge desktop 1366×768; login thành công, reload hồ sơ và `/auth/me` vẫn **200** |
| Refresh URL sâu | `/books/7` và `/admin/orders/1` mở rồi reload qua Nginx vẫn render đúng nội dung tương ứng, không lỗi SPA 404 |
| Upload / phục vụ ảnh | Admin QA upload PNG qua `/api/admin/uploads` **201**; đọc `/api/uploads/<uuid>.png` qua Nginx **200**, `image/png`, so sánh byte khớp ảnh gốc; lưu trong volume upload QA |
| Đổi password / admin reset | Cookie trước đổi **401**, cookie mới **200**; admin reset làm cả cookie cũ và cookie vừa cấp **401**; đăng nhập password mới thành công |
| Checklist password | Case thiếu hoa/ký tự đặc biệt báo đúng điều kiện chưa đạt; password hợp lệ 6 ký tự đạt 7/7, submit UI thành công, phiên hiện tại vẫn **200** |
| Validation | Voucher/promotion code sai và reset token sai trả **400** bằng thông báo tiếng Việt |
| Fallback bìa giỏ trống | Cả hai thẻ **55×82px**, `flex-shrink:0`; đã xem ảnh Docker sau sửa |
| Nút ảnh admin | Bìa **30×30px**; nút ảnh phụ cao **30px**; SVG đều **14px**, đã xem ảnh vùng editor |
| Doanh thu cùng kỳ +07 | Đơn giao thật: KPI/chart/Revenue **108.000**; thêm completed thiếu history cùng kỳ: **118.000**; thêm history trùng đầu ngày +07: **138.000**, 3 đơn, không đếm trùng |
| Doanh thu khác kỳ có chủ đích | Thêm completed 40 ngày trước và cancelled: KPI toàn thời gian **168.000**, chart/Revenue cùng 7 ngày **138.000**, đúng phạm vi; DB chạy UTC vẫn nhóm ngày Việt Nam đúng |
| Logout | Cookie trình duyệt bị xóa; gọi `/auth/me` tiếp theo **401**; giữ nguyên code clearCookie |

**Luồng carrier trong Docker đã chạy thật:** khách tạo COD qua Nginx → admin duyệt → BlueBook gọi service `mock-carrier:4010` tạo vận đơn → driver HTTP đóng vai Postman gọi `PATCH /shipments/:trackingCode/status` qua cổng 4088 → container carrier gửi webhook qua network Compose tới `backend:3000` → xác nhận `delivery.state=SUCCEEDED` và DB/API/UI cập nhật.

- DELIVERED: đơn thành `completed`.
- RETURNED: đi qua nhánh giao thất bại/giao lại, có 8 event đúng thứ tự; order vẫn `approved`, `inventory_reserved=true`, COD `unpaid`, refund 0.
- Sau RETURNED, gửi yêu cầu hủy **201**, admin duyệt **200**, order `cancelled`, giữ kho được giải phóng, refund vẫn 0. Giữ nguyên nghiệp vụ đã yêu cầu.

Harness ghi `complete.ok=true`, mọi assertion đạt. Có một bài thử cookie HTTPS local có kiểm soát dùng Express/chứng chỉ QA đi kèm harness; **bài đó không phải TLS của Nginx Docker**. Stack nghiệm thu hiện phục vụ HTTP local với chế độ cookie development; chưa chứng nhận cấu hình HTTPS production.

### 7.4. Phân biệt ba nhóm kết quả test

| Nhóm | Nơi thực thi / database | Kết quả mới |
| --- | --- | --- |
| HTTP/UI Docker | Nginx + backend + mock-carrier container; DB Docker QA 55488, PostgreSQL 16.15 | Tất cả assertion ở mục 7.3 đạt |
| Backend regression dùng DB Docker | Test runner Node trên Windows, source hiện tại; kết nối PostgreSQL Docker QA **55488**, từng test tạo/drop schema riêng | **21/21 pass**, không skip: password change/reset, reporting revenue/operational, reviews |
| Shipping/carrier QA độc lập | Test runner và hai service trên host; PostgreSQL QA **55432**, schema/role thử nghiệm riêng, không dùng DB Docker hoặc preview | Shipping **14/14**, carrier **13/13 pass**, không skip |

Regression doanh thu chạy với PostgreSQL Docker cho diagnostic `dashboard=1600, all=1600, dashboardWeek=900, revenueWeek=900, today=300`. Fixture reviews cũng pass trên PostgreSQL 16 của Compose, không chỉ PostgreSQL 18 QA host của lần trước.

Không gộp 21 test source runner thành “test chạy bên trong backend container”. Kiểm tra cách ly quyền role carrier thuộc bộ shipping QA độc lập; carrier Docker QA hiện dùng schema riêng nhưng cùng DB user QA với backend, không tuyên bố đã nghiệm thu role least-privilege trong container.

### 7.5. Google login, SMTP, PayOS thật

| Tích hợp | Trạng thái và điều kiện còn thiếu |
| --- | --- |
| Google admin login | `backend/.env` đọc được `GOOGLE_CLIENT_ID` rỗng. Docker QA chủ động để client ID và admin allowlist trống. Endpoint thiếu config trả **401**; chưa có client ID/cấu hình origin hợp lệ và credential Google thật của tài khoản nằm trong allowlist để kiểm thử end-to-end. Đăng nhập email/password đã được kiểm chứng riêng. |
| SMTP reset password | File local chưa có SMTP host/from; Docker QA chủ động vô hiệu hóa SMTP. Request reset trả **503** fail-closed. Cần relay/TLS phù hợp, `SMTP_HOST`, `SMTP_FROM`, port hợp lệ; user/pass nếu relay yêu cầu và phải có đủ cặp. URL reset có thể dùng `PASSWORD_RESET_BASE_URL` hoặc fallback `FRONTEND_ORIGIN` đúng host; không bắt buộc một biến riêng nếu fallback đúng. Chưa gửi email thật. |
| PayOS thật | Nhóm khóa ở `.env` gốc có giá trị nhưng chưa xác minh tính hợp lệ; **Docker QA chủ động đặt ba khóa trống**. Cần khóa môi trường đích hợp lệ, return/cancel URL cùng host người dùng đăng nhập và endpoint webhook provider truy cập được; địa chỉ loopback local không phải endpoint webhook công khai. Chưa tạo link/giao dịch thanh toán thật hoặc xác minh callback từ PayOS. |

Không coi việc cố ý tắt tích hợp ngoài ở stack QA là lỗi mới của source; không nâng kết quả COD/mock-carrier thành nghiệm thu PayOS hoặc hãng vận chuyển thật.

### 7.6. Bằng chứng và trạng thái bàn giao

Bằng chứng mới nằm riêng trong **`.tmp/docker-audit/`**: `before.json`, `preview-before.txt`, `environment-current.log`, `compose-up.log`, `containers-verified.json`, `runtime.json/log`, ảnh desktop đăng nhập/checklist/giỏ/ảnh admin/RETURNED, `docker-db-backend-tests.log`, `qa-shipping-e2e.log`, `qa-carrier.log`. Cấu hình QA và khóa sinh mới được giữ trong file tạm bị ignore; không ghi giá trị secret vào báo cáo/tool output.

Script kiểm tra mount ban đầu so sánh mảng theo thứ tự và gặp khác biệt thứ tự Docker trả về; đã sửa **script tạm** để so theo destination. Kết quả cuối xác nhận cùng mount/volume, không có thay đổi dữ liệu hoặc thao tác xử lý volume từ tình huống này.

**Bàn giao:** mở **http://127.0.0.1:5188** để xem bản Docker QA đang chạy. Preview `5433` và các volume cũ được giữ nguyên. Không sửa thêm source, không xóa ảnh, không reset/chuyển dữ liệu preview, không commit/push/deploy.

## 8. Sửa các lỗi còn mở và kiểm tra lại trước khi push — 27/12/2026

Phạm vi: những lỗi ứng dụng còn lại trong báo cáo đã tái hiện được, sau bản `f660a07`. Người dùng đã yêu cầu sửa và push lên `BlueBook-v2/vutrang2`. Không tự điền credential Google/SMTP/PayOS, không tạo thanh toán/gửi email thật, không chỉnh DB preview.

### 8.1. Đã tái hiện trước sửa, xác minh sau sửa

Đo bản Docker cũ trước khi rebuild và bản mới sau rebuild, cùng Edge desktop **1366×768**, cùng các fixture trong **DB Docker QA**. Có ảnh trước/sau và JSON kết quả riêng.

| Mục | Trước sửa | Sau sửa / phạm vi thay đổi |
| --- | --- | --- |
| BUG-05: link hoàn tiền RETURNED | COD chưa trả, không có refund vẫn hiện link “Xem tình trạng hoàn tiền” | Chỉ hiện khi `order.refund` tồn tại. COD chưa trả: 0 link. Fixture trình duyệt đã trả tiền nhưng chưa có refund: vẫn 0 link. Có refund: 1 link. Không suy từ trạng thái RETURNED hoặc phương thức thanh toán ra việc đã có hoàn tiền. |
| BUG-05: mã/tên vận chuyển | Banner RETURNED không có tracking; một số trạng thái render mã provider thô | Header hiển thị tên thân thiện và mã tracking cho mọi shipment không thuộc đơn đã kết thúc. Dùng chung `shippingProviderLabel` với timeline; mock hiển thị `Mock Shipping`. |
| LOW-01: sidebar | Nav cao 580px nhưng nội dung 652px; hai mục cuối không nằm trọn trong vùng nhìn ban đầu | Chỉ giảm khoảng cách và chiều cao item ở desktop có chiều cao ≤800px. Ở 1366×768, nội dung vừa 580px, **11/11** link hiện trọn, gồm Doanh thu và Yêu cầu rút tiền. Giữ khả năng cuộn khi chiều cao nhỏ hơn. |
| LOW-02: nhãn | Inventory có “Units trong kho”; nhãn/ghi chú Revenue còn “Legacy” | Inventory: “Tổng số cuốn trong kho”; fallback Revenue: “Không xác định”, ghi chú tiếng Việt. Giữ nguyên code nội bộ `LEGACY`, số liệu và cách phân nhóm. UI và API không còn chữ Legacy trong ca fallback. |
| LOW-03: phản hồi quản lý user | Lưu hồ sơ thành công nhưng không có toast | Có toast thành công cho lưu tên, đổi ảnh, khóa/mở tài khoản; có toast lỗi khi thao tác thất bại; xóa lỗi cũ khi bắt đầu thao tác mới. Đã xác minh từng thao tác trên user QA. |
| LOW-04: bảng khuyến mãi | Badge “Tất cả hạng” xuống dòng, cao khoảng 44.5px; khoảng ngày có thể bị ngắt | Badge và ô ngày dùng nowrap trong bảng; badge cùng fixture còn khoảng 27.3px; ngày nằm cùng dòng, body không tràn ngang. Giữ vùng cuộn bên trong bảng cho dữ liệu dài. |
| LOW-05: HTTP quyền admin | Guest 401, customer đã đăng nhập cũng 401, admin 200 | **Guest 401, customer 403, admin 200**. Chỉ đổi exception cho trường hợp đã xác thực nhưng thiếu quyền; không mở quyền truy cập. Cập nhật assertion liên quan trong shipping, notifications và campaign specs. |

Hai ca hoàn tiền “đã trả nhưng chưa refund” và “có refund” được thử bằng **response fixture riêng của trình duyệt** trên endpoint đọc đơn QA, không tạo tiền/thanh toán/refund thật hoặc sửa policy backend. Ca COD RETURNED không refund dùng đơn tạo qua API thật và webhook mock-carrier thật trong Docker.

Đã kiểm tra UI vẫn có nút **Yêu cầu hủy** cho RETURNED theo policy hiện tại; không sửa OrdersService hoặc quá trình hủy/hoàn kho. Không thay đổi `clearCookie` hoặc luật mật khẩu/doanh thu đã sửa trước đó.

### 8.2. Những mục không đổi vì không phải lỗi cần sửa source

- **LOW-06:** giữ nguyên hợp đồng `404 Shipment not found` khi đơn hợp lệ chưa có shipment; frontend đã phân biệt và xử lý empty state. Truy vấn lại vẫn đúng 404. Không đổi contract chỉ để loại một dòng DevTools Console.
- **CODE-RISK-01/02:** không thêm CORS credentials cho mô hình cùng origin hoặc sửa clearCookie đã chứng minh hoạt động.
- **CODE-RISK-03:** row lock khi gọi carrier là rủi ro tải/độ trễ đã nêu; chưa tái hiện sự cố cần sửa. Giữ transaction/idempotency và xác minh lại test outage/retry, không đưa một refactor vận chuyển vào bản sửa UI.
- **CODE-RISK-04:** không xóa campaign source hoặc ảnh upload dựa trên suy đoán “mồ côi”. Chỉ upload ảnh fixture mới vào volume QA để kiểm tra phản hồi UI; không đụng ảnh preview.
- **Google/SMTP/PayOS thật:** các điều kiện còn thiếu ở mục 7.5 vẫn áp dụng; không coi test mock/COD là nghiệm thu tích hợp thật.

### 8.3. Kết quả kiểm tra sau sửa

| Kiểm tra | Kết quả |
| --- | --- |
| Backend regression: password change/reset, reporting revenue/operational, reviews, shipping domain/integration, notifications, campaign contracts | **69/69 pass**, không skip |
| Shipping E2E, hai tiến trình riêng và DB role/schema QA riêng | **14/14 pass**, không skip |
| Mock-carrier DB/HTTP/retry | **13/13 pass**, không skip |
| Edge qua Nginx Docker | Tất cả assertion đạt, không có `pageerror` |
| Backend build và typecheck | Đạt |
| Frontend build | Đạt, còn cảnh báo bundle lớn đã có trước |
| Rebuild Docker và health | Cả backend/frontend/carrier build thành công, **4/4 service healthy** |

Tổng **96/96 test Node** trong các bộ đã chạy đạt, tính cả parent, không có skip. Không tuyên bố đã chạy mọi test trong repo hoặc kiểm tra mobile/tablet.

Các test Node chạy trên host, kết nối PostgreSQL 16 Docker QA, mỗi bộ tạo/drop schema riêng; shipping E2E còn tạo role carrier QA riêng. Kiểm tra UI/HTTP chạy trực tiếp với Nginx và backend/carrier container. Không ghi vào DB preview.

### 8.4. Điều chỉnh cổng QA local, bảo toàn dữ liệu

Sau khi bật lại Docker Desktop, container DB QA healthy nhưng không publish được cổng 55488. Restart riêng DB QA không khắc phục; khi Docker thử bind lại đã trả lỗi quyền socket. `netsh interface ipv4 show excludedportrange protocol=tcp` cho thấy Windows đang dành riêng dải **55400–55499**.

Đã báo xung đột trước khi đổi cổng; kiểm tra **15488** còn bind được rồi chỉ thay `DB_PORT` và metadata trong `.tmp/docker-audit/`. Container DB QA được recreate để áp dụng publish port, **giữ nguyên volume `bluebook-docker-qa-1798371218588_postgres_data`**, database `bluebook_docker_qa` và mọi dữ liệu QA. Không sửa `.env` hoặc Compose nguồn của repo, không xóa/reset volume, không đổi cổng DB preview 5433. Web QA vẫn **http://127.0.0.1:5188**.

### 8.5. Bằng chứng và giới hạn

`.tmp/remaining-fixes/` chứa `before.json/log`, `after.json/log`, ảnh `before-*` / `after-*`, `backend-tests.log`, `shipping-e2e.log`, `carrier.log`, log build/typecheck/Docker cùng script QA. Báo cáo `LOCAL-AUDIT.md` vẫn giữ nguyên SHA-256 ở mục 1.

Các lỗi ứng dụng được liệt kê ở bảng 8.1 đã sửa và xác minh lại. Những mục phụ thuộc credential, domain triển khai, SMTP relay, webhook công khai và dịch vụ thật vẫn cần nghiệm thu trên môi trường đích. Không bổ sung credential giả hoặc công bố secret trong báo cáo.
