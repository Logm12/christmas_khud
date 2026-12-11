# QA_REPORT — Winter Lights 2026 Upgrade (TIP-WL-009)

## 1. Automated Test Results
| Suite | Command | Scope | Result |
|---|---|---|---|
| TypeScript Strict | `node ./node_modules/typescript/bin/tsc --noEmit` | Full repo | **PASS** (0 errors) |
| ESLint | `node ./node_modules/eslint/bin/eslint.js app components lib shared tests` | App, components, lib, shared, tests | **PASS** (0 errors, 0 warnings) |
| Vitest Unit & API | `node ./node_modules/vitest/vitest.mjs run` | 14 test files (`74` tests): contracts, i18n, legacy P0 backend, challenge backend, private uploads, CSV escaping | **PASS** (`74/74` passed) |
| Production Build | `node ./node_modules/next/dist/bin/next build` | Next.js 16.5.0 Turbopack + `cacheComponents: true` (33 static pages + dynamic API routes) | **PASS** (Exit 0) |
| Playwright E2E (Upgrade) | `tests/e2e/winter-lights-upgrade.spec.ts` (Chromium) | 320px–1440px matrix, light/dark, VI/EN, reduced motion, 6-scene Storyboard, M02, M04, 3-image upload, HEIC rejection, submit | **PASS** (`2/2` passed) |
| Playwright E2E (Layout) | `tests/e2e/layout.spec.ts` (Chromium) | Baseline layout, snowfall, reduced motion, skip link, bilingual toggle | **PASS** (`7/7` passed) |
| Playwright E2E (`batch-03.spec.ts`) | `tests/e2e/batch-03.spec.ts` | Legacy test with hardcoded external brain path (`d8dc8eb2-...`) | **FAIL (env path)** — `EPERM mkdir` on external conversation folder; legacy features covered via `layout.spec.ts` + Vitest |
| Firefox / WebKit Browsers | Playwright `firefox`, `webkit` | Cross-browser emulation | **NOT_RUN** — binaries not installed locally |
| Physical Devices | iPhone Safari / Android Chrome | Real touch, mobile gallery, HEIC | **NOT_RUN** — no physical devices attached |
| Staging Load Smoke | 100 concurrent / 1,000 cases / 3,000 images | Capacity & quota test | **NOT_RUN** — no live Supabase staging `.env.local` configured |

## 2. Security & Privacy Verification (`tests/api/challenge-backend.test.ts`)
- Magic-byte verification (`verifyEvidenceImageBuffer`): accepts valid PNG/JPEG/WebP, rejects SVG/HTML/script, rejects HEIC with clear guidance, rejects corrupt/oversized buffers.
- Private evidence route (`/api/challenge/evidence/[fileId]`): returns `403` to unauthenticated or non-owner callers; streams image with `Cache-Control: no-store` and `X-Content-Type-Options: nosniff` to owner or admin.
- Idempotency & Concurrency: same `Idempotency-Key` + same payload replays original receipt; different payload returns `409`; concurrent/duplicate `APPROVE` for same `(event_key, normalized_mssv)` blocked (`409`).
- Admin & Export: unauthenticated `/api/admin/submissions` returns `401`; `APPROVE` without `identity_verified: true` returns `422`; CSV export prepends UTF-8 BOM and neutralizes `=`, `+`, `-`, `@` formula prefixes.
