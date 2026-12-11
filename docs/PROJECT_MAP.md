# Amar Kharcha — Project Map

Personal expense tracker organized around **custom salary periods** (e.g. 28 Sep → 28 Oct), not calendar months. Single-user accounts; no roles/admin. Expenses & incomes auto-attach to the active period. Also tracks pending dues, business investments/profits, and prayer times (`/namaz`).

Detailed routes/APIs: [`API_REFERENCE.md`](./API_REFERENCE.md). Short rules: [`../AGENTS.md`](../AGENTS.md).

## Stack

| Layer | Tech (from `package.json`) |
|---|---|
| Framework | Next.js `16.3.0` App Router + React `19.2.8` + TypeScript `^5` (strict, `@/* → src/*`) |
| Styling | Tailwind CSS v4 (`@tailwindcss/postcss`, CSS-first in `src/app/globals.css`, `@theme` + `.dark` vars; no `tailwind.config`) |
| DB | MongoDB via official `mongodb` driver (`^7.6`), raw collections — **no ORM/mongoose** |
| Auth | Better Auth `^1.7.6` (`better-auth`, `@better-auth/mongo-adapter`), email+password |
| State/API client | Redux Toolkit `^2.12` + RTK Query (`src/lib/services/api.ts`, sole API layer) |
| Charts/UI | Recharts `^3`, `react-icons/fa` (icons stored as string names, resolved via `* as FaIcons`), `lucide-react` (PrayerBoard), `next-themes`, `sonner` toasts |
| Export | `docx` `^9.8` client-side DOCX generation |
| Lint/format | Biome `2.4.2` (`biome.json`: recommended next/react domains, 2-space) |
| Unused deps (verified: no imports in `src/`) | `zod`, `file-saver` |
| Package manager | **Ambiguous**: both `bun.lock` and `package-lock.json` present. Scripts are manager-agnostic. |

> Next.js 16: read `node_modules/next/dist/docs/` before using APIs from training memory (see `AGENTS.md`).

## Folder structure

```
src/proxy.ts                   # cookie-presence route guard (Next 16 proxy convention; was root middleware.ts)
next.config.ts                 # empty config
src/
  app/
    layout.tsx                 # Root: Inter font, DNS setServers(1.1.1.1/8.8.8.8), <AppProviders><Navbar/>{children}
    globals.css                # Tailwind v4 theme tokens (light green / dark green)
    page.tsx                   # / home (greeting, stats, recent txns, add expense/income tabs)
    login/ register/ onboarding/
    transactions/ income/ pending/ business/[id]/ categories/ periods/ dashboard/ namaz/
    (testing)/                 # ⚠ route-group test page/layout — collides with / (see issues)
    components/                # see inventory below
    providers/AppProviders.tsx # ThemeProvider > AccentThemeProvider > StoreProvider > ConfirmProvider + ToastProvider
    settings/page.tsx          # /settings: accent color presets + custom picker (localStorage `amar-accent-color`)
    providers/StoreProvider.tsx
    providers.tsx              # ⚠ unused duplicate ThemeProvider wrapper
    api/                       # Route Handlers — full inventory in API_REFERENCE.md
  lib/
    mongodb.ts                 # MongoClient promise singleton (global in dev); throws if MONGODB_URI unset
    auth.ts / auth-client.ts   # Better Auth server / client (`useSession, signIn, signUp, signOut`)
    services/api.ts            # RTK Query apiSlice (baseUrl /api, credentials:include, 10 tagTypes)
    store.ts / hooks.ts        # makeStore(), typed useApp{Dispatch,Selector,Store}
    types/index.ts             # IPeriod, ICategory, ITransaction, IPending, IBusiness, IProfit, IIncome, reports
    default-categories.ts      # 18 DEFAULT_CATEGORIES, 26 CATEGORY_ICONS, 9 UNITS
    db-indexes.ts              # ⚠ createIndexes() never called anywhere
    generate-period-docx.ts    # DOCX builder + downloadBlob + slugifyFilename
    docx/period-report.ts      # IPeriodSummaryReport type (DOCX input)
public/                        # default Next SVGs only
record.js                      # personal notes/data-flow image links (not app code)
Data Flow Architecture.png     # diagram image
```

## Frontend architecture & components

All pages except `/namaz`, `/login`, `/register`, `/(testing)` are client components using RTK Query hooks. Root layout wraps everything in `AppProviders` (theme → Redux → confirm dialog → toast) + sticky `Navbar`.

**Dynamic accent theme:** `src/lib/theme-accent.ts` expands one selected hex color into all design tokens (hex `--color-*` + HSL-channel vars `--primary`/`--card`/… used by charts, plus `--gradient-*`/`--glow`), tuned separately for light/dark. `AccentThemeProvider` applies them as inline `:root` vars and persists the choice in localStorage; `next-themes` still owns light/dark/system. Semantic red/green in a few spots (errors, income/profit amounts on some pages, pie-chart palette, prayer board) intentionally stays fixed; everything token-based (surfaces, nav, cards, borders, primary buttons, inputs, focus rings) follows the accent.

