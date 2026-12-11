# Amar Kharcha — Routes & API Reference

Conventions: **Auth** = Better Auth session cookie; every non-auth handler returns `401 {error:"Unauthorized"}` without one, and scopes all queries by `userId=session.user.id`. No roles anywhere. Errors: `400` validation · `403` default-category edit · `404` not found/not owned · `409` duplicate or in-use · `500 {error:"Internal Server Error"}`. Frontend access is via RTK Query hooks in `src/lib/services/api.ts` unless noted. Frontend route access detail: see `PROJECT_MAP.md` §Auth — middleware (`middleware.ts`) only guards `/, /dashboard, /expenses, /categories`; most pages additionally use `PeriodGate` (→`/login` if no session, →`/onboarding` if no periods); APIs always enforce session. `/namaz` is public.

## Frontend routes (14 documented)

| Route | File | Purpose / main components | Access |
|---|---|---|---|
| `/` | `src/app/page.tsx` | Home: greeting, balance/stats, recent txns of active period, Expense/Income tabs (`ExpenseForm`, `IncomeForm`, `CountUp`) | Protected (middleware + PeriodGate) |
| `/login` | `src/app/login/page.tsx` | `signIn.email` form → `/` | Public; logged-in → `/` (middleware) |
| `/register` | `src/app/register/page.tsx` | `signUp.email` → `/` | Public; logged-in → `/` |
| `/onboarding` | `src/app/onboarding/page.tsx` | Create first period (default today→+1mo) → `/`; redirects to `/login` if no session, `/` if periods exist | Auth-only (self-checked; not in middleware/PeriodGate) |
| `/dashboard` | `src/app/dashboard/page.tsx` | Stat cards, `DailyChart`, `CategoryPieChart`, `MonthlyIncomeTable`, period summary table (`CountUp`) | Protected (middleware + PeriodGate) |
| `/transactions` | `src/app/transactions/page.tsx` | All expenses: search/filter/sort/pagination (20/page), `EditTransactionModal`, delete confirm | PeriodGate only (not middleware) |
| `/income` | `src/app/income/page.tsx` | Monthly accordion (grouped by YYYY-MM from date parts, newest first, monthly totals, newest open by default), `IncomeFormModal` add/edit/delete | PeriodGate only |
| `/savings` | `src/app/savings/page.tsx` | Savings dashboard: Total Savings/Total Spent/Available Balance cards, Add Saving + Add Expense (`SavingFormModal`), history list, edit/delete (confirm) | PeriodGate only |
| `/settings` | `src/app/settings/page.tsx` | Appearance: accent palette presets + custom color picker + live preview; persists to localStorage (`amar-accent-color`), applied globally via `AccentThemeProvider` tokens (light/dark aware) | Auth (session check; middleware-protected) |
| `/pending` | `src/app/pending/page.tsx` | Who-owes-whom two tabs with live totals, CRUD | PeriodGate only |
| `/business` | `src/app/business/page.tsx` | Total Investment/Total Profit summary cards (from all businesses), investment list w/ profit totals, add/edit/delete (confirm+toast), Generate PDF (opens `/business/report` preview) | PeriodGate only |
| `/business/[id]` | `src/app/business/[id]/page.tsx` | Business detail: invested, total profit, return %, profit add/delete history | PeriodGate only |
| `/business/report` | `src/app/business/report/page.tsx` | Read-only all-time Business Profit Report preview (paper layout like periods preview); only actions: Back → `/business`, Download PDF (generates via `generateBusinessPdf`). Fetches `GET /api/reports/business-profits` | PeriodGate only |
| `/categories` | `src/app/categories/page.tsx` | Default (read-only) + custom categories CRUD, icon picker (26 icons) | Protected (middleware + own `useSession`) |
| `/periods` | `src/app/periods/page.tsx` | Period cards (name, month label, range, total+count from `GET /api/periods`), Periods/All Periods view toggle (All = table of every period w/ range, txn count, total + relative bar + grand total), CRUD, set active, `PeriodDocxButton` report export | PeriodGate only |
| `/namaz` | `src/app/namaz/page.tsx` | PrayerBoard for Dhaka; server-fetches Aladhan API (`revalidate 3600`) | **Public** |
| `/` ⚠ duplicate | `src/app/(testing)/page.tsx` + `layout.tsx` | Route-group test page — **conflicts with `/`** | Unverified/unreachable |

