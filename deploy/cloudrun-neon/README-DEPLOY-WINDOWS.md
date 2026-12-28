# Hướng dẫn tự triển khai BlueBook-v2 trên Windows PowerShell (Cloud Run Starter Tier + Neon PostgreSQL)

> Tài liệu bàn giao trên nhánh `deploy/cloudrun-neon-handover` (tách từ commit `fceb4b2` của nhánh `vutrang2`).
> Nhánh này **đã tích hợp sẵn** các thay đổi triển khai tối thiểu, tệp `.gcloudignore`, mẫu biến môi trường dùng placeholder và bộ script đóng gói/triển khai/sao lưu trong `deploy/cloudrun-neon/`.
> **Không chứa bất kỳ mật khẩu, chuỗi kết nối hay khóa bí mật thật nào.**

---

## 1. Thành phần bàn giao & phân biệt ĐÃ áp dụng vs MỚI CHỈ đề xuất

### Các tệp đã có sẵn trên nhánh `deploy/cloudrun-neon-handover`
- Cấu hình đóng gói Cloud Run: `backend/.gcloudignore`, `mock-carrier/.gcloudignore`, `.gitignore` (bổ sung chặn `backend/public_web/` và `*.env.yaml`).
- Code tối thiểu cho Cloud Run + Neon + ảnh bền vững:
  - `backend/src/database/database.module.ts`, `backend/src/database/migrations.ts`, `backend/src/main.ts`, `backend/src/modules/shipping/shipping.provider.ts`
  - `backend/src/modules/uploads/*`, `backend/src/modules/account/account.controller.ts`, `backend/src/modules/auth/password-change.postgres.spec.ts`
  - `mock-carrier/src/config.cjs`, `mock-carrier/src/database.cjs`, `mock-carrier/src/main.cjs`
- Script & tài liệu trong `deploy/cloudrun-neon/`:
  - `bluebook.env.example.yaml` & `mock-carrier.env.example.yaml` — mẫu biến môi trường dùng placeholder.
  - `deploy-cloudrun.ps1` — đóng gói frontend/backend/`mock-carrier`, deploy lên Cloud Run Starter Tier và tự động nối URL webhook hai chiều.
  - `import-sql.mjs` — nạp `database/demo/01-catalog-demo.sql` và `02-promotions-demo-optional.sql` qua Node.js + `pg` với TLS nghiêm ngặt (không bắt buộc cài `psql`).
  - `export-import-uploads.mjs` — sao lưu/khôi phục bảng ảnh `uploaded_files` (`BYTEA`) hoặc chuyển ảnh cục bộ từ `backend/uploads/` lên Neon.
  - `backup-restore-rollback.ps1` — sao lưu/khôi phục DB Neon (`pg_dump`/`pg_restore`), sao lưu/khôi phục ảnh và rollback Cloud Run revision.
  - `VERIFICATION-SUMMARY.md` — tóm tắt bằng chứng kiểm chứng thực tế Chặng 1–4 và bộ demo `fceb4b2`.

### Phân biệt rõ: ĐÃ áp dụng & kiểm thử vs MỚI CHỈ đề xuất

