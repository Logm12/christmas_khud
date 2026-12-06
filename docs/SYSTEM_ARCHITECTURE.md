# VNU-IS Winter Lights 2026 — System Architecture

Tài liệu mô tả trực quan kiến trúc tổng thể, luồng dữ liệu, mô hình cơ sở dữ liệu, vòng đời trạng thái và các lớp bảo mật P0 của hệ thống **VNU-IS Winter Lights 2026** (Next.js `16.5.0` App Router + Supabase PostgreSQL/Auth + Vercel).

---

## 1. Kiến trúc tổng thể (High-Level Architecture)

Hệ thống thiết kế theo mô hình **monolith gọn nhẹ trên 1 repo Next.js**, tối ưu độ ổn định cho chiến dịch ~1.000 sinh viên (không dùng microservice, không cần Redis rời; mọi thao tác nguyên tử & rate limit chạy trực tiếp trên PostgreSQL).

```mermaid
flowchart TB
    subgraph Client["Trình duyệt người dùng (Mobile / Desktop)"]
        PublicUI["Public UI (S01-S07) - app/(public)/*"]
        AdminUI["Admin UI (S08) - app/admin/*"]
        ApiClient["Typed REST Client - lib/client/api-client.ts"]
        SharedFE["shared/contracts/*"]
    end

    subgraph Vercel["Vercel — Next.js 16.5 App Router (Same-Origin)"]
        subgraph ApiLayer["app/api/* (13 Route Handlers — Cache-Control: no-store)"]
            PubApi["Public APIs (6): config, wishes, like, reports"]
            AdmApi["Admin APIs (7): login, session, logout, wishes, reports"]
        end

        subgraph ServerCore["lib/server/* (server-only)"]
            Guards["Security & Input Guards: csrf, validation, rate-limit, keyword-filter"]
            AuthGuard["Admin Guard: auth.ts (Cookie + Allowlist)"]
            ClockProj["Server Clock & Zero-Leak Projection: clock.ts, projection.ts"]
            Store["BackendStore Interface (SupabaseBackendStore)"]
        end
    end

    subgraph Supabase["Supabase Platform (Staging & Production tách biệt)"]
        SupaAuth["Supabase Auth (Admin accounts only, signup disabled)"]
        subgraph Postgres["PostgreSQL (FORCE RLS Deny-All cho anon/authenticated)"]
            Tables["6 Bảng dữ liệu: wishes, likes, reports, admin_allowlist, audit_logs, rate_limits"]
            RPCs["5 Atomic RPCs: put_like, delete_like, moderate_wish, resolve_wish_reports, check_rate_limit"]
        end
    end

    PublicUI --> ApiClient
    AdminUI --> ApiClient
    ApiClient -. "Import types & parsers" .-> SharedFE
    ApiClient -->|"HTTPS JSON + HttpOnly Cookies (wl_vid / wl_admin_session)"| ApiLayer

    PubApi --> Guards
    PubApi --> ClockProj
    AdmApi --> Guards
    AdmApi --> AuthGuard

    Guards --> Store
    AuthGuard --> Store
    ClockProj --> Store

    Store -->|"sb_publishable_ (ephemeral signInWithPassword)"| SupaAuth
    Store -->|"sb_secret_ (server-only getUser/signOut)"| SupaAuth
    Store -->|"sb_secret_ (server-only SQL & RPC)"| Postgres
```

### Nguyên tắc ranh giới kiến trúc
- **Same-origin API:** Frontend chỉ gọi `/api/*` trên cùng domain Next.js; trình duyệt **không bao giờ** gọi thẳng Supabase PostgREST hay giữ bất kỳ secret key nào.
- **Zero-trust client:** Đồng hồ reveal, số tim, trạng thái duyệt và quyền admin đều do server quyết định 100%.
- **Shared Contract duy nhất:** Cả FE (`lib/client/`) và BE (`app/api/`, `lib/server/`) dùng chung `shared/contracts/` (types, giới hạn ký tự Unicode, runtime parsers).

