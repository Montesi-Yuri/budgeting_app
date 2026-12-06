# 04: All Accounts on Transactions, and opening them from Home

**What to build:** The Transactions page gains an **All Accounts** choice that lists the Transactions of every Account together. Clicking a Category row in Home's Category totals opens the Transactions page on All Accounts, filtered to that Category (with its children) and the Home Period. See [the spec](../spec.md).

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Core and command: list the Transactions of every live Account (for example `transactions_list_all`, or make the Account optional on `transactions_list`), with the same rules as `list_for_account`, so hidden Manual Transactions stay hidden. `TransactionView` must carry the Account (id and name) if it doesn't already.
- [ ] Transactions page: the Account selector gets an "All Accounts" option. In that mode the table has an Account column. Sorting, the text / Category / Period filters, editing, changing the Category and deleting work as they do for one Account. `transactionTable.ts` stays pure and tested.
- [ ] Decide and implement what needs one Account. Adding a Manual Transaction should default the Account field, or ask for it, when All Accounts is selected. If the page shows anything per-Account (a balance or Import entry points), hide it in All Accounts mode. Note the choices in the Comments when done.
- [ ] Opening from Home: a Category row in Home's table (parent or child, including "(directly)") opens Transactions with All Accounts, the Category filter (`{ categoryId }`, which covers children; for "(directly)", the parent) and the Period filter. This needs a way to pass an initial filter when navigating, for example by setting the page's remembered filter before switching view, or a navigation argument. Expanding or collapsing a parent row must stay a separate control from opening it.
- [ ] Sync refresh: the All Accounts list refreshes when the list for one Account would (see `VIEWS_BY_ENTITY`).
- [ ] Tests: core listing across Accounts, including that deleted Accounts and hidden Manual Transactions are left out. TS tests for any new pure helpers (the filter built from a Home row).
- [ ] Verify in headless Chrome: All Accounts on the Transactions page, clicking a parent row and a child row on Home lands on the right filtered list, edit a Transaction in All Accounts mode, PC layout, light and dark.
