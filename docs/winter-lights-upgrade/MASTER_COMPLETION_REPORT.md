# MASTER_COMPLETION_REPORT — Winter Lights 2026 Upgrade (TIP-WL-000)

**Date**: 2026-12-11
**Baseline Commit**: `a049c2e`
**Production Status**: `NOT_DEPLOYED` (Ready for Staging Review; NOT Production Ready until BTC policy/DB migration/physical device QA)

## 1. Summary of Changes
1. **Storyboard 2.0 (`/warm-winter`)**: Upgraded from 4 generic cards to 6 coherent, immediately readable scenes (`WarmWinterView.tsx`, `WarmWinterSceneNav.tsx`), integrated M02 reflection prompt & receipt (`WarmWinterM02Reflection.tsx`), and added the cropped official VNU-IS Youth Union BIDV QR (`/assets/campaign/warm-winter-qr.png`) + coded bank/transfer/contact text + Copy/Save QR actions (`WarmWinterDonationCard.tsx`) gated by `DONATION_ENABLED`.
2. **Winter Lights Challenge (`/challenge`)**: Added mission journey with real `/3` progress (`M01` + `M02` + elective `M03` or `M04`), elective switcher preserving other proofs, inline M04 liked-wish + reason form, M05 clearly marked optional entertainment, plus opaque M01 receipt on `/received` and M03 receipt on `/christmas-tree`.
3. **Direct Evidence Submission (`/challenge/submit`)**: Added 3-slot private image upload with client resize/compression, explicit HEIC rejection guidance, student details (MSSV text preserving leading zeros), privacy/retention notice, idempotent submit, one-time private recovery secret, revision resubmission, and shared-device end-session button.
4. **Backend & Private Storage**: Added SQL migration `db/migrations/005_challenge_and_evidence.sql` (+ rollback), `lib/server/image-verify.ts` (magic bytes, dimension/pixel cap, SVG/HEIC/corrupt rejection), `lib/server/evidence-storage.ts` (private Supabase bucket / local private dir), `lib/server/challenge-session.ts` (HMAC `HttpOnly` owner cookie + recovery secret hash), `lib/server/challenge-store.ts`, `lib/server/csv-export.ts` (UTF-8 BOM + formula escaping), and 11 API routes under `/api/challenge/*` and `/api/admin/submissions/*`.
5. **Admin Review (`/admin`)**: Extended `AdminDashboardView.tsx` with `Hồ sơ minh chứng` tab (`AdminSubmissionsPanel.tsx`, `AdminSubmissionDetailModal.tsx`), search/filter, duplicate MSSV & SHA-256 hash alerts, required BTC identity verification before `APPROVE`, `NEEDS_REVISION`/`REJECT` notes, version guard, and safe CSV export.

## 2. Verification Summary (All 20 ACs)
- **PASS**: `17 / 20` ACs (`AC01`–`AC14`, `AC16`, `AC19`, `AC20`)
- **PARTIAL**: `2 / 20` ACs (`AC15`: Chromium `320px`–`1440px` PASS, Firefox/WebKit/Physical `NOT_RUN`; `AC17`: Local InMemory + E2E PASS, live Supabase `NOT_RUN`)
- **NOT_RUN**: `1 / 20` AC (`AC18`: Staging load smoke 100 concurrent / 1,000 cases / 3,000 images — no live Supabase staging `.env.local`)
- **Gates**: `tsc --noEmit` (0 errors), `eslint` (0 errors), `vitest run` (14 files, `74/74` passed), `next build` (Exit 0), `tests/e2e/winter-lights-upgrade.spec.ts` (`2/2` passed), `tests/e2e/layout.spec.ts` (`7/7` passed).

## 3. Outstanding Owner / BTC Actions Before Public Launch
1. Run `db/migrations/005_challenge_and_evidence.sql` on Supabase and create private bucket `challenge-evidence`.
2. Set Vercel env vars (`DONATION_ENABLED=true`, `CHALLENGE_ENABLED=true`, `CHALLENGE_RETENTION_APPROVED`, `CHALLENGE_CLOSE_AT`).
3. Confirm retention policy (`CHALLENGE_RETENTION_DAYS`) and BTC roster verification workflow.
4. Complete physical iPhone Safari & Android Chrome checklist in `BTC_OPERATIONS.md`.