---

## 2. Mô hình cơ sở dữ liệu (Entity-Relationship Diagram)

Toàn bộ 6 bảng trong `db/migrations/001_init_schema.sql` đều bật `FORCE ROW LEVEL SECURITY` và thu hồi toàn bộ quyền từ `PUBLIC`, `anon`, `authenticated`.

```mermaid
erDiagram
    wishes ||--o{ likes : "has"
    wishes ||--o{ reports : "receives"

    wishes {
        uuid id PK
        text title "1..100 chars"
        text message "1..300 chars"
        text sender_nickname "1..30 chars"
        text sender_real_name "1..50 chars (hidden before reveal)"
        text recipient_nickname "1..30 chars"
        text recipient_real_name "1..50 chars (hidden unless verified + revealed)"
        text recipient_email "nullable, <=254 (NEVER public)"
        boolean has_recipient_email "GENERATED ALWAYS STORED"
        boolean sender_consent_reveal "CHECK = true"
        text recipient_consent_status "not_requested | pending | verified | declined"
        text status "pending | approved | rejected | hidden | deleted"
        int like_count ">= 0, synced by RPC"
        text idempotency_key UK "8..128 chars"
        text idempotency_request_hash "SHA-256 (64 hex)"
        timestamptz created_at
        timestamptz updated_at
        timestamptz published_at "nullable"
        timestamptz deleted_at "nullable"
    }

    likes {
        uuid wish_id PK, FK
        text visitor_hash PK "HMAC-SHA256(COOKIE_SECRET, wl_vid)"
        timestamptz created_at
    }

    reports {
        uuid id PK
        uuid wish_id FK
        text reason "attack | spam | privacy | inappropriate | other"
        text details "required when reason=other, <=300"
        text reporter_hash "HMAC-SHA256 (NEVER exposed)"
        text idempotency_key UK
        text idempotency_request_hash
        text status "open | resolved (unique open per wish+reporter)"
        text resolution_action "retain | hide | delete"
        timestamptz created_at
        timestamptz resolved_at
    }

    admin_allowlist {
        uuid id PK
        uuid auth_user_id UK "Supabase Auth UID"
        text username UK "lower(username) unique"
        text email UK "lower(email) unique"
        text role "admin"
        boolean is_active "instant kill-switch"
        timestamptz created_at
        timestamptz updated_at
    }

    audit_logs {
        uuid id PK
        text actor_id "Admin Auth UID"
        text action "admin.login, wish.*, report.*"
        text target_type "session | wish"
        text target_id
        jsonb metadata "NO PII / NO names / NO email"
        timestamptz created_at
    }

    rate_limits {
        text bucket_key PK "HMAC scope + subject"
        timestamptz window_start PK
        int request_count
        timestamptz expires_at "auto-pruned"
    }
```

---

## 3. Luồng nghiệp vụ & Bảo mật trọng yếu

### 3.1. Gửi lời chúc → Kiểm duyệt → Reveal đúng mốc (`2026-12-23T17:00:00Z`)

