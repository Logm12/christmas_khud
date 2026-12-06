# VNU-IS Winter Lights 2026 — Backend Deployment & Admin Runbook

Hướng dẫn thiết lập Supabase (Staging & Production tách biệt), chạy SQL migrations, tạo tài khoản admin, cấu hình Vercel Env Vars, bật QR quyên góp và rollback.

---

## 1. Thiết lập Supabase (2 project tách biệt: Staging & Production)

> **P0 Security:** Không dùng chung DB, env vars hay tài khoản admin giữa Staging và Production.

1. Tạo project Supabase mới (region `ap-southeast-1`).
2. Vào **SQL Editor**, chạy lần lượt **đúng thứ tự**:
   1. `db/migrations/001_init_schema.sql`
   2. `db/migrations/002_rls_and_indexes.sql`
   3. `db/migrations/003_rpc_functions.sql`
   4. `db/migrations/004_recipient_consent_and_report_rpc.sql`
3. *(Chỉ cho Staging — KHÔNG chạy trên Production)*: Chạy `db/seed_staging.sql` để tạo dữ liệu thử nghiệm.
4. **Kiểm chứng RLS deny-all (P0):**
   ```bash
   curl -i "$SUPABASE_URL/rest/v1/wishes?select=*" \
     -H "apikey: $SUPABASE_ANON_KEY"
   ```
   *(Dùng `Publishable key` `sb_publishable_...` hoặc legacy `anon` key đều test được.)*  
   Kỳ vọng: bị từ chối quyền truy cập (`401`/`403` permission denied).

---

## 2. Tạo tài khoản Admin (Cấp trước — Không đăng ký public)

1. Supabase Dashboard → **Authentication → Providers → Email**: tắt **Allow new users to sign up**.
2. **Authentication → Users → Add user**: tạo user với email & mật khẩu mạnh, bật **Auto Confirm User**, copy **User UID**.
3. Thêm vào bảng `admin_allowlist`:
   ```sql
   INSERT INTO public.admin_allowlist (auth_user_id, username, email, role, is_active)
   VALUES (
     '<PASTE-AUTH-USER-UUID>',
     'mod01',
     'mod01@vnuis-winterlights.internal',
     'admin',
     true
   );
   ```
   > Admin đăng nhập bằng `mod01` hoặc `mod01@vnuis-winterlights.internal` đều được.
4. **Thu hồi quyền admin khẩn cấp:**
   ```sql
   UPDATE public.admin_allowlist SET is_active = false WHERE username = 'mod01';
   ```

---

## 3. Cấu hình Env Local & Vercel Environment Variables

- **Chạy local:** Copy `.env.example` thành `.env.local` (KHÔNG sửa/dán key thật vào `.env.example` vì file này được commit lên Git).
- **Cách lấy 3 key trên Supabase Dashboard (giao diện 2026 mới):**
  - `SUPABASE_URL`: **Settings → Integrations → Data API** (hoặc nút xanh **Connect** trên thanh trên cùng) → `https://<project-ref>.supabase.co`.
  - `SUPABASE_ANON_KEY`: **Settings → API Keys → Publishable key** (`sb_publishable_...`, tên mới thay cho legacy `anon` key).
  - `SUPABASE_SERVICE_ROLE_KEY`: **Settings → API Keys → Secret keys** (`sb_secret_...`, tên mới thay cho legacy `service_role` key). *(Bộ key cũ nằm ở nút **View legacy API keys** vẫn dùng được nếu cần.)*

Điền theo `.env.example` (riêng biệt Staging và Production trên Vercel):

| Biến | Staging | Production | Ghi chú |
|---|---|---|---|
| `SUPABASE_URL` | Project URL Staging | Project URL Prod | Lấy từ **Data API** / **Connect** |
| `SUPABASE_ANON_KEY` | Publishable key Staging (`sb_publishable_...`) | Publishable key Prod | Dùng server-side cho `signInWithPassword` |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key Staging (`sb_secret_...`) | Secret key Prod | **KHÔNG dùng prefix `NEXT_PUBLIC_`** |
| `COOKIE_SECRET` | `openssl rand -hex 32` | `openssl rand -hex 32` (khác staging) | HMAC visitor/reporter/IP hash |
| `ADMIN_SESSION_SECRET` | `openssl rand -hex 32` | `openssl rand -hex 32` | Mã hóa AES-256-GCM cookie phiên admin |
| `APP_ALLOWED_ORIGINS` | `https://<staging>` | `https://<prod>` | CSRF origin allowlist |
| `APP_BASE_URL` | `https://<staging>` | `https://<prod>` | URL gốc tạo link xác nhận email `/consent` |
| `RESEND_API_KEY` | Resend API key (tùy chọn) | Resend API key | Gửi email xác nhận đồng ý người nhận |
| `EMAIL_FROM` | `Winter Lights <noreply@...>` | `Winter Lights <noreply@...>` | Email gửi đi (domain đã verify trên Resend) |
| `REVEAL_AT_ISO` | `2026-12-23T17:00:00Z` | **`2026-12-23T17:00:00Z`** | `2026-12-24 00:00 ICT` |
| `REVEAL_RECIPIENT_ENABLED` | `true` | `true` hoặc `false` | Chỉ ảnh hưởng bài đã `recipient_consent_status='verified'` |
| `DONATION_ENABLED` | `false` | **`false`** | Chỉ bật khi Lead/BCH xác nhận QR |

---

## 4. Quy trình bật QR Quyên góp (S07 Mùa đông ấm)

Chỉ bật sau khi Project Lead & BCH xác nhận QR chính thức:
1. Đặt trên Vercel Production:
   - `DONATION_ENABLED=true`
   - `DONATION_QR_IMAGE_URL=...`
   - `DONATION_RECIPIENT_UNIT=...`
   - `DONATION_ACCOUNT_HOLDER=...`
   - `DONATION_TRANSFER_NOTE=...`
   - `DONATION_OFFICIAL_SOURCE_URL=...`
2. Redeploy Production và kiểm tra `GET /api/config`.

---

## 5. Rollback & Backup

- **Rollback ứng dụng:** Vercel → **Deployments** → **Promote to Production** bản ổn định gần nhất.
- **Backup DB:** Bật Daily Backups trên Supabase và tạo snapshot trước mốc reveal `24/12/2026`.