| Hạng mục | Trạng thái | Chi tiết & phạm vi |
| :--- | :--- | :--- |
| Kết nối Neon bằng `pg` với TLS nghiêm ngặt (`rejectUnauthorized: true`), `DATABASE_SCHEMA` tùy chọn, `connectionTimeoutMillis: 20000` | **Đã áp dụng & kiểm thử thật** | [`backend/src/database/database.module.ts`](../../backend/src/database/database.module.ts), [`mock-carrier/src/database.cjs`](../../mock-carrier/src/database.cjs) — TLSv1.3 `authorized: true`, đánh thức sau >5 phút nghỉ thành công. |
| `mock-carrier`: đọc `PORT \|\| MOCK_PORT`, bind `0.0.0.0`, `db.on('error')` tránh crash khi Neon ngủ, `server.requestTimeout = 45000` | **Đã áp dụng & kiểm thử thật** | [`mock-carrier/src/config.cjs`](../../mock-carrier/src/config.cjs), [`mock-carrier/src/database.cjs`](../../mock-carrier/src/database.cjs), [`mock-carrier/src/main.cjs`](../../mock-carrier/src/main.cjs). |
| Phục vụ Frontend build (`public_web/`) + `/api` trên cùng origin, fallback URL sâu `index.html`, listen `0.0.0.0:$PORT` | **Đã áp dụng & kiểm thử thật** | [`backend/src/main.ts`](../../backend/src/main.ts) — kiểm thử `/`, `/assets/*`, `/books/7`, `/account/profile`, `/reset-password`, `/admin/orders`, `404` JSON cho `/api/*`, cookie `HttpOnly; Secure; SameSite=Lax`. |
| Nâng timeout gọi tạo vận đơn sang `SHIPPING_TIMEOUT_MS` (mặc định `25000` ms) | **Đã áp dụng & kiểm thử thật** | [`backend/src/modules/shipping/shipping.provider.ts`](../../backend/src/modules/shipping/shipping.provider.ts). |
| Lưu ảnh upload bền vững vào bảng `uploaded_files` (`BYTEA`), `memoryStorage`, giới hạn `5 MB x 5 ảnh`, dọn ảnh mồ côi | **Đã áp dụng & kiểm thử thật** | Migration `version_a_durable_uploads_bytea` + `backend/src/modules/uploads/*` + `account.controller.ts`. Đã kiểm chứng khớp SHA-256 sau khi tạo revision Cloud Run mới và xóa ảnh mồ côi (`404`). |
| Neo đường dẫn gốc `/src/` trong `backend/.gcloudignore` và `/test/` trong `mock-carrier/.gcloudignore` | **Đã áp dụng & kiểm thử thật** | Ngăn lỗi `src/` không có `/` làm xóa nhầm `node_modules/google-auth-library/build/src/`. |
| **Tác vụ nền định kỳ khi Cloud Run scale-to-zero** (`PaymentsService` 30s `expireDueOrders`, `NotificationsService` 60s `releaseDue`, `PromotionsService` 60s `distributeDuePromotions`) | **Mới chỉ ĐỀ XUẤT (CHƯA có trên nhánh này)** | Cả 3 job chạy 1 lượt lúc container khởi động nhưng **dừng khi container ngủ**. Đề xuất: bổ sung gọi **lazy catch-up có throttle 30–60s** ở các endpoint đọc/checkout/thông báo/voucher, hoặc dùng cron HTTP miễn phí ngoài nếu cần đúng từng phút. |
| **Hủy link thanh toán payOS qua `setImmediate`** trong `PaymentsService.cancelActive()` | **Mới chỉ ĐỀ XUẤT (CHƯA có trên nhánh này)** | Sau khi trả HTTP response trên Cloud Run, CPU có thể bị hạ xung ngay khiến `setImmediate` bị ngắt giữa chừng. Đề xuất: đổi sang `await` với timeout ngắn (3–5 giây) trong `try/catch` trước khi trả response (sau khi commit DB). |
| **Chuyển ảnh sang Object Storage ngoài** (Cloudflare R2 hoặc Neon Object Storage nếu tài khoản Neon cá nhân có cấp sẵn 5 GB) | **Mới chỉ ĐỀ XUẤT (CHƯA có trên nhánh này)** | Phù hợp khi tổng dung lượng ảnh vượt vài trăm MB (vượt hợp lý so với trần 1 GB/project của Neon Free). |
| **Google Login, SMTP đặt lại mật khẩu, payOS thật** | **CHƯA kiểm chứng thực tế** | Hướng dẫn cấu hình & kiểm thử tách riêng tại Mục 7. |

---

## 2. Chuẩn bị công cụ trên Windows PowerShell

Mở **Windows PowerShell** (hoặc Windows Terminal → PowerShell) và kiểm tra:

```powershell
node -v        # Cần Node.js 22.x LTS (khớp runtime nodejs22 trên Cloud Run)
npm -v
git --version
gcloud --version
```

