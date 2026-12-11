# QA_REGRESSION_REPORT — TIP-WL-012

- **Date**: 2026-12-11
- **Scope**: TIP-WL-012 Challenge Hotfix & Full Regression
- **Environment**: Local (`NODE_ENV=test` / Next.js dev `NEXT_PUBLIC_USE_MOCK_API=true`) + Production read-only inspection (`https://christmas-khud.vercel.app/`)

## 1. Automated Gate Results (After Final Code Edit)

| Gate | Command | Result | Details |
|---|---|---|---|
| TypeScript | `npx tsc --noEmit` | **PASS** | 0 errors |
| ESLint | `npm run lint` | **PASS** | 0 errors, 0 warnings |
| Unit & API Suite | `npm test` (`vitest run`) | **PASS** | `14` files, `78/78` tests passed |
| Playwright E2E (Upgrade + Layout) | `PLAYWRIGHT_PORT=3100 npx playwright test tests/e2e/winter-lights-upgrade.spec.ts tests/e2e/layout.spec.ts` | **PASS** | `10/10` passed on Chromium (`320px–1440px`, light/dark, VI/EN, reduced motion, M01+M02+M03 `3/3`, M02+M04+3-image upload/submit) |
| Production Build | `npm run build` | **PASS** | Next.js 16.5.0 Turbopack (`33` static pages + dynamic API routes, Exit 0) |

## 2. Mandatory Scenarios Matrix

| Scenario | Evidence | Status |
|---|---|---|
| `M01 + M02 + M03` -> submit success | `tests/api/challenge-backend.test.ts` + `tests/e2e/winter-lights-upgrade.spec.ts` | **PASS (Local)** |
| `M01 + M02 + M04` -> submit success | `tests/api/challenge-backend.test.ts` + `tests/e2e/winter-lights-upgrade.spec.ts` | **PASS (Local)** |
| `M03` unavailable -> `M04` path works | `tests/api/challenge-backend.test.ts` (`CHALLENGE_M03_AVAILABLE=false` blocks M03 `403`, allows M04 `200`) | **PASS (Local)** |
| `M02` works when donation QR disabled | `tests/api/challenge-backend.test.ts` + `tests/e2e/winter-lights-upgrade.spec.ts` (`DONATION_ENABLED=false`) | **PASS (Local)** |
| Refresh & navigation preserve progress | `tests/e2e/winter-lights-upgrade.spec.ts` (multi-page `/send` -> `/received` -> `/warm-winter` -> `/christmas-tree` -> `/challenge`) | **PASS (Local)** |
| API `503` does not fake completion | Production inspection + `ChristmasTreeView.tsx` (`res.ok` + payload check) + `ChallengeView.tsx` | **PASS (Local)** / **BLOCKED (Prod DB)** |
| Upload 3 images & retry/cleanup | `tests/api/challenge-backend.test.ts` (oversized `422`, unreferenced cleanup, ambiguous preserve) + E2E | **PASS (Local)** |
| Double-submit / idempotency | `tests/api/challenge-backend.test.ts` (`Idempotency-Key` replay + `409` conflict + `23505` race guard) | **PASS (Local)** |
| Admin review, request revision, resubmit, CSV export | `tests/api/challenge-backend.test.ts` (`NEEDS_REVISION`, `APPROVE` with `identity_verified`, UTF-8 BOM CSV + formula escaping) | **PASS (Local)** |
| Unauthorized evidence access denied | `tests/api/challenge-backend.test.ts` (`403` non-owner/unauth on `/api/challenge/evidence/[fileId]`) | **PASS (Local)** |
| Legacy regression (wishes, wall, reveal, countdown, tree, gacha, storyboard, theme, language) | `p0-backend.test.ts` (`7/7`), `consent-and-hardening.test.ts` (`3/3`), `api-client.test.ts` (`17/17`), `christmas-tree.test.ts` (`3/3`), `gift-hunt.test.ts` (`3/3`), `countdown.test.ts` (`3/3`), `layout.spec.ts` (`7/7`) | **PASS (Local)** |
| WebKit / Firefox / Physical Devices | Missing `firefox-1572` & `webkit-2388` binaries; no physical devices attached | **NOT_RUN** |
| Production Challenge E2E | `https://christmas-khud.vercel.app/challenge` (`GET /api/challenge/draft` -> `503`) | **BLOCKED** (Migration `005` + deploy pending) |