## Auth — `src/app/api/auth/[...all]/route.ts`

| Method | URL | Purpose | Frontend caller |
|---|---|---|---|
| GET | `/api/auth/*` | Better Auth: session get etc. (handler-generated) | `useSession()` (`src/lib/auth-client.ts`) |
| POST | `/api/auth/*` | sign-in/sign-up/sign-out (handler-generated; email+password, pw 8–128) | `signIn/signUp/signOut` in login/register/Navbar |

Internal endpoints/shapes are library-generated — **unverified beyond client usage above**.

## Transactions (expenses) — `src/app/api/transactions/route.ts` · `[id]/route.ts`

| Method | URL | Body / Query | Response | DB ops | Caller |
|---|---|---|---|---|---|
| GET | `/api/transactions` | Query: `page=1, limit=20 (1–100), sort=created_desc\|date_desc\|date_asc\|price_desc\|price_asc, startDate, endDate, categoryId, periodId, search` (regex on item/note) | `{transactions[], total, totalAmount, page, limit, totalPages}` | find+count+aggregate-sum on `transactions{userId,...}` | `useGetTransactionsQuery` (home, transactions page) |
| POST | `/api/transactions` | `{date, item, quantity?, unit?, price, categoryId, note?, periodId?}` — required: item/price/categoryId/date (`400` else). No periodId → active period (`400` if none); bad periodId → `404`; category snapshot copied (fallback "Unknown") | `201` created txn | verify period/category ownership, insert | `useAddTransactionMutation` (ExpenseForm) |
| PUT | `/api/transactions/[id]` | `{date, item, quantity?, unit?, price>0, categoryId, note?, periodId?}` all core fields required (`400`); unknown category/period → `404` | `{success:true, transaction}` | ownership check, `$set` (re-snapshots category/period names) | `useUpdateTransactionMutation` (EditTransactionModal) |
| DELETE | `/api/transactions/[id]` | — | `{success:true}` / `404` | delete `{_id,userId}` | `useDeleteTransactionMutation` |

## Categories — `src/app/api/categories/route.ts` · `[id]/route.ts`

| Method | URL | Body | Response | DB ops | Caller |
|---|---|---|---|---|---|
| GET | `/api/categories` | — | `ICategory[]` sorted defaults-first | find `{userId}`; **auto-seeds 18 defaults** if none `isDefault` | `useGetCategoriesQuery` |
| POST | `/api/categories` | `{name, icon}` required (`400`); case-insensitive duplicate name → `409` | `201` category (`isDefault:false`) | insert | `useAddCategoryMutation` |
| PUT | `/api/categories/[id]` | `{name, icon}` required; default → `403`; duplicate → `409`; missing → `404` | `{success:true,name,icon}` | update + propagate `categoryName/Icon` to all matching transactions | `useUpdateCategoryMutation` |
| DELETE | `/api/categories/[id]` | — default → `403`; in-use → `409` | `{success:true}` | count transactions, delete | `useDeleteCategoryMutation` |

## Periods — `src/app/api/periods/route.ts` · `[id]/route.ts` · `[id]/active/route.ts` · `[id]/summary/route.ts`

| Method | URL | Body / notes | Response | DB ops | Caller |
|---|---|---|---|---|---|
| GET | `/api/periods` | — sorted `startDate:-1, endDate:-1` (newest first; page re-sorts same way) | `IPeriodSummary[]{_id,name,startDate,endDate,isActive,total,count}` | periods + aggregate txn totals per periodId | `useGetPeriodsQuery` (PeriodGate, Navbar selector, many pages) |
| POST | `/api/periods` | `{name, startDate, endDate, setActive?}` required; `end<start` → `400`. First period always active; `setActive:true` deactivates others | `201 {...period,total:0,count:0}` | optionally deactivate-all, insert | `useCreatePeriodMutation` (onboarding, periods page) |
| PUT | `/api/periods/[id]` | `{name,startDate,endDate}` required; `end<start` → `400`; missing → `404` | `{success:true}` | update + propagate `periodName` to transactions | `useUpdatePeriodMutation` |
| DELETE | `/api/periods/[id]` | in-use → `409` (with count); missing → `404` | `{success:true}` | delete; if was active, promote newest remaining by startDate | `useDeletePeriodMutation` |
| PATCH | `/api/periods/[id]/active` | — missing → `404` | `{success:true}` | deactivate all → activate target (single-active invariant) | `useSetActivePeriodMutation` (PeriodSelector) |
| GET | `/api/periods/[id]/summary` | — missing → `404` | `IPeriodSummaryReport{period,breakdown[],totalAmount,totalCount}` (category-wise, total desc) | aggregate transactions by categoryId | `useGetPeriodSummaryQuery` (declared) **and** raw `fetch` in `PeriodDocxButton` → DOCX |

