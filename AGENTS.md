<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Amar Kharcha — Agent Guide (read first, keep concise)

Personal expense tracker built around **custom salary periods** (e.g. 28 Sep → 28 Oct), not calendar months. Expenses/incomes auto-attach to the user's single active period. Also: categories, pending dues, business investments/profits, savings (saving/expense records, balance never negative), DOCX period reports, public prayer-times page (`/namaz`).

**Details:** [`docs/PROJECT_MAP.md`](docs/PROJECT_MAP.md) (architecture, DB, auth, components, known issues) · [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md) (every route + endpoint) · [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md) (findings, fixes, residuals). Read only the relevant section before a task.

## Stack & commands

- Next.js **16.3** App Router + React 19 + TypeScript (strict, `@/* → src/*`), Tailwind v4 (CSS-first, `src/app/globals.css`), MongoDB raw driver (no ORM), Better Auth (email/password), Redux Toolkit/RTK Query, Recharts, `react-icons/fa`, `next-themes`, `sonner`, `docx`.
- `npm run dev|build|start` · `npm run lint` (Biome check) · `npm run format`. No tests. Both `bun.lock` and `package-lock.json` exist — don't add a third lockfile.
- Env names (never values): `MONGODB_URI`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`.

## Layout essentials

- `src/app/api/**` — self-contained Route Handlers (auth session check → Mongo → JSON). No controller/service layer.
- `src/lib/services/api.ts` — **only** frontend API layer (RTK Query, `baseUrl:/api`, tag invalidation). Don't add `fetch` calls elsewhere (existing exceptions: auth client, `PeriodDocxButton`, `/namaz`).
- `src/lib/mongodb.ts` (`clientPromise` singleton), `src/lib/auth.ts`/`auth-client.ts`, `src/types/index.ts`, `src/lib/default-categories.ts` (18 defaults auto-seeded on first categories GET).
- `src/proxy.ts` (Next 16 proxy convention — root `middleware.ts` is silently ignored) cookie-guards all app pages; real API protection is `auth.api.getSession()` → 401 in every handler + `userId` scoping. Shared input hardening: `src/lib/api-security.ts`. `PeriodGate` redirects no-session→`/login`, no-periods→`/onboarding`.

## Permanent rules

1. Always understand the existing implementation before modifying anything.
2. Never rewrite existing functionality unnecessarily.
3. Follow the project's existing architecture and coding patterns.
4. Avoid unnecessary dependencies. (`zod`, `file-saver` are installed but unused — don't assume they're used.)
5. Prefer simple, maintainable solutions.
6. Do not invent APIs, models, functions, or file paths. Check `docs/API_REFERENCE.md` first.
7. Before changing something, inspect its dependencies and related functionality.
8. After every development task, update the relevant documentation.
9. When adding or modifying routes, APIs, schemas, or important functionality, update the corresponding documentation in the same task.
10. Keep AGENTS.md concise. Put detailed technical information in the dedicated documentation files.

## Critical gotchas (verified — see PROJECT_MAP for full list)

- Next 16 specifics: check `node_modules/next/dist/docs/` before writing code.
- `IDashboardStats` is declared twice in `src/types/index.ts`; `/api/stats` doesn't return `monthExpense` (dashboard card always 0).
- `src/app/(testing)/` route group collides with `/`; `GET /api/reports/monthly` has no caller; `src/lib/db-indexes.ts` is never called; `src/app/providers.tsx` is unused (use `providers/AppProviders.tsx` via root layout).
- Transactions/incomes/periods use denormalized names (`categoryName`, `periodName`) — renames must propagate, as existing PUT handlers do. Exactly zero-or-one active period per user.
- No roles: ownership = `userId` filter everywhere. Never expose secrets in docs/code.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
