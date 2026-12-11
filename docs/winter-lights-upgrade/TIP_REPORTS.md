# TIP_REPORTS — Winter Lights 2026 (TIP-WL-001 → TIP-WL-010)

| TIP | Status | Key Outputs | Verification |
|---|---|---|---|
| TIP-WL-001 | **DONE** | `SCAN_REPORT.md`, `SKILLS_MANIFEST.md`, `STATE.md`, 10 baseline screenshots | Baseline `tsc`/`eslint`/`vitest` PASS |
| TIP-WL-002 | **DONE** | `shared/contracts/challenge.ts`, `config.ts`, `env.ts`, `app/api/config/route.ts`, `REQUIREMENTS_MATRIX.md`, `DATA_AND_PRIVACY.md` | `tests/challenge-contracts.test.ts` (6/6 PASS) |
| TIP-WL-003 | **DONE** | Cropped `public/assets/campaign/warm-winter-qr.png`, `WarmWinterView.tsx` (6 scenes), `WarmWinterSceneNav.tsx`, `WarmWinterM02Reflection.tsx`, `WarmWinterDonationCard.tsx` | `tests/i18n.test.ts` (2/2 PASS), E2E PASS |
| TIP-WL-004 | **DONE** | `db/migrations/005_challenge_and_evidence.sql` (+ rollback), `image-verify.ts`, `evidence-storage.ts`, `challenge-session.ts`, `csv-export.ts`, `challenge-store.ts`, 11 API routes, `mock-adapter.ts` | `tests/api/challenge-backend.test.ts` (4/4 PASS) |
| TIP-WL-005 | **DONE** | `/challenge` (`ChallengeView.tsx`, `useChallengeDraft.ts`), `nav-items.ts`, `HomeView.tsx`, `ReceivedView.tsx` (M01 receipt), `ChristmasTreeView.tsx` (M03 receipt) | `tsc`/`eslint`/E2E PASS |
| TIP-WL-006 | **DONE** | `/challenge/submit` (`ChallengeSubmitView.tsx`, `EvidenceSlotUploader.tsx`, `ChallengeStatusCard.tsx`, `image-resize.ts`) | E2E 3-image upload + HEIC rejection PASS |
| TIP-WL-007 | **DONE** | `AdminDashboardView.tsx` (3rd tab), `AdminSubmissionsPanel.tsx`, `AdminSubmissionDetailModal.tsx`, `useAdminSubmissions.ts` | `tests/api/challenge-backend.test.ts` + `tsc`/`eslint` PASS |
| TIP-WL-008 | **DONE** | `.wl-light-up` reduced-motion CSS, `Button.tsx` 320px wrap fix, `WarmWinterDonationCard.tsx` `min-w-0` fix | 320px–1440px zero-overflow PASS |
| TIP-WL-009 | **PARTIAL** | `tests/e2e/winter-lights-upgrade.spec.ts`, `STORYBOARD_AUDIT.md`, `RESPONSIVE_REPORT.md`, `QA_REPORT.md`, `AC_MATRIX.md` | Chromium E2E PASS; Firefox/WebKit/Physical/Staging Load `NOT_RUN` |
| TIP-WL-010 | **DONE** | `CLEANUP_REPORT.md`, `BTC_OPERATIONS.md`, `MASTER_COMPLETION_REPORT.md`, final `STATE.md` | Final `tsc`/`eslint`/`vitest`/`next build` PASS |