```mermaid
sequenceDiagram
    actor Student as Sinh viên (Browser)
    participant API as Next.js API (/api/wishes)
    participant Guard as Guards & Filter
    participant DB as PostgreSQL (Supabase)
    actor Admin as Admin (S08)

    Student->>API: POST /api/wishes (+ Idempotency-Key, Origin)
    API->>Guard: CSRF + Rate Limit (3/5m) + Zod .strict() + Keyword/PII Filter
    alt Vi phạm nội dung hoặc spam
        Guard-->>Student: 422 CONTENT_BLOCKED / 429 RATE_LIMITED
    else Hợp lệ
        API->>DB: INSERT wishes (status='pending', idempotency_request_hash)
        DB-->>API: wish.id (hoặc replay kết quả cũ / 409 nếu khác body)
        API-->>Student: 201 { id, status: "pending" } + Set-Cookie wl_vid (HttpOnly)
    end

    Admin->>API: PATCH /api/admin/wishes/{id} { action: "approve" }
    API->>DB: rpc_moderate_wish (pending -> approved, set published_at, write audit_logs)
    DB-->>Admin: 200 { id, status: "approved" }

    Note over Student,DB: Trước 24/12 00:00 ICT (2026-12-23T17:00:00Z)
    Student->>API: GET /api/wishes (Cache-Control: no-store)
    API->>DB: SELECT KHÔNG lấy sender_real_name, recipient_real_name, recipient_email
    DB-->>API: Approved rows (nicknames only)
    API-->>Student: 200 { sender_real_name: null, recipient_real_name: null, revealed: false }

    Note over Student,DB: Từ 24/12 00:00 ICT trở đi (Server Clock >= reveal_at)
    Student->>API: GET /api/wishes (Cache-Control: no-store)
    API->>DB: SELECT kèm real names + consent (VẪN KHÔNG lấy recipient_email)
    API->>API: toPublicWish(): chỉ mở recipient_real_name nếu recipient_consent_status='verified'
    API-->>Student: 200 { sender_real_name: "...", recipient_real_name: "..." | null, revealed: true }
```

### 3.2. Đăng nhập Admin (Username/Email) & Xử lý Báo cáo nguyên tử

```mermaid
sequenceDiagram
    actor Admin as Admin (S08)
    participant LoginAPI as /api/admin/login
    participant ReportAPI as /api/admin/reports/[wishId]
    participant DB as PostgreSQL
    participant Auth as Supabase Auth

    Admin->>LoginAPI: POST { username (hoặc email), password }
    LoginAPI->>DB: Rate limit (5/15m) + tra cứu admin_allowlist (is_active=true)
    LoginAPI->>Auth: signInWithPassword(allowlist.email, password) [ephemeral client]
    Auth-->>LoginAPI: access_token + authUserId
    LoginAPI->>DB: Ghi audit_logs (admin.login)
    LoginAPI-->>Admin: 200 { authenticated: true, username } + Set-Cookie wl_admin_session (HttpOnly)

    Admin->>ReportAPI: PATCH { action: "retain" | "hide" | "delete" } (+ cookie)
    ReportAPI->>Auth: requireAdmin(): verify JWT getUser(token)
    ReportAPI->>DB: Kiểm tra admin_allowlist.is_active=true (không có -> 403)
    ReportAPI->>DB: rpc_resolve_wish_reports (1 transaction: khóa wish, đổi status/redact PII, đóng toàn bộ open reports, ghi audit_logs)
    DB-->>ReportAPI: { wish_status, resolved_count }
    ReportAPI-->>Admin: 200 { wish_id, status, resolved_count }
```

---

## 4. Vòng đời trạng thái lời chúc (Wish State Machine)

Mọi chuyển trạng thái đều được cưỡng chế trong `rpc_moderate_wish` (`db/migrations/003_rpc_functions.sql`). Mọi thao tác không hợp lệ trả `409 CONFLICT`.

```mermaid
stateDiagram-v2
    [*] --> pending : POST /api/wishes
    pending --> approved : approve (set published_at)
    pending --> rejected : reject
    pending --> deleted : delete (soft-delete + scrub PII)

    approved --> hidden : hide (từ /wishes hoặc /reports)
    approved --> deleted : delete (soft-delete + scrub PII)

    hidden --> approved : approve (khôi phục lên tường)
    hidden --> deleted : delete (soft-delete + scrub PII)

    rejected --> deleted : delete (soft-delete + scrub PII)
    deleted --> [*]
```

- **Hiển thị trên Public Wall (`GET /api/wishes`):** Chỉ duy nhất trạng thái **`approved`**.
- **Soft-delete (`deleted`):** Giữ bản ghi cho toàn vẹn khóa ngoại/audit nhưng ghi đè ngay toàn bộ nội dung nhạy cảm (`title`, `message`, nicknames, real names → `[deleted]`, `recipient_email = NULL`, `recipient_consent_status = 'declined'`) và tự động đóng các report đang mở.

