# 02: Category totals on Home

**What to build:** Under the Period header, the PC Home shows a table of the Period's Income and Expenses by Category, with a Saved row, and a note about Uncategorised Transactions that are left out. See [the spec](../spec.md) and **Saved** in CONTEXT.md.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Core: a read-only Period summary built on `totals::for_dates` for the Period's first and last day. It returns Income, Expenses, Saved (= Income + Expenses), per-Category net totals, and the Uncategorised count and sum. `Totals` has the Uncategorised sum but not the count; add the count there or alongside it. Actual Transactions only: no Planned items. All Accounts. Transfers and hidden Manual Transactions are left out, as `for_dates` already does.
- [ ] Command and API: `period_summary_get(period)` (or a name that reads better next to `spendable_get`), with TS types in `src/shared/api`. Nothing is written.
- [ ] Pure TS helper (unit-tested) that builds the table from the summary and the Categories. It makes two sections, Income and Expenses, by Category kind. Each parent row is the sum of the parent's own Transactions and its children's. The children come with it, including a "<Parent> (directly)" row when Transactions sit on the parent itself. Rows are sorted largest absolute amount first, within each section and among children. Each row's share is its absolute amount divided by its section total's absolute amount. Each section has a subtotal.
- [ ] UI: a "Category totals" `HomeCard` with a plain MUI `Table` (per ADR 0004). Income section, Expenses section, each with a bold subtotal, then a bold **Saved** row. Parent rows expand and collapse to show their children (collapsed by default). Columns: Category, amount (`Money`), share (%). An expense Category in credit shows its positive amount and is not clamped.
- [ ] Uncategorised note: if the Period has any, a `Muted` line such as "3 Uncategorised Transactions (−120.00) not shown", with a link that navigates to the Uncategorised view. Home needs a way to navigate (for example an `onNavigate` prop from the shell).
- [ ] Empty state: a Period with no Income and no Expenses shows "No Income or Expenses in <Period>" instead of the table. The Uncategorised note can still appear.
- [ ] Reloads on Period change, on `useWhenVisible` and on `useDataChanged`, as the old Home did.
- [ ] Tests (core): Income and Expense Categories are split by kind, not by sign. A Refund reduces its Category. A Category in credit stays positive. Transfers are excluded. A matched Manual Transaction is counted once. Uncategorised Transactions are counted and summed but kept out of Income and Expenses. Only the Period's dates count. Tests (TS): the table helper's grouping, "(directly)" rows, sorting, shares (including a zero section total) and subtotals.
- [ ] Verify in headless Chrome: a Period with data, an empty Period, a Period with Uncategorised Transactions, expand and collapse, PC layout, light and dark. Check that no write command is invoked.
