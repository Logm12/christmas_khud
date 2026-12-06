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
- `npx tsc --noEmit` — TypeScript type check
- `npm run test` — Run Vitest unit tests
- `npm run test:e2e` — Run Playwright end-to-end tests

## Project Structure
- `app/(public)/` — Public-facing routes
- `app/admin/` — Admin routes
- `components/ui/` — Reusable UI primitives
- `components/layout/` — Layout components
- `components/effects/` — Visual and motion effects
- `components/features/` — Feature-specific modules
- `lib/client/` — REST API client utilities
- `lib/i18n/` — Bilingual (VI/EN) dictionaries and provider
- `shared/contracts/` — Shared TypeScript contracts
- `public/assets/` — Public static assets
- `styles/` — Global and theme styles
- `tests/` — Unit and E2E tests
