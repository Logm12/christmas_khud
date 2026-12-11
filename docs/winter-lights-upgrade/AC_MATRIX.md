# AC_MATRIX — Winter Lights 2026 Upgrade (AC01–AC20)

| AC | REQ | TIP | Test / Evidence | Env | Status |
|---|---|---|---|---|---|
| AC01 | R01 | WL-001 | `SCAN_REPORT.md`, baseline screenshots, `tsc`/`vitest`/`eslint` | Local | **PASS** |
| AC02 | R02 | WL-003 | `tests/e2e/winter-lights-upgrade.spec.ts` (`#scene-1`..`#scene-6`, 320px–1440px, zero overflow) | Local Chromium | **PASS** |
| AC03 | R03 | WL-003 | `STORYBOARD_AUDIT.md` (honest BTC-pending notices in Scene 3/4, no invented figures/photos) | Local | **PASS** |
| AC04 | R04 | WL-003 | `tests/api/challenge-backend.test.ts` (`DONATION_ENABLED=true` vs `false`), `WarmWinterDonationCard.tsx`, `/assets/campaign/warm-winter-qr.png` | Local | **PASS** |
| AC05 | R05 | WL-005 | `tests/challenge-contracts.test.ts` (`isValidMissionSet`, `computeChallengeProgress`) + `ChallengeView.tsx` | Local | **PASS** |
| AC06 | R06 | WL-005 | `ReceivedView.tsx` (`M01-...` opaque ref, no real names) + `tests/api/p0-backend.test.ts` | Local | **PASS** |
| AC07 | R07 | WL-003, WL-005 | `tests/e2e/winter-lights-upgrade.spec.ts` (M02 reflection receipt independent of donation) | Local Chromium | **PASS** |
| AC08 | R08 | WL-005 | `ChallengeView.tsx` (M03/M04 elective switcher preserving proofs) + `ChristmasTreeView.tsx` (M03 receipt) | Local | **PASS** |
| AC09 | R09 | WL-006 | `tests/e2e/winter-lights-upgrade.spec.ts` (3 PNG uploads + student fields + submit receipt) | Local Chromium | **PASS** |
| AC10 | R10 | WL-004, WL-006 | `tests/api/challenge-backend.test.ts` (SVG/HEIC rejection, owner-only `evidence/[fileId]`, private storage) | Local | **PASS** |
| AC11 | R11 | WL-004, WL-006 | `tests/api/challenge-backend.test.ts` (idempotency replay/409, recovery secret) | Local | **PASS** |
| AC12 | R12 | WL-007 | `tests/api/challenge-backend.test.ts` (401 unauth, review transitions, audit log) + `AdminSubmissionsPanel.tsx` | Local | **PASS** |
| AC13 | R13 | WL-004, WL-007 | `tests/api/challenge-backend.test.ts` (duplicate MSSV flag, 409 on second `APPROVE`) + migration `005` unique index | Local | **PASS** |
| AC14 | R14 | WL-007 | `tests/api/challenge-backend.test.ts` (UTF-8 BOM CSV, formula injection escaping, audit log) | Local | **PASS** |
| AC15 | R15 | WL-008, WL-009 | `tests/e2e/winter-lights-upgrade.spec.ts` (320px–1440px, light/dark, VI/EN) | Local Chromium (Firefox/WebKit/Physical: **NOT_RUN**) | **PARTIAL** |
| AC16 | R16 | WL-008 | `tests/e2e/winter-lights-upgrade.spec.ts` + `layout.spec.ts` (`prefers-reduced-motion: reduce`), `app/globals.css` | Local Chromium | **PASS** |
| AC17 | R17 | WL-009 | `tests/api/p0-backend.test.ts` + `consent-and-hardening.test.ts` + `challenge-backend.test.ts` + E2E | Local (InMemory store; live Supabase **NOT_RUN**) | **PARTIAL** |
| AC18 | R18 | WL-009 | Staging load smoke (100 concurrent / 1,000 cases / 3,000 images) | No live staging `.env.local` | **NOT_RUN** |
| AC19 | R19 | WL-010 | `CLEANUP_REPORT.md`, `BTC_OPERATIONS.md`, `MASTER_COMPLETION_REPORT.md`, final `tsc`/`eslint`/`vitest`/`next build` | Local | **PASS** |
| AC20 | R20 | WL-002, WL-004, WL-007 | `DATA_AND_PRIVACY.md`, `identity_verified` gate, retention dry-run (`CHALLENGE_RETENTION_APPROVED=false`) | Local | **PASS** |
