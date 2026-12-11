# SCAN_REPORT — Winter Lights 2026 (TIP-WL-001)

**Date**: 2026-12-11
**Baseline Commit**: `a049c2e` (`feat(tip-12): integrate homepage activities, navigation, E2E tests, and QA`)
**Pre-existing Untracked Files**: `Lecture_1.pdf`, `Lecture_2.pdf` (preserved untouched)
**Environment**: `.env.local` absent (`ENV_LOCAL_EXISTS=false`); local/staging verification uses `InMemoryBackendStore` / `mock-adapter.ts` + local private storage. Production URL (`https://christmas-khud.vercel.app/`) was NOT mutated or load-tested.

---

## 1. Tech Stack & Dependencies (Verified from `package.json`)
- **Framework**: Next.js `16.5.0` (App Router, `cacheComponents: true`, `partialPrefetching: true`, Turbopack)
- **UI / Styling**: React `19.3.1`, TypeScript `^5` (strict), Tailwind CSS `4.3.3`, Motion `^15.0.1`, Lucide React `^1.88.0`
- **Backend / Validation**: `@supabase/supabase-js` `^2.120.0`, `zod` `^4.6.7`, `server-only` `^0.0.1`
- **Testing**: Vitest `^5.1.2`, Playwright `^1.65.2` (Chromium installed; Firefox & WebKit `MISSING` locally)

## 2. Existing Routes & Features
- **Public (`app/(public)/`)**:
  - `/` (`HomeView.tsx`): Hero, `CountdownTimer` (server-synced to `REVEAL_AT_ISO`), Activities (`/christmas-tree`, `/gift-hunt`), Warm Winter strip.
  - `/send` (`SendWishView.tsx`): Anonymous wish submission with `Idempotency-Key`, keyword/PII filter, optional recipient email consent.
  - `/received` (`ReceivedView.tsx`): Post-submission confirmation reading `sessionStorage` receipt (clears on unmount).
  - `/wall` (`WishWallView.tsx`): Approved wishes with keyset pagination, like/unlike (`wl_vid` HMAC cookie), report modal, pre/post-reveal name masking.
  - `/warm-winter` (`WarmWinterView.tsx`): Currently 4 basic cards (01–04), `DONATION_ENABLED=false` placeholder.
  - `/christmas-tree` (`ChristmasTreeView.tsx`): Interactive SVG tree editor (`localStorage`, keyboard nudge/delete, PNG export). Usable for M03!
  - `/gift-hunt` (`GiftHuntView.tsx`): 20s mini-game unlocking 4 ornaments (M05 optional entertainment only).
  - `/rules`, `/consent`: Rules & privacy, recipient consent token verification.
- **Admin (`app/admin/`)**:
  - `/admin/login`, `/admin` (`AdminDashboardView.tsx`): AES-256-GCM encrypted `wl_admin_session` cookie + Supabase Auth + `admin_allowlist`. Tabs: `wishes` (pending/approved/hidden/rejected) and `reports`.
- **Database (`db/migrations/001`–`004`)**:
  - PostgreSQL/Supabase tables: `wishes`, `likes`, `reports`, `admin_allowlist`, `audit_logs`, `rate_limits`, plus consent token columns/RPCs.
  - **Gap**: No challenge tables, no evidence submission tables, no private Storage bucket/policies yet.

## 3. Baseline Command Results
- `node ./node_modules/typescript/bin/tsc --noEmit` -> **PASS** (Exit 0)
- `node ./node_modules/eslint/bin/eslint.js app components lib shared tests` -> **PASS** (Exit 0)
- `node ./node_modules/vitest/vitest.mjs run` -> **PASS** (12 files, 64 tests passed)
- Playwright browsers check: `chromium: INSTALLED`, `firefox: MISSING`, `webkit: MISSING`

## 4. Baseline Visual & Storyboard Audit (Observed)
- **Screenshots**: `docs/winter-lights-upgrade/evidence/baseline/` (`home`, `warm-winter`, `send`, `wall`, `christmas-tree` at `1440x900` and `390x844` light mode; zero horizontal overflow observed on those 5 routes).
- **Observed Defects in `/warm-winter` (Severity)**:
  1. **P0 — Incomplete Storyboard**: Only 4 generic scenes instead of the approved 6-scene Warm Winter journey; no M02 reflection prompt/receipt; no direct link to `/challenge`.
  2. **P0 — Below-fold `<Reveal>` opacity**: `<Reveal>` uses `whileInView` starting at `opacity: 0`; on initial load / anchor jump / full-page capture, Scene 04 remained invisible (`opacity: 0`) until scrolled into view.
  3. **P0 — Donation QR Missing**: `DONATION_ENABLED=false` shows placeholder box; official BIDV QR image was provided by owner and must be cropped (QR square only) and paired with coded text, copy/save actions, and voluntary notice while preserving env kill-switch.
  4. **P0 — Challenge & Evidence Missing**: No `/challenge`, no `/challenge/submit`, no private evidence storage, no admin evidence review/export.
- **Reveal Date Conflict Check**:
  - `shared/contracts/config.ts` & `.env.example`: `REVEAL_AT_ISO = "2026-12-23T17:00:00Z"` (`2026-12-24 00:00 ICT`).
  - Older handoff docs mention 25/12. **Decision**: Preserve `2026-12-23T17:00:00Z` (24/12/2026 00:00 ICT) as configured on server; do not silently change.

## 5. File Ownership Map (Upgrade)
- **WL-002**: `shared/contracts/challenge.ts`, `shared/contracts/config.ts`, `shared/contracts/index.ts`, `lib/server/env.ts`, `app/api/config/route.ts`, `tests/challenge-contracts.test.ts`
- **WL-003**: `public/assets/campaign/warm-winter-qr.png`, `lib/assets.ts`, `lib/i18n/types.ts`, `lib/i18n/dictionaries.ts`, `components/features/warm-winter/*`
- **WL-004**: `db/migrations/005_challenge_and_evidence.sql`, `db/migrations/005_challenge_and_evidence.rollback.sql`, `lib/server/image-verify.ts`, `lib/server/evidence-storage.ts`, `lib/server/challenge-session.ts`, `lib/server/csv-export.ts`, `lib/server/store/*`, `app/api/challenge/*`, `app/api/admin/submissions/*`, `lib/client/api-client.ts`, `lib/client/mock-adapter.ts`, `tests/helpers/in-memory-store.ts`, `tests/api/challenge-backend.test.ts`
- **WL-005**: `app/(public)/challenge/page.tsx`, `components/features/challenge/ChallengeView.tsx`, `components/features/challenge/useChallengeDraft.ts`, `components/layout/nav-items.ts`, `components/features/home/HomeView.tsx`, `components/features/received/ReceivedView.tsx`, `components/features/tree/ChristmasTreeView.tsx`
- **WL-006**: `app/(public)/challenge/submit/page.tsx`, `components/features/challenge/ChallengeSubmitView.tsx`, `EvidenceSlotUploader.tsx`, `ChallengeStatusCard.tsx`
- **WL-007**: `components/features/admin/AdminDashboardView.tsx`, `AdminSubmissionsPanel.tsx`, `AdminSubmissionDetailModal.tsx`, `useAdminSubmissions.ts`
- **WL-008/009/010**: Polish, `tests/e2e/winter-lights-upgrade.spec.ts`, QA/AC/Cleanup/Operations reports.