---

## 5. Lớp phòng thủ bảo mật (Defense-in-Depth)

| Rủi ro / Yêu cầu P0 | Biện pháp kỹ thuật đã triển khai | Vị trí mã nguồn |
|---|---|---|
| **Lộ tên thật trước mốc 24/12** | 2 lớp: (1) SQL không select cột tên thật khi `now < reveal_at`; (2) `toPublicWish()` ép `null`; (3) `Cache-Control: no-store` | `lib/server/clock.ts`, `lib/server/projection.ts`, `lib/server/store/supabase-store.ts`, `next.config.ts` |
| **Lộ `recipient_email`** | Không bao giờ select trên public wall; trên Admin chỉ select generated column `has_recipient_email` (boolean) | `db/migrations/001_init_schema.sql`, `lib/server/store/supabase-store.ts` |
| **Truy cập thẳng DB bằng key public** | `FORCE ROW LEVEL SECURITY` + `REVOKE ALL` từ `anon`/`authenticated` trên cả 6 bảng & 5 RPC | `db/migrations/002_rls_and_indexes.sql`, `db/migrations/003_rpc_functions.sql` |
| **Leo thang quyền Admin / Mass Assignment** | `requireAdmin()` kiểm tra Supabase JWT + `admin_allowlist.is_active`; Zod `.strict()` chặn field lạ (`status`, `role`, `recipient_consent_status`) | `lib/server/auth.ts`, `lib/server/validation.ts` |
| **Spam, Brute-force & Gửi trùng** | `Idempotency-Key` + SHA-256 request hash; `rpc_check_rate_limit` trên Postgres (wishes 3/5m, reports 5/10m, likes 30/1m, login 5/15m); không lưu IP thô (chỉ HMAC xoay muối theo ngày) | `lib/server/rate-limit.ts`, `lib/server/visitor.ts`, `lib/server/hash.ts` |
| **CSRF & Clickjacking & MIME Sniffing** | Kiểm tra `Origin`/`Referer` trên mọi `POST`/`PUT`/`PATCH`/`DELETE`; `SameSite=Lax`, `HttpOnly`, `Secure` (prod); `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` | `lib/server/csrf.ts`, `next.config.ts` |
| **Nội dung độc hại / Lộ PII công khai** | Chuẩn hóa NFKC + bỏ zero-width + bỏ dấu tiếng Việt + fold leetspeak + chặn SĐT/email trong text công khai; trả thông báo trung tính `422 CONTENT_BLOCKED` | `lib/server/keyword-filter.ts`, `lib/server/blocked-keywords.ts` |
| **Sai lệch số tim / Xử lý report nửa vời** | Row-level lock `FOR UPDATE` + transaction nguyên tử trong PostgreSQL RPC (`rpc_put_like`, `rpc_delete_like`, `rpc_resolve_wish_reports`) | `db/migrations/003_rpc_functions.sql` |

---

## 6. Phân tách môi trường triển khai

| Thành phần | Local Dev | Staging (Preview) | Production |
|---|---|---|---|
| **Next.js Hosting** | `localhost:3000` | Vercel Preview / Staging | Vercel Production |
| **Database & Auth** | Supabase Sandbox cá nhân | Supabase Project Staging riêng | Supabase Project Production riêng |
| **Env Secrets** | `.env.local` (gitignored) | Vercel Staging Env Vars | Vercel Production Env Vars (secret khác Staging) |
| **`REVEAL_AT_ISO`** | Tùy chỉnh để test | Có thể chỉnh tạm để UAT mốc reveal | Cố định **`2026-12-23T17:00:00Z`** |
| **`DONATION_ENABLED`** | `false` | `false` (test QR mẫu) | **`false`** (chỉ bật khi Lead/BCH duyệt QR chính thức) |
| **Test Harness (`npm test`)** | `InMemoryBackendStore` (không cần mạng/DB, verify 100% qua FE parsers) | CI / pre-merge check | CI / pre-release gate |
