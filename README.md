# VNU-IS Winter Lights 2026 — Frontend

Next.js App Router + TypeScript frontend for **VNU-IS Winter Lights 2026**.

## Prerequisites
- Node.js 20+
- npm

## Setup
```bash
npm install
```

## Scripts
- `npm run dev` — Start development server
- `npm run build` — Production build
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npx next typegen && npx tsc --noEmit` — TypeScript check
- `npm run test` — Run Vitest unit tests
- `npm run test:e2e` — Run Playwright end-to-end tests (`NEXT_PUBLIC_USE_MOCK_API=true` in test config)

## Features & Routes
- `/` — Homepage with hero, server-synced countdown (`2026-12-24 00:00 ICT`), dual theme toggle, and VI/EN switch
- `/warm-winter` — 4-scene storytelling page with non-scannable QR placeholder until official BCH confirmation
- `/send` & `/received` — Bilingual wish submission with Unicode counters, idempotency keys, and in-memory receipt guard
- `/wall` & `/rules` — Wish wall with cursor pagination, optimistic likes, 5-reason report modal, and privacy rules
- `/admin/login` & `/admin` — Admin sign-in, wish moderation queue, and report resolution
- `/dev/components` — Development-only component preview (returns 404 in production)

## UI, Theme & Assets
- Bilingual Vietnamese (default) and English via dictionary localization (`lib/i18n/`)
- Dual theme: Light (`#FFFAF8` / `#F5DDE5` / `#942347`) and Dark (`#10271F` / `#1C4033` / `#6F191E`), persisted without hydration flash
- Cropped WebP illustrations and SVG icons in `public/assets/` with attribution documented in `docs/ASSETS.md`

## Pending Backend & Release Dependencies
- Same-origin `/api/*` backend endpoints (`docs/API_CONTRACT.md` — currently PROPOSED)
- Independent recipient consent verification workflow and backend endpoints
- Official Warm Winter donation QR / campaign confirmation from BCH
- Lead confirmation on internal Hi-Fi illustration licensing
