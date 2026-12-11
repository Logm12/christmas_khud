# HOTFIX_REPORT — HOTFIX TIP-WL-011

- **Date**: 2026-12-11
- **Baseline Commit**: `b26e1e6`
- **Production Status**: **BLOCKED (Code fixed & verified locally; production Supabase migration `005` + deployment pending owner execution)**

## Bugs Fixed & Retest Evidence

### WL-011-01 — Production `503` on `/api/challenge/draft` (Missing Migration `005`)
- **Severity**: P0
- **Reproduction**: Open `https://christmas-khud.vercel.app/challenge` or `/challenge/submit` -> `GET /api/challenge/draft` returns `503`.
- **Expected**: `200` returning draft state.
- **Actual**: `503 INTERNAL_ERROR` (`Hệ thống thử thách đang chờ hoàn tất khởi tạo cơ sở dữ liệu (migration 005)...`).
- **Root Cause**: `db/migrations/005_challenge_and_evidence.sql` and private bucket `challenge-evidence` not provisioned on production Supabase; `assertSupabaseOk` only wrapped `getOrCreateDraft`.
- **Affected Files**: `lib/server/challenge-store.ts`, `db/migrations/005_challenge_and_evidence.sql`.
- **Fix**: Extended `assertSupabaseOk` error matching to all migration `005` tables and added `assertSupabaseOk` checks to `getDraftByOwner` and `updateSelectedElective`.
- **Retest Evidence**: Local unit/API tests pass (`5/5` in `tests/api/challenge-backend.test.ts`); **Production**: **BLOCKED** (requires operator to run `db/migrations/005_challenge_and_evidence.sql` in production Supabase SQL Editor and verify private bucket `challenge-evidence`).

### WL-011-02 — `M01` Wish Completion Never Recorded
- **Severity**: P1
- **Reproduction**: Submit wish on `/send` -> `/received` -> navigate to `/challenge`.
- **Expected**: `M01` marked completed (`1 / 3`).
- **Actual**: `M01` remained `Chưa hoàn thành` (`0 / 3`) in both real and mock modes.
- **Root Cause**: `ReceivedView.tsx` never posted `M01` to `/api/challenge/completions` or wrote `wl_last_wish_receipt` to `sessionStorage` in mock mode.
- **Affected Files**: `components/features/received/ReceivedView.tsx`, `tests/e2e/winter-lights-upgrade.spec.ts`.
- **Fix**: Added `useEffect` in `ReceivedView.tsx` to record `M01` via `POST /api/challenge/completions` (best-effort) in real mode and `wl_last_wish_receipt` in mock mode.
- **Retest Evidence**: **PASS** in `tests/e2e/winter-lights-upgrade.spec.ts` (`M01 wish + M02 reflection + M03 tree decoration reaches 3/3 progress`).

### WL-011-03 — `ChristmasTreeView` Faked `M03` Success on API Failure
- **Severity**: P1
- **Reproduction**: Trigger `POST /api/challenge/completions` failure from `/christmas-tree`.
- **Expected**: Error alert displayed; `M03` not marked complete.
- **Actual**: `ChristmasTreeView.tsx` ignored `!res.ok` and showed `m03Ref` completion banner.
- **Affected Files**: `components/features/tree/ChristmasTreeView.tsx`.
- **Fix**: Checked `res.ok`, parsed error message, and rendered `role="alert"` error state on failure without setting `m03Ref`.
- **Retest Evidence**: **PASS** (`M03` flow verified in `winter-lights-upgrade.spec.ts`; `tsc` + `eslint` pass).

### WL-011-04 — Orphan Storage Objects & Mobile Compression Margin
- **Severity**: P1
- **Reproduction**: Upload image where `recordEvidenceFile` fails, or large mobile screenshot where single-pass `0.86` JPEG > 2 MiB.
- **Expected**: Clean error, no orphan object in storage, reliable <= 2 MiB resize.
- **Actual**: `uploads/route.ts` left uploaded object if `recordEvidenceFile` threw; `image-resize.ts` only tried once.
- **Affected Files**: `app/api/challenge/uploads/route.ts`, `components/features/challenge/image-resize.ts`, `tests/api/challenge-backend.test.ts`.
- **Fix**: Wrapped `store.recordEvidenceFile` in `try/catch` with `deletePrivateEvidenceObject` rollback; added second `1200px` / `0.72` quality compression pass in `image-resize.ts`.
- **Retest Evidence**: **PASS** in `tests/api/challenge-backend.test.ts` (rejects > 2 MiB PNG with `422`).

### WL-011-05 — Resubmit Idempotency, Empty `m04_reason` Check Constraint, & `m03_available` Guard
- **Severity**: P2
- **Reproduction**: Submit `M03` with `m04_reason: ""` or retry a `NEEDS_REVISION` resubmit with `Idempotency-Key`.
- **Expected**: `m04_reason` stored as `null`; resubmit idempotent; `ChallengeSubmitView` respects `m03_available=false`.
- **Actual**: `""` violated Postgres `CHECK` constraint; `SupabaseChallengeStore` did not update `idempotency_key` / `revision_slots` / `submission_id` on resubmit.
- **Affected Files**: `lib/server/challenge-store.ts`, `components/features/challenge/ChallengeSubmitView.tsx`, `tests/api/challenge-backend.test.ts`.
- **Fix**: Normalized `m04_reason` to `null` when `selected_elective !== "M04"` or empty; updated `idempotency_key`, `idempotency_request_hash`, `revision_slots: []`, and `challenge_evidence_files.submission_id` on resubmit; added `m03Available` guard in `ChallengeSubmitView.tsx`.
- **Retest Evidence**: **PASS** in `tests/api/challenge-backend.test.ts` (`m04_reason` verified `null` on `M03` submit).

### WL-011-06 — `ChallengeView` M04 Hydration & Error Banner Guard
- **Severity**: P2
- **Reproduction**: Save `M04` on `/challenge` and refresh, or load `/challenge` when `/api/challenge/draft` returns `503`.
- **Expected**: `M04` inputs retain saved values; error state hides misleading `0 / 3` + submit CTA.
- **Actual**: Inputs cleared to `""` on refresh; `0 / 3` and submit CTA remained visible during `503` error.
- **Affected Files**: `components/features/challenge/ChallengeView.tsx`.
- **Fix**: Hydrated `wishRef` and `m04Reason` from `draft.completions.M04`; hid progress bar and submit CTA when `error` is present.
- **Retest Evidence**: **PASS** in `tests/e2e/winter-lights-upgrade.spec.ts` (`Challenge` + `M04` E2E flow).
