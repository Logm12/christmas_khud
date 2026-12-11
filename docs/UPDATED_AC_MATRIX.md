# UPDATED_AC_MATRIX — Winter Lights 2026 (TIP-WL-012)

| AC | REQ | TIP | Test / Evidence | Env | Status |
|---|---|---|---|---|---|
| AC01 | R01 | WL-001 | `SCAN_REPORT.md`, baseline screenshots, `tsc`/`vitest`/`eslint` | Local | **PASS** |
| AC02 | R02 | WL-003, WL-012 | `tests/e2e/winter-lights-upgrade.spec.ts` (`#scene-1`..`#scene-6`, `320px–1440px`, zero overflow) | Local Chromium | **PASS** |
| AC03 | R03 | WL-003 | `STORYBOARD_AUDIT.md` (no invented campaign stats/photos) | Local | **PASS** |
| AC04 | R04 | WL-003 | `tests/api/challenge-backend.test.ts` (`DONATION_ENABLED=true` vs `false`), `WarmWinterDonationCard.tsx` | Local | **PASS** |
| AC05 | R05 | WL-005, WL-012 | `tests/challenge-contracts.test.ts`, `tests/api/challenge-backend.test.ts` (`m03_available` enforcement), `ChallengeView.tsx` | Local | **PASS** |
| AC06 | R06 | WL-005, WL-012 | `app/api/wishes/route.ts` (server-side `M01` completion + `wl_challenge_owner`), `ReceivedView.tsx`, `useSendWishForm.ts` | Local | **PASS** |
| AC07 | R07 | WL-003, WL-005 | `tests/e2e/winter-lights-upgrade.spec.ts` (`M02` reflection receipt independent of donation QR) | Local Chromium | **PASS** |
| AC08 | R08 | WL-005, WL-012 | `ChallengeView.tsx` (M03/M04 switcher preserving proofs, M04 hydration), `ChristmasTreeView.tsx` (M03 payload verify) | Local Chromium | **PASS** |
| AC09 | R09 | WL-006, WL-012 | `tests/e2e/winter-lights-upgrade.spec.ts` (3 PNG uploads + submit; `M01+M02+M03` `3/3` flow) | Local Chromium (Prod **BLOCKED** on migration `005`) | **PARTIAL** |
| AC10 | R10 | WL-004, WL-006, WL-012 | `tests/api/challenge-backend.test.ts` (SVG/HEIC/oversized rejection, reference-checked orphan cleanup, private owner-only `evidence/[fileId]`) | Local | **PASS** |
| AC11 | R11 | WL-004, WL-006, WL-012 | `tests/api/challenge-backend.test.ts` (idempotency replay/`409`/`23505` race guard, recovery secret, `NEEDS_REVISION` resubmit) | Local | **PASS** |
| AC12 | R12 | WL-007 | `tests/api/challenge-backend.test.ts` (`401` unauth, review transitions, audit log) + `AdminSubmissionsPanel.tsx` | Local | **PASS** |
| AC13 | R13 | WL-004, WL-007 | `tests/api/challenge-backend.test.ts` (duplicate MSSV flag, `409` on second `APPROVE`) + migration `005` unique index | Local | **PASS** |
| AC14 | R14 | WL-007 | `tests/api/challenge-backend.test.ts` (UTF-8 BOM CSV, formula injection escaping) | Local | **PASS** |
| AC15 | R15 | WL-008, WL-012 | `tests/e2e/winter-lights-upgrade.spec.ts` (`320px–1440px`, light/dark, VI/EN) | Local Chromium (WebKit/Firefox/Physical: **NOT_RUN**) | **PARTIAL** |
| AC16 | R16 | WL-008, WL-012 | `tests/e2e/winter-lights-upgrade.spec.ts` + `layout.spec.ts` (`prefers-reduced-motion: reduce`) | Local Chromium | **PASS** |
| AC17 | R17 | WL-009, WL-012 | `vitest run` (`78/78`) + Playwright Chromium (`10/10`) | Local InMemory (Prod Supabase migration `005` **BLOCKED**) | **PARTIAL** |
| AC18 | R18 | WL-009 | Staging load smoke (100 concurrent / 1,000 cases / 3,000 images) | No live staging `.env.local` | **NOT_RUN** |
| AC19 | R19 | WL-010, WL-012 | `CLEANUP_REPORT.md`, `PRODUCTION_MIGRATION_GUIDE.md`, final `tsc`/`eslint`/`vitest`/`next build` | Local | **PASS** |
| AC20 | R20 | WL-002, WL-004, WL-012 | `DATA_AND_PRIVACY.md`, `identity_verified` gate, `retention_approved=false` gate documented | Local | **PASS** |