- **Node.js 22 LTS**: `https://nodejs.org/`
- **Git for Windows**: `https://git-scm.com/download/win`
- **Google Cloud CLI (`gcloud`)**: `https://cloud.google.com/sdk/docs/install` (nếu `gcloud alpha run deploy --help` báo thiếu `alpha`, chạy `gcloud components install alpha`).
- **PostgreSQL Command Line Tools (`pg_dump`, `pg_restore`, `psql`)** *(tùy chọn, dùng khi sao lưu/khôi phục toàn bộ DB)*: `https://www.postgresql.org/download/windows/`. *(Để nạp `database/demo/*.sql`, bạn có thể dùng ngay `deploy/cloudrun-neon/import-sql.mjs` mà không cần cài `psql`.)*

---

## 3. Đăng nhập Google Cloud & chọn project Starter Tier

> **Lưu ý:** Không bật billing và không chạy `gcloud services enable` trên project No-cost Starter Tier (`fine-return-r3zd3`). Cloud Run đã được mở sẵn.

```powershell
gcloud auth login
gcloud config set project fine-return-r3zd3
gcloud config set run/region asia-southeast1

gcloud config list --format="table(core.account,core.project,run.region)"
gcloud run services list --region=asia-southeast1 --project=fine-return-r3zd3 --limit=20
```

---

## 4. Tạo Neon PostgreSQL thuộc tài khoản cá nhân của bạn

1. Đăng nhập miễn phí tại `https://console.neon.tech/` (gói Neon Free không yêu cầu thẻ tín dụng: 1 GB/project, 100 CU-giờ/tháng, tự ngủ sau 5 phút).
2. Chọn **New Project**:
   - **Project name**: ví dụ `bluebook-prod`
   - **PostgreSQL version**: `18` (hoặc `17`/`16`)
   - **Cloud & Region**: **AWS — Asia Pacific (Singapore) `aws-ap-southeast-1`**
3. Mở mục **Connect**:
   - **Tắt** *Connection pooling* để lấy **Direct connection** (hostname **KHÔNG** chứa `-pooler`).
   - Sao chép chuỗi kết nối có `?sslmode=verify-full`:
     `postgresql://<NEON_USER>:<NEON_PASSWORD>@<EP_DIRECT>.ap-southeast-1.aws.neon.tech/neondb?sslmode=verify-full`

---

## 5. Lấy nhánh `deploy/cloudrun-neon-handover` & tạo file biến môi trường ngoài Git

### 5.1. Checkout nhánh bàn giao trên máy Windows

```powershell
cd D:\path\to\BlueBook-v2
git fetch origin deploy/cloudrun-neon-handover
git checkout deploy/cloudrun-neon-handover
git log -n 2 --oneline
```

### 5.2. Tạo file env YAML NGOÀI thư mục repo & khóa quyền truy cập Windows

```powershell
$SecretsDir = "$HOME\.bluebook-secrets"
New-Item -ItemType Directory -Force -Path $SecretsDir | Out-Null

Copy-Item ".\deploy\cloudrun-neon\mock-carrier.env.example.yaml" "$SecretsDir\mock-carrier.env.yaml"
Copy-Item ".\deploy\cloudrun-neon\bluebook.env.example.yaml" "$SecretsDir\bluebook.env.yaml"

# Sinh 3 khóa ngẫu nhiên cục bộ trên máy bạn (KHÔNG dán vào chat hoặc Git)
function New-HexSecret([int]$Bytes = 32) {
  $buf = New-Object byte[] $Bytes
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($buf)
  return ([BitConverter]::ToString($buf) -replace '-', '').ToLowerInvariant()
}
Write-Host "SESSION_SECRET (64 hex): $(New-HexSecret 32)"
Write-Host "CARRIER_API_KEY        : bb-carrier-$(New-HexSecret 16)"
Write-Host "WEBHOOK_SECRET         : bb-webhook-$(New-HexSecret 16)"
```

Mở `$HOME\.bluebook-secrets\mock-carrier.env.yaml` và `$HOME\.bluebook-secrets\bluebook.env.yaml`, điền giá trị theo bảng nguồn sau:

| Biến môi trường | Dịch vụ | Nguồn lấy / Quy tắc |
| :--- | :--- | :--- |
| `DATABASE_URL` / `MOCK_DATABASE_URL` | Cả 2 | Chuỗi **Direct connection** từ Neon Console (`aws-ap-southeast-1`, không có `-pooler`, giữ `?sslmode=verify-full`). |
| `DATABASE_SCHEMA` | BlueBook | Tên schema riêng, ví dụ `bluebook_prod` (tách khỏi `mock_carrier`). |
| `MOCK_DATABASE_SCHEMA` | `mock-carrier` | Tên schema riêng, ví dụ `mock_carrier_prod` (dùng schema sạch để tránh xung đột `idempotency_key`). |
| `SESSION_SECRET` | BlueBook | Chuỗi ngẫu nhiên ≥ 32 ký tự vừa sinh ở trên (bắt buộc khi `NODE_ENV=production`). |
| `ADMIN_EMAILS` | BlueBook | Email Gmail quản trị cho Google Login (nhiều email cách nhau bằng dấu phẩy). |
| `MOCK_API_KEY` & `SHIPPING_API_KEY` | Cả 2 | Phải giống hệt nhau (`CARRIER_API_KEY`); cũng dùng làm header `X-API-Key` khi gọi Postman tới `mock-carrier`. |
| `MOCK_BLUEBOOK_WEBHOOK_SECRET` & `SHIPPING_WEBHOOK_SECRET` | Cả 2 | Phải giống hệt nhau (`WEBHOOK_SECRET`). |
| `FRONTEND_ORIGIN`, `SHIPPING_API_URL`, `MOCK_BLUEBOOK_WEBHOOK_URL` | Cả 2 | Lần deploy đầu giữ placeholder trong file mẫu; bước `-Target wire-urls` sẽ tự điền URL Cloud Run thật. |
| `SHIPPING_TIMEOUT_MS` / `MOCK_WEBHOOK_TIMEOUT_MS` | Cả 2 | `"25000"` (ms) để đủ biên độ khi Cloud Run hoặc Neon vừa thức dậy. |

Khóa quyền thư mục bí mật trên Windows (chỉ tài khoản hiện tại được đọc):
```powershell
icacls "$SecretsDir" /inheritance:r /grant:r "$($env:USERNAME):(OI)(CI)F"
```

---

## 6. Triển khai, chạy migrations, nạp dữ liệu & kiểm tra

### 6.1. Triển khai cả `mock-carrier` và `bluebook-app`, tự động nối URL webhook

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass

.\deploy\cloudrun-neon\deploy-cloudrun.ps1 -Target all `
  -ProjectId "fine-return-r3zd3" `
  -Region "asia-southeast1" `
  -BlueBookService "bluebook-app" `
  -MockCarrierService "bluebook-mock-carrier" `
  -BlueBookEnvFile "$HOME\.bluebook-secrets\bluebook.env.yaml" `
  -MockCarrierEnvFile "$HOME\.bluebook-secrets\mock-carrier.env.yaml"
```

Khi `bluebook-app` khởi động lần đầu, NestJS sẽ tự tạo schema `bluebook_prod` (nếu chưa có) và chạy toàn bộ **28 migrations** (27 migration nhánh `vutrang2` + `version_a_durable_uploads_bytea`).

> **Lưu ý dev cục bộ:** Script chạy `npm --prefix backend prune --omit=dev` để gói nén nhẹ (~74 MB, thấp hơn trần `250 MiB` của `--run-upload`). Khi cần chạy lệnh dev/test ở máy cá nhân sau đó, chạy lại `npm --prefix backend ci`.

### 6.2. Nạp dữ liệu vào Neon

#### Cách A: Nạp bộ catalog demo từ `database/demo/` (152 sách, 41 danh mục, 180 tác giả, 145 `book_images`, 1 mã `DEMO_CATALOG_10`)
```powershell
$env:DATABASE_URL = Read-Host "Dan Neon Direct URL (sslmode=verify-full)"
$env:DATABASE_SCHEMA = "bluebook_prod"

node .\deploy\cloudrun-neon\import-sql.mjs `
  database\demo\01-catalog-demo.sql `
  database\demo\02-promotions-demo-optional.sql