| Component | Responsibility |
|---|---|
| `Navbar.tsx` | Desktop links + mobile drawer; shows links/`PeriodSelector`/logout only when session exists. Links: Home, Transactions, Income, Pending, Business, Categories, Periods, Dashboard (**no Namaz link**) |
| `PeriodSelector.tsx` | Navbar dropdown to switch active period (`setActivePeriod`) |
| `PeriodGate.tsx` | Wrapper: no session → `/login`; 0 periods → `/onboarding`; else children. Used by home, dashboard, transactions, income, pending, business, business/[id], periods |
| `ExpenseForm.tsx` / `IncomeForm.tsx` | Home add-expense / add-income forms (quick inline category create; period defaults to active). On submit only non-date fields reset — the selected date is retained for the next entry (same in `IncomeFormModal` on reopen); date values via `src/lib/date-input.ts` (local calendar date, no UTC/`toISOString` shifting) |
| `EditTransactionModal.tsx` | Edit expense (categories + `updateTransaction`) |
| `IncomeFormModal.tsx` | Add/edit income (used by `/income`) |
| `ConfirmDialog.tsx` | `ConfirmProvider` + `useConfirm()` themed confirm hook |
| `ToastProvider.tsx` | `sonner` `<Toaster>` synced to theme |
| `ThemeToggle.tsx` | light/dark/system switch (mounted-guard vs hydration) |
| `CountUp.tsx` | Animated number stat |
| `DailyChart.tsx` / `CategoryPieChart.tsx` / `MonthlyIncomeTable.tsx` | Dashboard charts/table via `getDailyReport` / `getCategoryBreakdown` / `getMonthlyIncome` |
| `PeriodDocxButton.tsx` + `ReportPreviewModal.tsx` | Fetch `/api/periods/[id]/summary` via raw `fetch`, preview, then client-generate `.docx` |
| `PrayerBoard.tsx` | Bengali prayer-time board (countdown/next prayer, Hijri date); props from server page |

Page-level hooks generally: home (`stats, periods, transactions` + forms), transactions page (list/filter/search/pagination/sort + edit + delete), income (list + modal CRUD), pending (two tabs they_owe_me/i_owe_them), business list + detail (profits), categories (custom CRUD, defaults read-only), periods (CRUD + set-active + DOCX), dashboard (stats cards + period table + 3 chart components).

## Data flow

```
Component → RTK Query hook (api.ts) ──fetchBaseQuery /api, credentials:include──▶ Next Route Handler
  │ (tag invalidation refetches)            │ auth.api.getSession(headers) → 401 if none
  │                                          │ mongodb driver → collection query/aggregate (all scoped userId)
  └◀── JSON (ObjectIds stringified) ◀────────┘
Auth: component → auth-client (signIn/signUp/useSession) → /api/auth/[...all] → Better Auth → Mongo (adapter)
DOCX: PeriodDocxButton → fetch summary → ReportPreviewModal → generatePeriodDocx() (browser Blob) → download
Namaz: server page fetch Aladhan API (revalidate 3600) → PrayerBoard props (only direct external fetch in app)
```

## Backend architecture

No separate backend/controllers/services layer. Each Route Handler is self-contained: `getSession → validate → clientPromise.db().collection(...) → NextResponse.json`. Errors: `401 {error:"Unauthorized"}`, `400` validation, `404` not-found/ownership, `409` conflict (duplicates/in-use), `403` editing defaults, `500 {error:"Internal Server Error"}`. Ownership is enforced by always filtering `{_id, userId}` or `{userId}` (`userId = session.user.id`, a string). Full per-endpoint detail in `API_REFERENCE.md`.

## Database (MongoDB, raw driver — schemas are the `src/types/index.ts` interfaces + handler code)

Default DB from `MONGODB_URI` connection string (db name **unverified** — taken from URI/`client.db()`).

