# VNU-IS Winter Lights 2026 — Backend Handoff Document

> **Gửi:** Project Lead / Dev 01 — Frontend  
> **Người bàn giao:** Dev 02 — Backend  
> **Repo:** `Logm12/christmas_khud`  
> **Branch bàn giao:** `feat/backend` (tách trực tiếp từ `origin/main` commit `7980414`, không ghi đè `main`)  
> **Trạng thái:** Sẵn sàng Review PR, Merge & Tích hợp với `feat/frontend`

---

## 1. Tóm tắt phạm vi đã hoàn thành

Toàn bộ phần Backend đã được triển khai trên nền baseline **Next.js `16.5.0`** (`cacheComponents: true`) và đồng bộ **100%** với bộ hợp đồng dữ liệu (`shared/contracts/`) mà FE/Lead đã đề xuất trên `origin/feat/frontend`:

| Hạng mục | Đường dẫn | Trạng thái |
|---|---|---|
| **Shared Contracts (đồng bộ nguyên bản từ `feat/frontend`)** | `shared/contracts/*` | Hoàn tất — zero merge conflict |
| **Database Schema, Indexes, RLS Deny-All & 5 Atomic RPCs** | `db/migrations/001..003*.sql`, `db/seed_staging.sql` | Hoàn tất & đã chạy thực tế trên Supabase |
| **Server Core Utilities** (clock, projection zero-leak, keyword filter, CSRF, HMAC visitor cookie, Postgres rate limiter, Supabase Auth + allowlist, Supabase store) | `lib/server/*` | Hoàn tất |
| **Public REST APIs (6 endpoints)** | `app/api/config`, `app/api/wishes`, `app/api/wishes/[id]/like`, `app/api/wishes/[id]/reports` | Hoàn tất |
| **Admin REST APIs (7 endpoints)** | `app/api/admin/login`, `session`, `logout`, `wishes`, `wishes/[id]`, `reports`, `reports/[wishId]` | Hoàn tất |
| **Unit & P0 API/Security Test Suite** | `tests/unit/server-core.test.ts`, `tests/api/p0-backend.test.ts` | 21/21 tests pass |
| **Tài liệu vận hành & Env Template** | `.env.example`, `docs/ADMIN_RUNBOOK.md`, `docs/BACKEND_MASTERPLAN.md` | Hoàn tất |

### Các file nền của `main` được chỉnh tối thiểu (không đụng UI/assets/docs/i18n gốc)
- `package.json` & `package-lock.json`: chỉ thêm 3 dependency runtime của BE (`@supabase/supabase-js`, `zod`, `server-only`).
- `next.config.ts`: giữ nguyên `cacheComponents: true`, `partialPrefetching: true`, `turbopack`; bổ sung security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) và `Cache-Control: no-store` cho `/api/*`.
- `vitest.config.ts`: giữ nguyên config của FE; thêm alias mock `server-only` cho môi trường test Node.

---

## 2. Xác nhận đồng bộ Contract & Bảo mật P0

1. **Mốc Reveal & Đồng hồ Server:** `2026-12-24 00:00 ICT (Asia/Ho_Chi_Minh)` = `2026-12-23T17:00:00Z`, luôn dùng đồng hồ server (không tin đồng hồ client).
2. **Zero-Leak Tên thật & Email:**
   - Trước mốc reveal (`revealed: false`): `GET /api/wishes` chỉ trả `sender_nickname`, `recipient_nickname`; `sender_real_name` và `recipient_real_name` bắt buộc là `null` (thậm chí không select từ SQL trước mốc).
   - Sau mốc reveal (`revealed: true`): chỉ bài `status = 'approved'` mới mở `sender_real_name` (khi `sender_consent_reveal = true`) và `recipient_real_name` (chỉ khi `recipient_consent_status = 'verified'` và env `REVEAL_RECIPIENT_ENABLED=true`).
   - `recipient_email`: **không bao giờ** xuất hiện trong bất kỳ public response nào; trên Admin API chỉ trả boolean `has_recipient_email`.
3. **Kiểm duyệt & Idempotency:**
   - Mọi lời chúc gửi mới chỉ lưu `status = 'pending'`; Zod `.strict()` chặn hoàn toàn mass-assignment (`status`, `recipient_consent_status`, `role`).
   - `POST /api/wishes` và `POST /api/wishes/[id]/reports` kiểm tra `Idempotency-Key` + SHA-256 request hash: retry cùng key & body trả kết quả cũ (`201`), cùng key khác body trả `409 CONFLICT`.
   - Bộ lọc từ khóa (`lib/server/keyword-filter.ts`) chuẩn hóa Unicode/NFKC, bỏ zero-width, bỏ dấu tiếng Việt, fold leetspeak, chặn từ khóa vi phạm và SĐT/email dán vào nội dung công khai với thông báo trung tính `422 CONTENT_BLOCKED` (không tiết lộ từ khóa).
