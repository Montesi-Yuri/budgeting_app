# 04: All Accounts on Transactions, and opening them from Home

**What to build:** The Transactions page gains an **All Accounts** choice that lists the Transactions of every Account together. Clicking a Category row in Home's Category totals opens the Transactions page on All Accounts, filtered to that Category (with its children) and the Home Period. See [the spec](../spec.md).

**Blocked by:** 02

**Status:** resolved

- [x] Core and command: list the Transactions of every live Account (for example `transactions_list_all`, or make the Account optional on `transactions_list`), with the same rules as `list_for_account`, so hidden Manual Transactions stay hidden. `TransactionView` must carry the Account (id and name) if it doesn't already.
- [x] Transactions page: the Account selector gets an "All Accounts" option. In that mode the table has an Account column. Sorting, the text / Category / Period filters, editing, changing the Category and deleting work as they do for one Account. `transactionTable.ts` stays pure and tested.
- [x] Decide and implement what needs one Account. Adding a Manual Transaction should default the Account field, or ask for it, when All Accounts is selected. If the page shows anything per-Account (a balance or Import entry points), hide it in All Accounts mode. Note the choices in the Comments when done.
- [x] Opening from Home: a Category row in Home's table (parent or child, including "(directly)") opens Transactions with All Accounts, the Category filter (`{ categoryId }`, which covers children; for "(directly)", the parent) and the Period filter. This needs a way to pass an initial filter when navigating, for example by setting the page's remembered filter before switching view, or a navigation argument. Expanding or collapsing a parent row must stay a separate control from opening it.
- [x] Sync refresh: the All Accounts list refreshes when the list for one Account would (see `VIEWS_BY_ENTITY`).
- [x] Tests: core listing across Accounts, including that deleted Accounts and hidden Manual Transactions are left out. TS tests for any new pure helpers (the filter built from a Home row).
- [x] Verify in headless Chrome: All Accounts on the Transactions page, clicking a parent row and a child row on Home lands on the right filtered list, edit a Transaction in All Accounts mode, PC layout, light and dark.

## Comments

**Implemented (2026-12-06).**

- **Core / command:** `transactions::list_all(store)` (the existing `list_live`: every live Transaction on a live Account, newest first) and `transactions_list_all`; `transactionsApi.listAll()`. `TransactionView` already carried `account_id` and `account_name`. Test: the rows equal each live Account's `list_for_account` together, deleted Accounts and deleted Transactions left out.
- **Hidden Manual Transactions — the ticket's premise doesn't hold.** `list_for_account` does *not* hide a Manual Transaction in a pending match: the per-Account list shows both rows until the match is decided (`rejecting_keeps_both_transactions...` and the review flow rely on that). I kept All Accounts identical to one Account rather than diverging. Consequence: while a match is pending, a Category drill-down from Home can show one more row than Home's total counts. If they should be hidden in lists too, that's a change to `list_for_account` and the review UX, worth its own ticket.
- **Page:** the Account select's first choice is "All Accounts" (value `all-accounts`). In that mode: an Account column (sortable, new `SortKey` `'account'`; falls back to newest first on one Account), the Account under the description on narrow screens, no balance and no balance footnote, "No Transactions yet." when empty. Add Transaction defaults the form's Account to the main Account (else the first); the form lets the user change it. Edit, Category change and delete are unchanged. There were no Import entry points on the page.
- **Remembered Account:** the chosen Account (or All Accounts) is now remembered with the filters and sort until the app restarts, falling back to the first Account if it was deleted. Previously the page always opened on the first Account.
- **Opening from Home:** `showInAllAccounts(filter)` (exported from `features/transactions`) sets the remembered Account and filter; `App` calls it and switches to Transactions from `HomePage`'s `onOpenTransactions`. `transactionsFilter(row, period)` in `features/home/lib/categoryTotals.ts` (tested) builds `{ text: '', category: { categoryId }, period }`; a "(directly)" row's `categoryId` is the parent. Category rows on Home are focusable and open on click or Enter (`aria-label` "Show the Transactions in <label>"); the expand button stops the click from reaching the row.
- **Sync refresh:** nothing new: `transactions` in `VIEWS_BY_ENTITY` remounts the page, which reloads whichever list is shown.
- **Harness:** `fixtures.mjs` gains `transactions_list_all` (adds a Bakery Transaction on the Credit card).