Remove-Item Env:DATABASE_URL, Env:DATABASE_SCHEMA
```

#### Cách B: Nạp dữ liệu từ PostgreSQL local thật + ảnh `backend/uploads/` cục bộ
```powershell
# 1. Xuất từ Postgres local
pg_dump --format=custom --no-owner --no-privileges `
  --file="$HOME\bluebook-backups\local-bluebook.dump" `
  "postgresql://bluebook:<LOCAL_PASS>@localhost:5432/bluebook"

# 2. Khôi phục lên Neon
$env:DATABASE_URL = Read-Host "Dan Neon Direct URL"
pg_restore --no-owner --no-privileges --clean --if-exists --single-transaction `
  --dbname="$env:DATABASE_URL" "$HOME\bluebook-backups\local-bluebook.dump"

# 3. Đưa các ảnh cũ trong backend\uploads\ vào bảng uploaded_files (BYTEA)
$env:DATABASE_SCHEMA = "bluebook_prod"   # bỏ nếu dùng schema public
node .\deploy\cloudrun-neon\export-import-uploads.mjs import backend\uploads
Remove-Item Env:DATABASE_URL, Env:DATABASE_SCHEMA
```

### 6.3. Kiểm tra sau khi triển khai

```powershell
$BB = (gcloud run services describe bluebook-app --format="value(status.url)" --project=fine-return-r3zd3 --region=asia-southeast1 --quiet).Trim()
$MC = (gcloud run services describe bluebook-mock-carrier --format="value(status.url)" --project=fine-return-r3zd3 --region=asia-southeast1 --quiet).Trim()

Invoke-RestMethod "$BB/api/health/ready"
Invoke-RestMethod "$MC/health"
(Invoke-RestMethod "$BB/api/books?limit=5").total
Invoke-RestMethod "$BB/api/promotions/discover"
(Invoke-WebRequest "$BB/books/7").StatusCode
(Invoke-WebRequest "$BB/admin/orders").StatusCode
```

Kiểm thử luồng COD đầu-cuối:
1. Mở `$BB`, đăng ký 1 tài khoản khách giả, tạo đơn COD cho sách `id=7` (có thể thử mã `DEMO_CATALOG_10`).
2. Đăng nhập quản trị tại `$BB/admin` → duyệt đơn (`approved`) → tạo vận đơn → lấy `trackingCode` dạng `BB-...`.
3. Dùng Postman gửi `PATCH $MC/shipments/<trackingCode>/status` kèm header `X-API-Key: <MOCK_API_KEY>` và body `{"status":"PICKED_UP","description":"Shipper da lay hang"}` (lần lượt `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`) → xác nhận `"delivery": { "state": "SUCCEEDED", "httpStatus": 201 }`, đơn chuyển `completed` và thanh toán COD thành `paid`.

---

## 7. Cấu hình & kiểm thử riêng: Google Login, SMTP và payOS (CHƯA kiểm chứng trong đợt test)

> Không tạo giao dịch thật hoặc gửi email thật cho đến khi bạn tự hoàn tất các bước dưới đây trên tài khoản của mình.