4. **Thả tim, Báo cáo & Soft-Delete nguyên tử (PostgreSQL RPCs):**
   - `PUT`/`DELETE /api/wishes/[id]/like` idempotent, tính số tim chính xác từ DB qua `rpc_put_like` / `rpc_delete_like` + cookie ẩn danh `wl_vid` (`HttpOnly`, HMAC-SHA256).
   - `POST /api/wishes/[id]/reports` hỗ trợ đủ 5 lý do (`other` bắt buộc `details`), chống lặp open report (`409`), không tự ẩn bài theo ngưỡng, không bao giờ lộ `reporter_hash`.
   - `PATCH /api/admin/wishes/[id]` (`approve`/`reject`/`hide`/`delete`) kiểm tra state machine chặt (`409` khi chuyển sai trạng thái); `delete` thực hiện **soft-delete + xóa trắng toàn bộ PII** (`[deleted]`, `recipient_email = NULL`, `recipient_consent_status = 'declined'`).
   - `PATCH /api/admin/reports/[wishId]` (`retain`/`hide`/`delete`) xử lý trạng thái bài + đóng toàn bộ open report + ghi `audit_logs` trong **1 transaction nguyên tử**.
5. **Admin Auth & RLS Deny-All:**
   - Toàn bộ 6 bảng DB bật `FORCE ROW LEVEL SECURITY` và thu hồi quyền `anon`/`authenticated`; chỉ truy cập qua `service_role` / `sb_secret_...` ở tầng server.
   - `POST /api/admin/login` hỗ trợ cả **username ngắn lẫn email** qua `admin_allowlist` + Supabase Auth, cấp cookie `wl_admin_session` (`HttpOnly`, `SameSite=Lax`, `Secure` trên prod), có rate limit chống brute-force và CSRF `Origin` check.
6. **Donation Safe Default:** `GET /api/config` trả `donation.enabled = false` và các trường `qr_image_url`, `recipient_unit`, `account_holder`, `transfer_note`, `official_source_url` đều `null` cho đến khi Lead/BCH bật trên Vercel Env Vars.

---

## 3. Bằng chứng kiểm thử đã thực hiện

### 3.1. Kiểm thử tự động trên `feat/backend`
- `npx next typegen` → **PASS**
- `npm run lint` (`eslint`) → **PASS** (0 lỗi, 0 cảnh báo)
- `npx tsc --noEmit` → **PASS** (0 lỗi)
- `npm test` (`vitest run`) → **PASS (21/21 tests)**:
  - `tests/i18n.test.ts` (2/2 — giữ nguyên test FE)
  - `tests/unit/server-core.test.ts` (12/12 — mốc reveal `-1s / -1ms / 0s / +1s`, zero-leak projection, keyword filter bypass, cursor, CSRF, `SUPABASE_URL` normalization)
  - `tests/api/p0-backend.test.ts` (7/7 — chạy trực tiếp toàn bộ 13 Route Handlers và xác thực mọi JSON response bằng chính runtime parsers của FE: `parseCampaignConfig`, `parseCreateWishResponse`, `parseWishListResponse`, `parseLikeWishResponse`, `parseCreateReportResponse`, `parseAdminSessionResponse`, `parseAdminWishListResponse`, `parseAdminWishModerationResponse`, `parseAdminReportListResponse`, `parseAdminReportModerationResponse`)

### 3.2. Kiểm thử trực tiếp trên Supabase thật (Sandbox)
- Chạy thành công `001_init_schema.sql`, `002_rls_and_indexes.sql`, `003_rpc_functions.sql`, `seed_staging.sql`.
- Kiểm chứng live:
  - Query `wishes` qua `sb_secret_...`: `200 OK` (đọc đủ 3 bản ghi seed).
  - Query `wishes` qua `sb_publishable_...` (kiểm tra P0 RLS): `401 permission denied for table wishes (42501)`.
  - Query `admin_allowlist` & gọi RPC `rpc_put_like`: `200 OK`.
  - Test thủ công các endpoint trên `http://localhost:3000/api/*` (Thunder Client + trình duyệt) kết nối trực tiếp tới Supabase hoạt động ổn định.

---

## 4. Hướng dẫn nhanh cho Dev FE khi tích hợp

