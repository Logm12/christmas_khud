# HOTFIX_COMPLETION_REPORT — TIP-WL-012

- **Project**: VNU-IS Winter Lights 2026
- **Date**: 2026-12-11
- **Baseline**: `b26e1e6` (`integration` branch) + TIP-WL-011 & TIP-WL-012 local fixes
- **Local Status**: **PASS** (`tsc`, `eslint`, `78/78` Vitest, `10/10` Playwright Chromium E2E, `next build`)
- **Staging Status**: **NOT_RUN** (no `.env.local` live Supabase staging credentials configured)
- **Production Status**: **BLOCKED** (code fixes ready locally; production Supabase `db/migrations/005_challenge_and_evidence.sql`, private bucket `challenge-evidence`, and Vercel deployment pending owner execution)

---

## Bug-by-Bug Summary (`WL-011-01` – `WL-011-06`)

### 1. WL-011-01 (P0) — Production `503` & Supabase Error Handling / Fallback Guard
- **Root Cause**: Production Supabase lacks tables from `db/migrations/005_challenge_and_evidence.sql` (`PGRST205` / `42P01`). Additionally, `assertSupabaseOk` in `SupabaseChallengeStore` only guarded `getOrCreateDraft`, and `getChallengeStore()` / `evidence-storage.ts` could fall back to `InMemoryChallengeStore` or local filesystem if Supabase env vars were missing.
- **Changed Files**: `lib/server/challenge-store.ts`, `lib/server/evidence-storage.ts`.
- **Fix**:
  - Extended `assertSupabaseOk` across all `SupabaseChallengeStore` methods (`hydrateDraft`, `upsertCompletion`, `recordEvidenceFile`, `deleteDraftEvidenceFile`, `getEvidenceFileById`, `submitOrResubmit`, `recoverOwnership`, `listAdminSubmissions`, `getAdminSubmissionDetail`, `reviewSubmission`, `isEvidenceObjectReferenced`).
  - Blocked `InMemoryChallengeStore` and local `.wl-private-evidence` fallbacks in production (`isProduction && NODE_ENV !== "test"`), throwing `503 INTERNAL_ERROR` instead.
- **Test Evidence**: `npm run build` Exit 0; `tests/api/challenge-backend.test.ts` (`8/8` passed).
- **Status**: Local **PASS** | Staging **NOT_RUN** | Production **BLOCKED** (requires owner to apply migration `005` + create private bucket `challenge-evidence` + deploy).

### 2. WL-011-02 (P0) — Server-Side `M01` Completion on Wish Submit
- **Root Cause**: `M01` was never recorded on `POST /api/wishes`; earlier mock-only logic relied on `sessionStorage` and `ReceivedView` mount, which risked missing `M01` or recording from page visit alone.
- **Changed Files**: `app/api/wishes/route.ts`, `components/features/received/ReceivedView.tsx`, `components/features/send/useSendWishForm.ts`.
- **Fix**:
  - Recorded `M01` (`server_receipt`, `M01-<id_prefix>`) directly inside `POST /api/wishes` after `store.createWish` succeeds, attaching `wl_challenge_owner` cookie (wrapped in best-effort `try/catch` so wish submission never breaks if migration `005` is pending).
  - Removed `/received` mount recording from `ReceivedView.tsx`; mock mode writes `wl_last_wish_receipt` in `useSendWishForm.ts` only after `apiClient.createWish` resolves.
- **Test Evidence**: `tests/api/challenge-backend.test.ts` (`records M01 server-side on POST /api/wishes with idempotency and links to challenge draft`), `tests/e2e/winter-lights-upgrade.spec.ts` (`M01 wish + M02 reflection + M03 tree decoration reaches 3/3 progress`).
- **Status**: Local **PASS** | Staging **NOT_RUN** | Production **BLOCKED** (pending deploy & migration `005`).

### 3. WL-011-03 (P1) — `M03` Payload Verification & Backend `m03_available` Enforcement
- **Root Cause**: `ChristmasTreeView.tsx` did not verify the response payload before setting `m03Ref`, and backend `/api/challenge/*` routes did not enforce `CHALLENGE_M03_AVAILABLE=false`.
- **Changed Files**: `components/features/tree/ChristmasTreeView.tsx`, `app/api/challenge/draft/route.ts`, `app/api/challenge/completions/route.ts`, `app/api/challenge/uploads/route.ts`, `app/api/challenge/submit/route.ts`.
- **Fix**:
  - Verified `res.ok` and `completion.mission === "M03"` + non-empty `action_ref` in `ChristmasTreeView.tsx`, preserving tree state and showing `role="alert"` with retry on failure.
  - Enforced `403 FORBIDDEN` on `PATCH /api/challenge/draft`, `POST /api/challenge/completions`, `POST /api/challenge/uploads`, and `POST /api/challenge/submit` when `CHALLENGE_M03_AVAILABLE=false`.
