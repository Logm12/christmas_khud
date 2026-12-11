# CHALLENGE_ROOT_CAUSE — HOTFIX TIP-WL-011

- **Project**: VNU-IS Winter Lights 2026
- **Production URL**: `https://christmas-khud.vercel.app/`
- **Baseline Commit**: `b26e1e6` (branch `integration`)
- **Date**: 2026-12-11

## 1. Production Reproduction (TIP-A)

| Route | HTTP Status | Observed UI & Network Behavior | Console / Hydration Errors |
|---|---|---|---|
| `/` | `200` | Loads cleanly. `GET /api/config` returns `200` (`challenge.enabled: true`, `m03_available: true`, `close_at: null`, `policy_version: "2026.1"`, `retention_days: 90`, `retention_approved: false`). | None |
| `/challenge` | `200` (page) / **`503`** (API) | Summary card shows `0 / 3` and `"Nộp 3 ảnh minh chứng"`, while the mission list is replaced by `"Không tải được nội dung — Không thể tải tiến độ thử thách."` because `GET /api/challenge/draft` returns **`503 INTERNAL_ERROR`**. | None |
| `/challenge/submit` | `200` (page) / **`503`** (API) | Immediately shows `"Không tải được nội dung — Không thể tải tiến độ thử thách."` because `GET /api/challenge/draft` returns **`503 INTERNAL_ERROR`**. No student inputs, upload slots, or submit CTA render. | None |

**Sanitized Production Response (`GET https://christmas-khud.vercel.app/api/challenge/draft`)**:
```json
{"error":{"code":"INTERNAL_ERROR","message":"Hệ thống thử thách đang chờ hoàn tất khởi tạo cơ sở dữ liệu (migration 005). Vui lòng thử lại sau."}}
```

## 2. Primary Root Cause (Production Blocker)

- **Layer**: Production Database & Storage Provisioning (Supabase).
- **Root Cause**: The deployed Vercel build (`dc991d4` / `b26e1e6`) has `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `CHALLENGE_ENABLED=true` configured, so `getChallengeStore()` selects `SupabaseChallengeStore`. However, `db/migrations/005_challenge_and_evidence.sql` (`challenge_drafts`, `challenge_completions`, `challenge_submissions`, `challenge_evidence_files`, `challenge_review_events`) has **not** been applied to the production Supabase database, causing PostgREST `PGRST205` / Postgres `42P01` mapped to HTTP `503`.
- **Release Gate Check (TIP-B)**: `CHALLENGE_ENABLED=true` and `m03_available=true` in `/api/config`; `close_at=null`; `retention_approved=false` (retention dry-run only). Challenge is **not** locked by a feature flag or close time—it is blocked by unapplied DB migration `005` and unverified private bucket `challenge-evidence`.
- **Deployment / Permission Boundary**: Local environment has only `.env.example` (no `.env.local` or production Supabase/Vercel credentials). Per TIP-G, production migrations and deployments were **not** executed.

## 3. Secondary Codebase Bugs Found (Local Code & E2E)

| Bug ID | Severity | Component / File | Root Cause |
|---|---|---|---|
| **WL-011-01** | **P0 (Prod Blocker)** | Production Supabase (`db/migrations/005_challenge_and_evidence.sql`) | Migration `005` not applied on production Supabase; `assertSupabaseOk` in `lib/server/challenge-store.ts` only guarded `getOrCreateDraft`, not other `SupabaseChallengeStore` methods. |
| **WL-011-02** | **P1** | `components/features/received/ReceivedView.tsx` | Sending a wish (`/send` -> `/received`) never recorded `M01` into `/api/challenge/completions` (or `wl_last_wish_receipt` in mock `sessionStorage`), leaving `M01` stuck as pending on `/challenge`. |
| **WL-011-03** | **P1** | `components/features/tree/ChristmasTreeView.tsx` | `handleRecordM03` did not check `res.ok` on `POST /api/challenge/completions` and unconditionally set `m03Ref`, faking M03 success on API errors. |
| **WL-011-04** | **P1** | `app/api/challenge/uploads/route.ts`, `components/features/challenge/image-resize.ts` | `uploads/route.ts` did not clean up uploaded storage objects if `recordEvidenceFile` failed; `image-resize.ts` only attempted one compression pass (`1600px`, `0.86`), risking > 2 MiB output on dense screenshots. |
| **WL-011-05** | **P2** | `lib/server/challenge-store.ts`, `components/features/challenge/ChallengeSubmitView.tsx` | `submitOrResubmit` passed empty string `""` for `m04_reason` when `selected_elective === "M03"` (violating `CHECK (m04_reason IS NULL OR char_length(m04_reason) BETWEEN 10 AND 300)`), and did not update `idempotency_key` / `revision_slots` / `submission_id` on `NEEDS_REVISION` resubmit; `ChallengeSubmitView` did not enforce `m03_available === false`. |
| **WL-011-06** | **P2** | `components/features/challenge/ChallengeView.tsx` | On refresh, `M04` `wishRef` and `m04Reason` reset to `""` instead of hydrating from `draft.completions.M04`; when draft fetch errored (`503`), summary card still rendered `0 / 3` and active submit CTA. |