| Collection | Fields (types) | Notes |
|---|---|---|
| `periods` | `userId:string, name:string, startDate:Date, endDate:Date, isActive:boolean, createdAt:Date` | Exactly one `isActive:true` per user (enforced in handlers). Delete blocked if transactions use it; deleting active promotes newest remaining (`startDate:-1`) |
| `transactions` (expenses) | `userId, periodId:string\|null, periodName, date:Date, item, quantity:number\|null, unit:UnitType\|null, price:number, categoryId:string, categoryName, categoryIcon, note, createdAt, updatedAt` | Denormalized `categoryName/Icon`, `periodName` copied at write & kept in sync on category/period rename |
| `categories` | `userId, name, icon:string(react-icons/fa name), isDefault:boolean, createdAt` | 18 seeded per user lazily on first `GET /api/categories` if none with `isDefault`. Defaults immutable; custom delete blocked if in use |
| `incomes` | `userId, periodId, periodName, date, source, amount:number, note?, createdAt, updatedAt` | Same period resolution as transactions |
| `savings` | `userId, type:"saving"\|"expense", title, amount:number>0, description, date:Date, createdAt, updatedAt` | Balance = savings − expenses, enforced ≥0 server-side on create/edit/delete; no period link |
| `pendings` | `userId, type:"they_owe_me"\|"i_owe_them", name, amount, note?, createdAt, updatedAt` | Grouped+totaled in `GET` response |
| `businesses` | `userId, name, personName, amount:number, investedDate:Date, createdAt, updatedAt` | Delete cascades to `profits` |
| `profits` | `userId, businessId:string, month:"YYYY-MM", amount:number (may be negative), createdAt` | Read via `GET /api/businesses/[id]` and all-time `GET /api/reports/business-profits` (PDF report) |
| Better Auth collections | adapter-managed (standard names `user/session/account/verification` — **unverified** in this codebase) | Session: 7-day expiry, refresh age 1 day (`src/lib/auth.ts`) |

No soft-delete, no timestamps middleware, no migrations. `src/lib/db-indexes.ts:createIndexes()` (transactions `{userId,date}`, `{userId,categoryId}`, `{userId,type,date}` — `type` field doesn't exist on transactions; categories unique `{userId,name}`) is **never invoked** — indexes unverified in any live DB.

## AuthN/AuthZ

- **Flow**: `register` → `authClient.signUp.email({name,email,password,callbackURL:"/"})`; `login` → `signIn.email(...)`; both → `/`. Password 8–128 chars (Better Auth config + form `minLength`). Logout: `signOut()` in Navbar → `/login`. Session cookie via `nextCookies()` plugin prevents manual cookie setting.
- **No roles/permissions** — any authenticated user owns only their `userId`-scoped data. There is no admin.
- **Route protection is 3-layered & incomplete**:
  1. `src/proxy.ts`: `getSessionCookie` (presence only, no server validation) guards all app pages (`/`, `/dashboard`, `/transactions`, `/income`, `/pending`, `/business`, `/categories`, `/periods`, `/settings`, `/onboarding`); redirects logged-in users away from `/login|/register`. Matcher excludes `/api`.
  2. `PeriodGate` (component) on most pages → login/onboarding redirects.
  3. Every API handler (except auth) validates `auth.api.getSession()` → `401`. This is the real boundary.
  - `/namaz` is intentionally public. The proxy is defense-in-depth only; API session checks are authoritative. See `docs/SECURITY_AUDIT.md`.

## Integrations & env vars

| Integration | Where |
|---|---|
| MongoDB Atlas (URI) | `src/lib/mongodb.ts` |
| Aladhan prayer API `api.aladhan.com/v1/timingsByCity?city=Dhaka&country=Bangladesh&method=1` | `src/app/namaz/page.tsx` (server fetch, `revalidate:3600`; throws on failure) |
| DOCX generation | `docx` pkg, client-side only |

Env var **names only** (`.env.local`, values never documented): `MONGODB_URI`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `NEXT_PUBLIC_APP_URL` (auth-client baseURL fallback `http://localhost:3000`).

## Scripts (`package.json`)

`dev` = `next dev` · `build` = `next build` · `start` = `next start` · `lint` = `biome check` · `format` = `biome format --write`. **No test script / tests exist.**

## Known issues & limitations (verified in source)

1. `src/app/(testing)/page.tsx` and `src/app/page.tsx` both resolve to `/` (route group) — duplicate-route conflict; testing page effectively unreachable/conflicting.
2. Middleware protected list misses most app pages and lists nonexistent `/expenses` (see Auth).
3. `src/types/index.ts` declares `IDashboardStats` **twice** (merged by TS): dashboard reads `monthExpense` (only in 1st decl.) but `GET /api/stats` never returns it → "This Month" card always 0.
4. `GET /api/reports/monthly` has **no caller** (no RTK hook/UI) — orphaned endpoint.
5. `createIndexes()` never called; `src/app/providers.tsx` unused; `zod`/`file-saver` unused deps.
6. Validation asymmetry: `POST /api/transactions` only checks presence (negative/string price can pass), while PUT + most other handlers enforce positive numbers. `search` and category-name values are interpolated raw into Mongo `$regex` (unescaped).
7. `DELETE .../profits/[profitId]` ignores the business id (filters by profitId+userId only).
8. `/namaz`: hardcoded Dhaka, `console.log` debug left in server page, no error UI if Aladhan fails, not linked from Navbar.
9. Hardcoded signature name "Mursalin Hossain" in DOCX generator; layout does a top-level DNS `setServers` hack.
10. `README.md` claims period delete auto-promotes, but API blocks deleting any period with transactions (promotion only when the active period is empty).

## Unverified / unknowns

Live DB name, actual indexes, Better Auth internal collection names/schema, deployment env (`.vercel/` present but not inspected), whether the duplicate `/` route builds in production.