## Savings — `src/app/api/savings/route.ts` · `[id]/route.ts`

| Method | URL | Body | Response | DB ops | Caller |
|---|---|---|---|---|---|
| GET | `/api/savings` | — sorted `date:-1, createdAt:-1` | `{transactions[], totalSavings, totalSpent, balance}` (totals summed from returned records) | find `{userId}` on `savings` | `useGetSavingsQuery` |
| POST | `/api/savings` | `{type:"saving"\|"expense", title, amount>0, description?, date}` (`400` invalid); expense > current balance → `400 Insufficient savings balance` | `201` record | balance aggregates, insert | `useAddSavingsTransactionMutation` |
| PUT | `/api/savings/[id]` | Partial `{type?,title?,amount>0,description?,date?}`; resulting balance must stay ≥0 (expense ≤ balance-without-this-record) else `400` | `{success:true}` / `404` | ownership fetch, balance check, `$set` | `useUpdateSavingsTransactionMutation` |
| DELETE | `/api/savings/[id]` | deleting a `saving` that funds existing expenses (balance-without-it < 0) → `400` | `{success:true}` / `404` | balance check, delete `{_id,userId}` | `useDeleteSavingsTransactionMutation` |

## Incomes — `src/app/api/incomes/route.ts` · `[id]/route.ts`

| Method | URL | Body / Query | Response | DB ops | Caller |
|---|---|---|---|---|---|
| GET | `/api/incomes` | Query: `page, limit(≤100), periodId, sort=created_desc\|date_desc\|date_asc\|amount_desc\|amount_asc` | `{incomes[],total,totalAmount,page,limit,totalPages}` | find+count+sum on `incomes{userId,periodId?}` | `useGetIncomesQuery` |
| POST | `/api/incomes` | `{date, source, amount>0, note?, periodId?}` required; period resolution identical to transactions POST (`400` no active / `404` bad) | `201` income | insert w/ denormalized `periodName` | `useAddIncomeMutation` (IncomeForm, IncomeFormModal) |
| PUT | `/api/incomes/[id]` | Partial: any of `{date,source✓non-empty,amount>0,note,periodId}` (`400/404` as noted) | `{success:true}` / `404` | `$set` ownership-scoped | `useUpdateIncomeMutation` |
| DELETE | `/api/incomes/[id]` | — | `{success:true}` / `404` | delete `{_id,userId}` | `useDeleteIncomeMutation` |

## Stats & Reports — `src/app/api/stats/route.ts` · `reports/{daily,monthly,categories,monthly-income}/route.ts`

| Method | URL | Query | Response | DB ops | Caller |
|---|---|---|---|---|---|
| GET | `/api/stats` | — | `{totalExpense,totalIncome,balance(=inc−exp),todayExpense,currentPeriodExpense,currentPeriodIncome,transactionCount}` ⚠ no `monthExpense` despite dashboard using it (always 0) | 6 parallel aggregates/counts; active period looked up first | `useGetDashboardStatsQuery` |
| GET | `/api/reports/daily` | `days=30` | `IDailyReport[]{date:"YYYY-MM-DD",label:"d Mon",total,count}` zero-filled | aggregate by y/m/d of `date` | `useGetDailyReportQuery({days})` (DailyChart) |
| GET | `/api/reports/monthly` | `months=12` | `[{month:"YYYY-MM",label,total,count}]` zero-filled | aggregate by y/m | ⚠ **No caller** (no hook/UI) |
| GET | `/api/reports/categories` | `periodId?` | `{total, categories[]{categoryId,name,icon,total,count}}` sorted desc | aggregate by categoryId | `useGetCategoryBreakdownQuery` (CategoryPieChart) |
| GET | `/api/reports/monthly-income` | `months=12` | `IMonthlyIncome[]{month,label,income,expense,net}` zero-filled | parallel income+expense aggregates by y/m | `useGetMonthlyIncomeQuery` (MonthlyIncomeTable) |

