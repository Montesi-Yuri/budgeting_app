# 02: Category totals on Home

**What to build:** Under the Period header, the PC Home shows a table of the Period's Income and Expenses by Category, with a Saved row, and a note about Uncategorised Transactions that are left out. See [the spec](../spec.md) and **Saved** in CONTEXT.md.

**Blocked by:** 01

**Status:** resolved

- [x] Core: a read-only Period summary built on `totals::for_dates` for the Period's first and last day. It returns Income, Expenses, Saved (= Income + Expenses), per-Category net totals, and the Uncategorised count and sum. `Totals` has the Uncategorised sum but not the count; add the count there or alongside it. Actual Transactions only: no Planned items. All Accounts. Transfers and hidden Manual Transactions are left out, as `for_dates` already does.
- [x] Command and API: `period_summary_get(period)` (or a name that reads better next to `spendable_get`), with TS types in `src/shared/api`. Nothing is written.
- [x] Pure TS helper (unit-tested) that builds the table from the summary and the Categories. It makes two sections, Income and Expenses, by Category kind. Each parent row is the sum of the parent's own Transactions and its children's. The children come with it, including a "<Parent> (directly)" row when Transactions sit on the parent itself. Rows are sorted largest absolute amount first, within each section and among children. Each row's share is its absolute amount divided by its section total's absolute amount. Each section has a subtotal.
- [x] UI: a "Category totals" `HomeCard` with a plain MUI `Table` (per ADR 0004). Income section, Expenses section, each with a bold subtotal, then a bold **Saved** row. Parent rows expand and collapse to show their children (collapsed by default). Columns: Category, amount (`Money`), share (%). An expense Category in credit shows its positive amount and is not clamped.
- [x] Uncategorised note: if the Period has any, a `Muted` line such as "3 Uncategorised Transactions (−120.00) not shown", with a link that navigates to the Uncategorised view. Home needs a way to navigate (for example an `onNavigate` prop from the shell).
- [x] Empty state: a Period with no Income and no Expenses shows "No Income or Expenses in <Period>" instead of the table. The Uncategorised note can still appear.
- [x] Reloads on Period change, on `useWhenVisible` and on `useDataChanged`, as the old Home did.
- [x] Tests (core): Income and Expense Categories are split by kind, not by sign. A Refund reduces its Category. A Category in credit stays positive. Transfers are excluded. A matched Manual Transaction is counted once. Uncategorised Transactions are counted and summed but kept out of Income and Expenses. Only the Period's dates count. Tests (TS): the table helper's grouping, "(directly)" rows, sorting, shares (including a zero section total) and subtotals.
- [x] Verify in headless Chrome: a Period with data, an empty Period, a Period with Uncategorised Transactions, expand and collapse, PC layout, light and dark. Check that no write command is invoked.

## Comments

**Implemented (2026-12-06).**

- **Core:** `Totals` gains `uncategorised_count` (a `COUNT(*)` in `for_dates`). New module `core/src/period_summary.rs`: `PeriodSummary { period, first_day, last_day, income_minor, expenses_minor, saved_minor, categories: Vec<CategoryTotal>, uncategorised_count, uncategorised_minor }` and `for_period(store, period)`, a thin layer over `totals::for_dates` (so Transfers, hidden Manual Transactions and the "pending Suggestions count" rule come with it). Tests in `core/tests/period_summary.rs`.
- **Command / API:** `period_summary_get(period)` (read-only); `summaryApi.periodSummaryGet` and the `PeriodSummary` / `CategoryTotal` types in `src/shared/api/summary.ts`.
- **Table helper:** `features/home/lib/categoryTotals.ts`: `categoryTotalsTable(totals, categories)` → `{ income, expenses, savedMinor }`; each section `{ kind, label, rows, totalMinor }`; each row `{ key, categoryId, label, amountMinor, share, direct, children }`. Sections are by the total's kind. Decisions: a "(directly)" row appears only when the parent also has children with Transactions (otherwise the parent row has no children and no expand button); `share` is `null` (shown "—") when the section total is 0; a total whose Category isn't in `categories_list` (or whose parent isn't) is a top-level "Unknown Category" row / stands alone; ties sort by name. Also `shareLabel` and `uncategorisedNote`.
- **UI:** `components/CategoryTotals.tsx` (small MUI `Table`; expand button labelled "Show/Hide the Categories in <Parent>" with `aria-expanded`); `HomePage` loads `period_summary_get` + `categories_list` and reloads on Period change, `useWhenVisible` and `useDataChanged`. The Uncategorised note ends with a "Categorise them" link; `HomePage` takes `onOpenUncategorised` from `App`. Both sections are always shown (an empty one is just its subtotal at 0). The empty state shows when Income and Expenses are 0 and there are no Category totals.
- **Harness:** `fixtures.mjs` gains a `period_summary_get` reply and a child Category "Bakery" under Groceries.