1. **Merge & cài package mới:** Sau khi merge `feat/backend` (hoặc rebase `feat/frontend`), chạy `npm install` (hoặc `npm install --legacy-peer-deps` nếu gặp peer warning của ESLint 10 trên `main`).
2. **Tắt Mock Adapter để dùng API thật:** Đặt `NEXT_PUBLIC_USE_MOCK_API=false` (hoặc bỏ biến này) trong `.env.local`; `lib/client/api-client.ts` đã khớp 100% URL, HTTP method, header `Idempotency-Key`, và schema response của tất cả 13 endpoint.
3. **Cấu hình `.env.local`:** Copy từ `.env.example` → `.env.local` và điền key Supabase theo hướng dẫn mục 3 của `docs/ADMIN_RUNBOOK.md` *(lưu ý giao diện Supabase 2026 dùng `Publishable key` `sb_publishable_...` cho `SUPABASE_ANON_KEY` và `Secret key` `sb_secret_...` cho `SUPABASE_SERVICE_ROLE_KEY`; `SUPABASE_URL` tự động chuẩn hóa bỏ `/rest/v1/` nếu copy nhầm từ Data API)*.
4. **Test UI sau mốc Reveal trên local:** Tạm đặt `REVEAL_AT_ISO=2020-01-01T00:00:00Z` trong `.env.local` và restart `npm run dev`.

---

## 5. 4 hạng mục cần Project Lead chốt / thực hiện trước Go-Live Production

Vì hạ tầng chính thức (GitHub org/repo owner, Supabase & Vercel Staging/Production) thuộc quản lý của Lead, còn 4 đầu mục sau cần Lead xác nhận hoặc cùng phối hợp triển khai:

1. **Luồng xác minh `recipient_consent_status` (`pending` → `verified` / `declined`):**
   - Đã hoàn tất trên nhánh `integration`: bổ sung migration `004_recipient_consent_and_report_rpc.sql` (`recipient_consent_tokens` + `rpc_respond_recipient_consent`), `lib/server/email.ts` (Resend API), `GET`/`POST /api/consent`, `POST /api/admin/wishes/[id]/resend-consent`, và trang công khai `/consent`.
   - Khi admin duyệt bài có `recipient_email`, hệ thống tự tạo token 30 ngày và gửi liên kết xác nhận; dù người nhận đồng ý sớm, tên thật vẫn **chỉ** hiển thị từ mốc Giáng sinh `2026-12-24 00:00 ICT`.
   - *Cần Lead cấu hình trước Go-Live:* Điền `APP_BASE_URL`, `RESEND_API_KEY`, và `EMAIL_FROM` trên Vercel (nếu bỏ trống, hệ thống skip gửi mail an toàn mà không làm lỗi thao tác duyệt).
2. **Bộ từ khóa cấm chính thức (`lib/server/blocked-keywords.ts`):**
   - Hiện đang sử dụng danh sách khởi điểm tiếng Việt/Anh + regex chặn SĐT/email trong nội dung công khai. Lead có thể gửi danh sách chính thức để BE cập nhật thêm nếu cần.
3. **Thiết lập Staging & Production (Supabase + Vercel) & Load Smoke Test:**
   - Tạo 2 project Supabase tách biệt (Staging & Production), chạy lần lượt `db/migrations/001..003` và tạo tài khoản admin theo `docs/ADMIN_RUNBOOK.md`.
   - Gắn env vars trên Vercel (Staging & Production tách biệt), sau đó hai dev cùng chạy smoke test & load test mục tiêu 20–50 concurrent requests trên Staging.
4. **QR Quyên góp Mùa đông ấm & Chính sách xóa dữ liệu sau chiến dịch:**
   - Giữ `DONATION_ENABLED=false` trên Production cho đến khi Lead/BCH xác nhận chính thức hình ảnh QR và thông tin chuyển khoản.
   - Chốt ngày xóa DB/backup sau khi kết thúc chiến dịch và kênh tiếp nhận yêu cầu gỡ bài.

---

## 6. Tài liệu đính kèm

- [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) — Sơ đồ kiến trúc tổng thể, ERD cơ sở dữ liệu, sequence diagram (luồng reveal & moderation), state machine và bảng phòng thủ bảo mật.
- [ADMIN_RUNBOOK.md](./ADMIN_RUNBOOK.md) — Hướng dẫn từng bước thiết lập Supabase (giao diện 2026), chạy migration, tạo/thu hồi admin, cấu hình Vercel Env Vars, bật QR và rollback.
- [BACKEND_MASTERPLAN.md](./BACKEND_MASTERPLAN.md) — Kiến trúc tổng thể, phạm vi và checklist triển khai BE.
- [`.env.example`](../.env.example) — Template đầy đủ biến môi trường (không chứa secret).