## Pendings — `src/app/api/pendings/route.ts` · `[id]/route.ts`

| Method | URL | Body | Response | DB ops | Caller |
|---|---|---|---|---|---|
| GET | `/api/pendings` | — | `IPendingGrouped{receivables,payables,receivablesTotal,payablesTotal}` (`createdAt:-1`) | find `{userId}`, split by `type` in code | `useGetPendingsQuery` |
| POST | `/api/pendings` | `{type:"they_owe_me"\|"i_owe_them", name, amount>0, note?}` (`400` invalid) | `201` entry | insert | `useAddPendingMutation` |
| PUT | `/api/pendings/[id]` | Partial `{name✓,amount>0,note,type✓}` | `{success:true}` / `404` | `$set` + `updatedAt` | `useUpdatePendingMutation` |
| DELETE | `/api/pendings/[id]` | — | `{success:true}` / `404` | delete `{_id,userId}` | `useDeletePendingMutation` |

## Businesses & Profits — `src/app/api/businesses/route.ts` · `[id]/route.ts` · `[id]/profits/route.ts` · `[id]/profits/[profitId]/route.ts` · `reports/business-profits/route.ts`

| Method | URL | Body | Response | DB ops | Caller |
|---|---|---|---|---|---|
| GET | `/api/businesses` | — sorted `investedDate:-1` | `IBusinessWithTotals[]{...,totalProfit,profitCount}` | businesses + profits aggregate grouped by businessId | `useGetBusinessesQuery` |
| POST | `/api/businesses` | `{name, personName, amount>0, investedDate}` required (`400`) | `201 {...,totalProfit:0,profitCount:0}` | insert | `useAddBusinessMutation` |
| GET | `/api/businesses/[id]` | — | `{business, profits[] (month:-1), totalProfit}` / `404` | find business + its profits | `useGetBusinessQuery` |
| PUT | `/api/businesses/[id]` | Partial `{name✓,personName✓,amount>0,investedDate}` | `{success:true}` / `404` | `$set` + `updatedAt` | `useUpdateBusinessMutation` |
| DELETE | `/api/businesses/[id]` | — | `{success:true}` / `404` | delete business **+ cascade `deleteMany` profits** | `useDeleteBusinessMutation` |
| POST | `/api/businesses/[id]/profits` | `{month:"YYYY-MM" (regex), amount≠0}` (`400`); business missing → `404` | `201` profit | insert `{userId,businessId:id,...}` | `useAddProfitMutation` |
| DELETE | `/api/businesses/[id]/profits/[profitId]` | — | `{success:true}` / `404` | delete by profitId+userId (**business id param ignored**) | `useDeleteProfitMutation` |
| GET | `/api/reports/business-profits` | — all-time, sorted `month:-1, createdAt:-1` | `{profits:[{month,company,amount}], totalInvestment, totalProfit, generatedAt}` | businesses name/amount + all profits joined by businessId; totals = sums of both collections | raw `fetch` in `/business/report` preview page → client PDF (`src/lib/generate-business-pdf.ts`) generated only on Download PDF |

## Frontend service layer (`src/lib/services/api.ts`)

Single RTK Query `apiSlice`: `baseUrl:"/api", credentials:"include"`, tags `Transaction, Category, Stats, Period, DailyReport, Pending, Business, Profit, Income, MonthlyIncome`. Every mutation invalidates its domain tags (transactions also Stats/Period/DailyReport; period activation also Transaction; category update also Transaction). Hooks are exported 1:1 with endpoints above (e.g. `useGetTransactionsQuery`). The only non-RTK calls: Better Auth client and `PeriodDocxButton`'s raw `fetch` + `/namaz` server fetch.

## Relationships

Active period is the hub: transactions/incomes default to it, `/api/stats` scopes "current period" by it, `PeriodGate` requires ≥1 period. Category/period renames propagate denormalized names into transactions (no joins anywhere). Business delete cascades profits; category/period delete is blocked when transactions reference them.
