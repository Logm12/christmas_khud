# VNU-IS Winter Lights 2026 — Backend Masterplan (Aligned with FE/Lead Baseline)

> **Vai trò:** Dev 02 — Backend  
> **Repo:** `Logm12/christmas_khud`  
> **Branch phát triển:** `feat/backend` (tách từ `origin/main`, không push/merge thẳng vào `main` khi chưa được duyệt)  
> **Baseline:** Next.js `16.5.0` App Router (`cacheComponents: true`) + TypeScript + Supabase PostgreSQL + Supabase Auth (Admin) + Vercel  
> **Contract đồng bộ 100% với:** `origin/feat/frontend` (`shared/contracts/`)

---

## 1. Các nguyên tắc P0 & Đồng bộ nghiệp vụ với FE/Lead

1. **Mốc Reveal & Đồng hồ Server:** `2026-12-24 00:00 ICT` (`Asia/Ho_Chi_Minh`) = `2026-12-23T17:00:00Z`. Luôn tính theo giờ server, không tin thời gian từ client.
2. **Hai lớp tên (Nickname + Real Name) & Zero-Leak:**
   - Gửi lời chúc yêu cầu `sender_nickname` (1–30), `sender_real_name` (1–50), `recipient_nickname` (1–30), `recipient_real_name` (1–50), `sender_consent_reveal: true`, và tùy chọn `recipient_email` (≤254).
   - **Trước mốc reveal:** Public wall chỉ trả `sender_nickname` và `recipient_nickname`; `sender_real_name` và `recipient_real_name` bắt buộc là `null` (thậm chí không select từ SQL trước mốc).
   - **Sau mốc reveal:** Chỉ bài `status = 'approved'` mới reveal: `sender_real_name` mở khi `sender_consent_reveal = true`; `recipient_real_name` chỉ mở khi `recipient_consent_status = 'verified'` (và `REVEAL_RECIPIENT_ENABLED=true`).
   - **`recipient_email` bảo mật tuyệt đối:** Không bao giờ trả ra public API; trên Admin API chỉ trả boolean `has_recipient_email`.
3. **Soft-Delete & Redact PII:** `action: "delete"` đặt `status = 'deleted'`, `deleted_at = now()`, và xóa trắng `title`, `message`, `sender_nickname`, `sender_real_name`, `recipient_nickname`, `recipient_real_name` thành `[deleted]`, `recipient_email = NULL`, `recipient_consent_status = 'declined'`.
4. **Admin Auth (Username + Email):** Hỗ trợ đăng nhập bằng cả **username ngắn** lẫn **email** qua `admin_allowlist` + Supabase Auth `signInWithPassword`, cookie `HttpOnly`.
5. **RLS Deny-All & No-Store:** Mọi bảng DB bật `FORCE ROW LEVEL SECURITY` chặn hoàn toàn `anon`/`authenticated`; mọi route `/api/*` trả `Cache-Control: no-store`.
6. **Donation Safe Default:** Quản lý qua Vercel Environment Variables (`DONATION_ENABLED=false` mặc định, khớp tên trường `qr_image_url`, `recipient_unit`, `account_holder`, `transfer_note`, `official_source_url`).

---

## 2. Cấu trúc file Backend trên `feat/backend`

- `shared/contracts/` — đồng bộ nguyên bản từ `origin/feat/frontend` (zero merge conflict khi gộp PR).
- `db/migrations/` — `001_init_schema.sql`, `002_rls_and_indexes.sql`, `003_rpc_functions.sql` + `db/seed_staging.sql`.
- `lib/server/` — `env.ts`, `clock.ts`, `hash.ts`, `errors.ts`, `validation.ts`, `csrf.ts`, `visitor.ts`, `blocked-keywords.ts`, `keyword-filter.ts`, `projection.ts`, `rate-limit.ts`, `auth.ts`, `store/` (`types.ts`, `supabase-store.ts`, `index.ts`).
- `app/api/` — 13 REST endpoints (6 Public + 7 Admin), tương thích Next.js 16.5 `cacheComponents: true`.
- `tests/` — `tests/unit/server-core.test.ts`, `tests/api/p0-backend.test.ts` (kiểm chứng mọi response bằng chính runtime parsers của `shared/contracts/`), giữ nguyên `tests/i18n.test.ts` của FE.
- `docs/ADMIN_RUNBOOK.md`, `.env.example`.

---

## 3. Checklist trạng thái triển khai

- [x] Sync `main` với `origin/main` (Next.js 16.5.0 baseline) & tạo branch riêng `feat/backend`
- [x] Đồng bộ `shared/contracts/` 100% với `origin/feat/frontend`
- [x] Migrations PostgreSQL (`001`–`003`) + RLS deny-all + 5 RPC nguyên tử + `seed_staging.sql`
- [x] Toàn bộ tầng `lib/server/` + Supabase store
- [x] Toàn bộ 13 Public & Admin API Route Handlers (tương thích Next.js 16.5)
- [x] Bộ test unit + P0 API/Security (verify qua FE parsers) + `lint`, `tsc --noEmit`, `build`
- [ ] Tạo Supabase Staging/Prod & chạy `db/migrations/001..003` (khi triển khai)
- [ ] Gắn Vercel Env Vars & smoke test Staging theo `docs/ADMIN_RUNBOOK.md`
