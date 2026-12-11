# RESPONSIVE_REPORT — Winter Lights 2026 (TIP-WL-008 / WL-009)

## 1. Viewport Matrix Tested (Playwright Chromium)
Routes checked: `/`, `/warm-winter`, `/challenge`, `/challenge/submit`, `/send`, `/wall`, `/christmas-tree`, `/admin/login`.
Viewports checked: `320x700`, `360x800`, `375x812`, `390x844`, `412x915`, `430x932`, `768x1024`, `1440x900`.

- **Overflow check**: `document.documentElement.scrollWidth <= window.innerWidth`
- **Themes**: Light (`Winter Wonderland`) and Dark (`Đêm xanh, đèn ấm`)
- **Languages**: Vietnamese (`vi`, default) and English (`en`)
- **Reduced Motion**: `prefers-reduced-motion: reduce` verified (`.wl-snowfall` hidden, `.wl-light-up` / `.wl-twinkle` animations disabled).

## 2. Defects Found & Fixed During QA
1. **P0 — 320px horizontal overflow on `/warm-winter`**:
   - Root cause: `Button.tsx` enforced `whitespace-nowrap`, causing long Vietnamese button labels (`Lưu câu trả lời & nhận biên nhận M02`) to push cards past 320px, and `WarmWinterDonationCard.tsx` `<dl>` lacked `min-w-0` inside CSS Grid.
   - Fix: Updated `Button.tsx` to `max-w-full whitespace-normal text-center sm:whitespace-nowrap` and added `min-w-0` + `[overflow-wrap:anywhere]` on `WarmWinterDonationCard.tsx`.
2. **P0 — Next.js 16 `crypto.randomUUID()` prerender warning on `/challenge/submit`**:
   - Fix: Deferred idempotency key generation in `ChallengeSubmitView.tsx` to submit handler.

## 3. Browser & Device Coverage Status
| Environment | Status | Notes |
|---|---|---|
| Chromium Desktop & Mobile Emulation (`320px`–`1440px`) | **PASS** (see `QA_REPORT.md`) | Automated Playwright |
| Firefox | **NOT_RUN** | Playwright Firefox binary not installed locally |
| WebKit / iOS Safari Emulation | **NOT_RUN** | Playwright WebKit binary not installed locally |
| Physical iPhone / Android Devices | **NOT_RUN** | No physical device lab attached; manual checklist in `BTC_OPERATIONS.md` |
