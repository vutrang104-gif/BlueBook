# Tóm tắt kết quả kiểm chứng thực tế: BlueBook-v2 trên Cloud Run Starter Tier + Neon PostgreSQL

- **Ngày kiểm chứng:** 28/12/2026
- **Môi trường thử nghiệm:** Google Cloud No-cost Starter Tier (`fine-return-r3zd3`, `asia-southeast1`) + Neon Free PostgreSQL (`aws-ap-southeast-1`, Postgres 18.7)
- **Commit nền:** `fceb4b2` (*Add catalog-only demo data seed package for cloud test*, trên nhánh `vutrang2`)

---

## 1. Bảng kết quả theo từng chặng

| Chặng | Phạm vi đã chạy thực tế | Bằng chứng & số liệu đo |
| :--- | :--- | :--- |
| **Chặng 1 — Cloud Run → Neon (`pg@8.13.0`, TLS nghiêm ngặt)** | Deploy `pg-neon-test` (`nodejs22`, `--no-build --run-upload`), ghi/đọc `_stage1_probe.probes`, kiểm tra `new Client({ connectionString })`, để nghỉ 5 phút 26 giây rồi gọi lại. | **Đạt.** `TLSv1.3` (`TLS_AES_256_GCM_SHA384`), `authorized: true`, CN `*.c-7.ap-southeast-1.aws.neon.tech` (Let's Encrypt). Trước ngủ: `connectMs = 81 ms`, `totalMs = 177 ms`. Sau >5 phút nghỉ: `connectMs = 694 ms`, tổng HTTP `2.14 s`, dữ liệu còn nguyên, `idleErrorsSeen = []`. |
| **Chặng 2 — Tương thích DB dự án trên `pg` từ Cloud Run** | Chạy nguyên bản **27/27 migration** của nhánh `vutrang2` trên `bb_stage2_test`, chạy lại lần 2, kiểm tra `COLLATE "vi-x-icu"`, `BEGIN/ROLLBACK/COMMIT`, `SELECT FOR UPDATE`, `pg_advisory_xact_lock`, `REPEATABLE READ READ ONLY`, và hàm `openDatabase` nguyên bản của `mock-carrier` trên `mc_stage2_test`. | **Đạt.** 27/27 migration hoàn tất trong `737 ms` (43 bảng), chạy lại lần 2 bỏ qua 27/27. `vi-x-icu` (`collprovider = 'i'`) sắp đúng thứ tự tiếng Việt. `ROLLBACK` hoàn tồn kho `42 → 53 → 42`, `COMMIT` lưu `45`. `openDatabase` của `mock-carrier` tự tạo schema sở hữu bởi `current_user` trong `75 ms`; `public` sạch 0 bảng. |
| **Chặng 3 — Backend NestJS + `mock-carrier` & luồng COD** | Deploy `mock-carrier-test` và `bluebook-app-test` (gộp backend + frontend build) lên Cloud Run `asia-southeast1`, chạy luồng đơn COD dữ liệu giả. | **Đạt.** Cookie phiên `HttpOnly; Secure; SameSite=Lax`, `AdminGuard` chặn khách `HTTP 403`. Tạo đơn COD → duyệt → tạo vận đơn trên `mock-carrier-test` → 4 lệnh `PATCH` kiểu Postman (`PICKED_UP`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`) đều đẩy webhook về BlueBook với `SUCCEEDED / HTTP 201` → đơn tự chuyển `completed`, thanh toán COD chuyển `paid`. |
| **Chặng 4 — Same-origin SPA, ảnh bền vững, giới hạn tài nguyên** | Kiểm thử `/`, `/assets/*`, refresh URL sâu (`/books/7`, `/account/profile`, `/reset-password`, `/admin/orders`), 404 JSON cho `/api/*`, upload PNG vào `uploaded_files` (`BYTEA`), tạo revision Cloud Run mới, tải lại ảnh & xóa ảnh mồ côi. | **Đạt.** URL sâu trả `200 text/html` (`no-cache`), asset trả `immutable`, `/api/*` sai trả `404 application/json`. Ảnh upload giữ nguyên 100% SHA-256 sau khi tạo revision mới; đổi avatar xóa ảnh cũ (`404`). Gói upload `bluebook-app`: nén `.tar.gz` **74 MB** (trần `250 MiB`), RAM `512 MiB`, CPU `1 vCPU`, timeout `300 s`, cold-start NestJS+SPA `3.1 s`. |
| **Bổ sung — Bộ dữ liệu demo `fceb4b2` (`database/demo/`)** | Tạo schema cô lập `bb_demo_catalog` + `mc_demo_catalog`, chạy 28 migrations, nạp nguyên bản `01-catalog-demo.sql` và `02-promotions-demo-optional.sql` (giữ nguyên toàn bộ SQL guard), kiểm tra giao diện desktop và luồng COD. | **Đạt.** Khớp 100% `manifest.json`: 41 `categories`, 180 `authors`, 152 `books`, 198 `book_authors`, 145 `book_images`, 1 `promotions` (`DEMO_CATALOG_10`) + 8 `promotion_books`. Giao diện desktop (`/`, `/books`, `/books/7`, `/books/139`, `/books/164`, `/vouchers`) không có ảnh vỡ, 7 sách `image_url = NULL` hiển thị khung fallback sạch; luồng COD trên `bb_demo_catalog` ↔ `mc_demo_catalog` không xung đột `idempotency_key`. |

---

## 2. Kết luận phân loại (A / B / C)

- **A. Đã chứng minh chạy được thực tế:** BlueBook (React/Vite + NestJS gộp cùng origin) và `mock-carrier` riêng trên Cloud Run Starter Tier (`asia-southeast1`) + Neon Free PostgreSQL Singapore (`pg@8.13.0`, TLS nghiêm ngặt), trọn bộ migrations, `COLLATE "vi-x-icu"`, transaction/lock, SPA refresh URL sâu, luồng COD + webhook `mock-carrier`, bộ catalog demo `fceb4b2`, và lưu ảnh upload bền vững qua restart/redeploy bằng bảng `uploaded_files` (`BYTEA`).
- **B. Khả thi có điều kiện:**
  - Google Login, SMTP đặt lại mật khẩu và payOS thật **chưa kiểm chứng trong đợt test** (cần cấu hình credential/dịch vụ ngoài theo Mục 7 của `README-DEPLOY-WINDOWS.md`).
  - Bí mật trên Starter Tier nạp qua `--env-vars-file` (lưu dưới dạng env var của Cloud Run revision, không có Cloud Secret Manager).
  - Các tác vụ nền `setInterval` và `setImmediate` hủy link payOS bị ảnh hưởng khi Cloud Run scale-to-zero (xem Mục 1 của `README-DEPLOY-WINDOWS.md` cho thay đổi đề xuất).
  - Lưu ảnh `BYTEA` phù hợp quy mô đồ án (trần Neon Free `1 GB`/project); nếu lượng ảnh lớn cần chuyển sang Object Storage ngoài.
- **C. Bị chặn trên No-cost Starter Tier:**
  - Cloud SQL Developer Edition nội bộ của Starter Tier (`bluebook-pg-test`) không kết nối trực tiếp được bằng `pg` (`ipv4Enabled: false`, `patch --assign-ip` trả `403`, `gcloud sql users` trả `INVALID_ARGUMENT`).
  - Cloud Secret Manager (`--set-secrets`), Cloud Storage, Cloud Scheduler và Cloud Build custom Dockerfile bị khóa trên gói No-cost Starter Tier (phải nâng cấp gói có billing mới bật được).
