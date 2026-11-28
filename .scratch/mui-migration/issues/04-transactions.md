# 04: Migrate Transactions (`features/transactions`) to MUI

**What to build:** Replace every native element and `className` in Transactions (`features/transactions`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01, 03

**Status:** ready-for-agent

- [ ] `TransactionsPage`: MUI `Table` with `TableSortLabel` driven by the existing `transactionTable.ts` sort and filters (no logic changes); filters as `TextField`/`Autocomplete`
- [ ] `TransactionDialog`: MUI `Dialog` (`fullScreen` on the phone), Escape/Cancel still call `onCancel`
- [ ] `TransactionForm` (dates as `TextField type="date"`), `TransactionSummary`, `UncategorisedPage`
- [ ] No `className` or native form/table elements left in these files
- [ ] Verification per the spec (Transactions is a phone view: check both layouts)