- **Test Evidence**: `tests/api/challenge-backend.test.ts` (`enforces CHALLENGE_M03_AVAILABLE=false consistently... while allowing M04`).
- **Status**: Local **PASS** | Staging **NOT_RUN** | Production **BLOCKED** (pending deploy).

### 4. WL-011-04 (P1) — Bounded Compression & Reference-Checked Orphan Cleanup
- **Root Cause**: Single-pass resize could still exceed 2 MiB on dense screenshots, and unconditional storage delete on `recordEvidenceFile` error risked deleting a file if a post-commit timeout occurred after DB persistence.
- **Changed Files**: `components/features/challenge/image-resize.ts`, `app/api/challenge/uploads/route.ts`, `lib/server/challenge-store.ts`.
- **Fix**:
  - Added 3 bounded compression passes (`1600px/0.86`, `1200px/0.74`, `960px/0.65`) and explicit > 2 MiB error message if still oversized.
  - Added `isEvidenceObjectReferenced(objectKey)` check in `uploads/route.ts` `catch` block: deletes storage object only when confirmed unreferenced; preserves object on ambiguous/referenced state.
- **Test Evidence**: `tests/api/challenge-backend.test.ts` (`cleans up unreferenced storage object on persistence error, but preserves referenced objects on ambiguous failure` + 2 MiB rejection test).
- **Status**: Local **PASS** | Staging **NOT_RUN** | Production **BLOCKED** (pending deploy & private bucket provisioning).

### 5. WL-011-05 (P0) — Submission Constraints, Resubmission & Concurrency
- **Root Cause**: Empty `m04_reason` (`""`) on `M03` violated Postgres `CHECK (char_length(m04_reason) BETWEEN 10 AND 300)`; `SupabaseChallengeStore` did not update `idempotency_key`/`revision_slots`/`submission_id`, insert `student_resubmit` audit event, or handle concurrent `23505` insert races; `reviewSubmission` lacked `reviewNoteMinChars` check and empty-note `null` normalization.
- **Changed Files**: `lib/server/challenge-store.ts`, `components/features/challenge/ChallengeSubmitView.tsx`.
- **Fix**: Normalized `m04_reason` and `review_note` to `null` when empty/not applicable; added `23505` concurrent idempotency recovery, `revision_slots: []` reset, `challenge_review_events` audit insert on resubmit, and `m03Available` check in `ChallengeSubmitView.tsx`.
- **Test Evidence**: `tests/api/challenge-backend.test.ts` (`8/8` passed).
- **Status**: Local **PASS** | Staging **NOT_RUN** | Production **BLOCKED** (pending deploy & migration `005`).

### 6. WL-011-06 (P2) — Challenge UI State Differentiation
- **Root Cause**: `ChallengeView.tsx` reset `M04` inputs on refresh and displayed `0 / 3` + submit CTA while `draft` failed to load (`503`); `ChallengeView` and `ChallengeSubmitView` lacked explicit `isUnavailable` (`enabled=false` or past `close_at`) handling.
- **Changed Files**: `components/features/challenge/useChallengeDraft.ts`, `components/features/challenge/ChallengeView.tsx`, `components/features/challenge/ChallengeSubmitView.tsx`, `lib/i18n/types.ts`, `lib/i18n/dictionaries.ts`.
- **Fix**: Hydrated `M04` fields from `draft.completions.M04`; surfaced API error messages in `useChallengeDraft`; separated `loading`, `isUnavailable`, `error`, and `draft` states; hid `0 / 3` and submit CTA unless `!loading && !error && Boolean(draft) && !isUnavailable`.
- **Test Evidence**: `tests/i18n.test.ts` (`2/2`), `tests/e2e/winter-lights-upgrade.spec.ts` (`3/3`).
- **Status**: Local **PASS** | Staging **NOT_RUN** | Production **BLOCKED** (pending deploy).

---

## Remaining Production Blockers & Release Gate
1. **Unapplied Production DB Migration**: `db/migrations/005_challenge_and_evidence.sql` must be applied on the exact Supabase project matching Vercel `SUPABASE_URL`.
2. **Private Storage Bucket**: `challenge-evidence` bucket must exist with `Public = OFF` (`public: false`).
3. **Privacy / Retention Gate**: Production `/api/config` currently reports `retention_approved: false` (`CHALLENGE_RETENTION_APPROVED=false`). Keep `CHALLENGE_ENABLED=false` or obtain BTC/owner approval for `CHALLENGE_RETENTION_DAYS` (90 days) and student PII retention before public launch.
4. **Vercel Deployment**: Hotfix commits on `integration` must be deployed to production after DB migration.
