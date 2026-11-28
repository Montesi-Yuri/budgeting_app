# 04: Migrate Transactions (`features/transactions`) to MUI

**What to build:** Replace every native element and `className` in Transactions (`features/transactions`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01, 03

**Status:** resolved

- [x] `TransactionsPage`: MUI `Table` with `TableSortLabel` driven by the existing `transactionTable.ts` sort and filters (no logic changes); filters as `TextField`/`Autocomplete`
- [x] `TransactionDialog`: MUI `Dialog` (`fullScreen` on the phone), Escape/Cancel still call `onCancel`
- [x] `TransactionForm` (dates as `TextField type="date"`), `TransactionSummary`, `UncategorisedPage`
- [x] No `className` or native form/table elements left in these files
- [x] Verification per the spec (Transactions is a phone view: check both layouts)

## Comments

**Implemented (2026-11-28).**

- **`TransactionsPage`:** no `<h1>` (the app bar shows "Transactions"). Toolbar: Account as `TextField select`, "Balance" with `Money`, and the contained "Add Transaction" button (with icon) pushed right; it wraps on the phone. Filters in a wrapping `Stack`: Search (`TextField type="search"`), Category (`TextField select` with `ListSubheader` groups, like the Rules form; "All Categories" is the empty value with `displayEmpty`), and the Period stepper as `IconButton`s (chevrons, tooltip + `aria-label` "Previous Period"/"Next Period") around the Period label, plus an "All" text button. The table is `TableContainer` (outlined `Paper`) + `Table`; headers use `TableSortLabel` (`sortDirection` on the cell gives `aria-sort`), same sort rules as before (`transactionTable.ts` untouched). Rows are `hover`, focusable, open the dialog on click/Enter, with an inset primary bar on `:focus-visible`. Category cell: `CategorySelect` in a 240px box that stops click/key propagation (so picking doesn't open the dialog), then the Refund `Chip`. Errors via `ErrorAlert`; empty states, the "n of m Transactions · total" line and the footnote as `Typography textSecondary`; "No Transactions match" keeps its "Clear filters" button. Deleting now asks via `useConfirm()` (destructive, "Delete") on top of the edit dialog.
- **Narrow screens:** `useMediaQuery(theme.breakpoints.down('sm'))` (< 600px, same threshold as the old CSS) drops the Category and Note columns and shows the Category (+ Refund chip) under the description, with tighter cell padding. Unlike the old `.phone` rule it does not also apply to the phone build in landscape (the page doesn't know `mobile`); see notes.
- **`TransactionDialog`:** MUI `Dialog` (`maxWidth="sm"`, `fullWidth`; `fullScreen` below `sm`), `aria-labelledby` the title. Escape calls `onCancel`; a backdrop click is ignored, like the old native `<dialog>` (nothing typed is lost).
- **`TransactionForm`:** a `Box component="form"` holding `DialogTitle`/`DialogContent`/`DialogActions` (column flex, so on the full-screen phone dialog the actions sit at the bottom). Account `TextField select`; Date (`type="date"`, shrunk label) and Amount (`Amount (EUR)`, `inputMode="decimal"`, autofocus when adding) side by side; the hint under them; Description; `CategorySelect` without a wrapper (its own "Category" label); Note. Actions: Delete (error colour, left, only when editing), Cancel, Save/Add Transaction (contained). Same submit logic.
- **`TransactionSummary`:** pure MUI content for a `ListItem`: date (`body2 textSecondary`, nowrap), `ListItemText` (description; secondary "Category · Account · note" with a Refund `Chip`), amount. Checked on the Rules re-categorise prompt (PC light): unchanged layout.
- **`UncategorisedPage`:** intro `Typography`, outlined `Paper` + `List` of `ListItem`s (dividers, wrapping) with `TransactionSummary` and a `CategorySelect` (max 260px on `sm`+, its own line when narrow).
- Fixed in passing: the filtered count read "3 of6" (lost space after the formatting refactor).

**Verified:** typecheck, lint, 154 tests. Headless Chrome (fake IPC, extra Transactions with notes and a refund via `reply`): PC light/dark and phone light/dark. Sort by Amount (asc/desc, `aria-sort`), back to Date; search, Category filter (Groceries → "2 of 6 · total"), Period step/All, no-match + Clear filters; open a row → edit Description → Save sends `transaction_update`; Escape and Cancel close without calls; Delete → confirm dialog, Escape keeps the edit dialog and sends nothing, Delete sends `transaction_delete` and closes both; inline Category (type "Gro", Enter) sends `transaction_set_category` without opening the dialog; full-screen dialog on the phone; Uncategorised PC light/dark; Rules re-categorise list. **Click-to-select in `CategorySelect` works:** focus + click selects the whole label (selection 0–13 of "Uncategorised"), so typing replaces it.

**Not verified:** the Tauri window and Android build; real touch input.

**Notes:**
- **MUI 9: `Typography color="text.secondary"` does nothing.** Typography no longer has system props; only the palette keys (`primary`, `error`, …) and `textPrimary`/`textSecondary`/`textDisabled` are styled (`color="text.secondary"` is accepted by the types via `string & {}` but renders in the primary text colour). These files use `color="textSecondary"`. ~26 other files (`App.tsx`, `Welcome.tsx`, Accounts, Backup, Rules, …) still use `"text.secondary"` and render dark/white: worth one sweep (ticket 13), or use `sx={{ color: 'text.secondary' }}`.
- A shared `useMobile()` (context from `App`'s `appInfo()`) would let the table and dialog also go compact/full-screen on the phone in landscape, like the old `.phone` rule.
- Old CSS left for ticket 13: `table.transactions`, `.sub`, `.col-category`/`.col-note`, `button.sort`, `.period-step`, `dialog.modal`, `.form .actions .delete`, `.badge.refund`, `.row-item` (if no one else uses it).
