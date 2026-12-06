# AGENTS.md — VNU-IS Winter Lights 2026

## Project Context
- **Project**: VNU-IS Winter Lights 2026 (Frontend)
- **Stack**: Next.js App Router, TypeScript (strict), Tailwind CSS, Motion, Lucide React, Vitest, Playwright
- **Deadline**: 07/12/2026
- **Roles**: ChatGPT (Architect), Google Antigravity (Builder)

## Global Development Rules
1. **Preserve Originals**: Never overwrite or delete existing `docs/` or original `assets/`.
2. **Design Alignment**: Follow the approved Hi-Fi UI, Moodboard, and Development Handoff. Business requirements confirmed by the Architect override outdated handoff details.
3. **Bilingual UI (VI/EN)**: All user-facing UI must support Vietnamese (default) and English using a single shared page/component implementation with dictionary-based localization. Never duplicate pages per language.
4. **Copy Quality**: Use natural, human-written Vietnamese and English copy. No AI-style filler or decorative emojis.
5. **Architecture Boundaries**: Keep backend, database, and business logic out of frontend scope unless explicitly specified. Use `shared/contracts/` for API types and `lib/client/` for REST API clients.
6. **Code Quality**: Keep components small, typed, and accessible. Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, and tests before completing any task.
7. **Hygiene**: Remove temporary files, caches, and unused artifacts after verification. Never commit secrets (`.env*`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