### 7.1. Google Login (quản trị viên)
1. Mở [Google Cloud Console — Credentials](https://console.cloud.google.com/apis/credentials?project=fine-return-r3zd3&utm_source=antigravity) → tạo **OAuth 2.0 Client ID (Web application)**.
2. Thêm chính xác origin Cloud Run của BlueBook (không có `/` cuối, ví dụ `https://bluebook-app-...run.app`) vào **Authorized JavaScript origins** (nếu gắn thêm tên miền `.cloud.run` miễn phí thì thêm cả origin đó).
3. Cập nhật `GOOGLE_CLIENT_ID` và `ADMIN_EMAILS` trong `$HOME\.bluebook-secrets\bluebook.env.yaml` rồi chạy:
   ```powershell
   gcloud run services update bluebook-app `
     --env-vars-file="$HOME\.bluebook-secrets\bluebook.env.yaml" `
     --project=fine-return-r3zd3 --region=asia-southeast1 --quiet
   ```
4. Mở `$BB` → bấm Tài khoản → đăng nhập Google bằng Gmail đã khai báo trong `ADMIN_EMAILS` → kiểm tra truy cập `/admin` và tải lại trang.

### 7.2. SMTP đặt lại mật khẩu
1. Cấu hình `SMTP_HOST`, `SMTP_PORT` (`587` hoặc `465`), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `PASSWORD_RESET_BASE_URL=https://<BLUEBOOK_URL>` trong `bluebook.env.yaml` và cập nhật bằng `--env-vars-file`.
2. Kiểm thử: dùng 1 tài khoản khách cục bộ đăng ký bằng email thử của bạn → bấm *Quên mật khẩu* → nhận link `/reset-password?token=...` → đổi mật khẩu → xác nhận phiên cũ bị thu hồi và mật khẩu cũ không còn đăng nhập được.

### 7.3. payOS thật
1. Lấy `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` tại `https://my.payos.vn/` và đăng ký **Webhook URL** là `https://<BLUEBOOK_URL>/api/payments/payos/webhook`.
2. Điền đủ `PAYOS_*` (`RETURN_URL`, `CANCEL_URL`, `WEBHOOK_URL`) vào `bluebook.env.yaml` và cập nhật bằng `--env-vars-file`.
3. **Lưu ý trước khi chạy payOS thật**: cân nhắc áp dụng 2 đề xuất ở Mục 1 (*lazy catch-up* cho `expireDueOrders()` và đổi `setImmediate` trong `PaymentsService.cancelActive()` sang `await` timeout ngắn) để tránh lệch nghiệp vụ khi Cloud Run scale-to-zero.

---

## 8. Sao lưu, khôi phục & quay lại bản trước (Rollback)

### 8.1. Sao lưu & khôi phục Neon DB + ảnh `uploaded_files`
```powershell
$env:DATABASE_URL = Read-Host "Dan Neon Direct URL"

# Sao lưu toàn bộ schema (đã bao gồm bảng uploaded_files chứa ảnh BYTEA)
.\deploy\cloudrun-neon\backup-restore-rollback.ps1 -Action BackupDb `
  -BackupDir "$HOME\bluebook-backups" -Schema "bluebook_prod"

# (Tùy chọn) Xuất riêng từng tệp ảnh từ bảng uploaded_files ra thư mục ảnh
.\deploy\cloudrun-neon\backup-restore-rollback.ps1 -Action BackupUploads `
  -BackupDir "$HOME\bluebook-backups" -Schema "bluebook_prod"

# Khôi phục DB từ file .dump (khuyến nghị thử trên 1 Neon Branch mới trước)
.\deploy\cloudrun-neon\backup-restore-rollback.ps1 -Action RestoreDb `
  -DumpFile "$HOME\bluebook-backups\bluebook-neon-<TIMESTAMP>.dump"

# Khôi phục riêng thư mục ảnh vào bảng uploaded_files
.\deploy\cloudrun-neon\backup-restore-rollback.ps1 -Action RestoreUploads `
  -UploadsFolder "$HOME\bluebook-backups\uploads-<TIMESTAMP>" -Schema "bluebook_prod"

Remove-Item Env:DATABASE_URL
```

*(Mẹo trên Neon: trước khi chạy migration/import lớn, mở Neon Console → **Branches → Create Branch** từ `main` để tạo snapshot tức thì.)*

### 8.2. Quay lại bản trước nếu deploy Cloud Run lỗi (Rollback < 10 giây)
```powershell
# 1. Xem các revision ổn định gần nhất
.\deploy\cloudrun-neon\backup-restore-rollback.ps1 -Action ListRevisions -ServiceName "bluebook-app"

# 2. Chuyển ngay 100% lưu lượng quay lại revision ổn định trước đó
.\deploy\cloudrun-neon\backup-restore-rollback.ps1 -Action Rollback `
  -ServiceName "bluebook-app" -RevisionName "bluebook-app-00001-xxx"
```

### 8.3. Xem log khi container gặp lỗi khởi động
```powershell
gcloud logging read `
  'resource.type="cloud_run_revision" AND resource.labels.service_name="bluebook-app"' `
  --limit=40 --format="value(timestamp,severity,textPayload)" `
  --project=fine-return-r3zd3 --quiet
```
