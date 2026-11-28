# 03: Migrate Categories (`features/categories`) to MUI

**What to build:** Replace every native element and `className` in Categories (`features/categories`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** resolved

- [x] `CategoriesPage` (including child rows indented with `sx`), `ConfirmDialog` instead of `window.confirm`
- [x] `CategorySelect` becomes an `Autocomplete` grouped by kind (`groupBy`, labels from `categoryChoices`), with an explicit "Uncategorised" option mapping to `null`, an unknown `value` shown as Uncategorised, and `disabled`/`aria-label` kept. Its props stay the same, so callers don't change.
- [x] No `className` or native form/table elements left in these files
- [x] Verification per the spec (Categories is a phone view: check both layouts, and check `CategorySelect` where Transactions, Uncategorised, Rules, Planned and Budgets use it)

## Comments

**Implemented (2026-11-28).**

- **`CategoriesPage`:** no `<h1>` (the app bar shows "Categories"); the intro as `Typography body2 text.secondary` with the contained "Add Category" button beside it. Errors via `ErrorAlert`, the empty state as `Typography text.secondary`. The list is an outlined `Paper` + `List` of `ListItem`s (dividers), children indented with `sx` (`pl: 6` vs `2`). The kind is a `Chip` on parents (Income filled, Expense outlined, like the old badges). Row actions are icon buttons with tooltip and `aria-label` (small `RowAction` helper in the page): Move up/Move down (disabled at the ends, as before), Add child (parents only), Rename, Delete. The row wraps (name `flex: 1 1 160px`, actions `ml: auto`), so on the phone the actions sit on their own line under the name instead of squeezing it.
- **Forms (inline, as before):** the new-Category form is an outlined `Paper component="form"` with a `TextField` Name (autofocus) and a `TextField select` Kind (`MenuItem`s), or the "same kind as its parent" hint for a child. Rename is inline in the row: a `TextField` (`aria-label` "Category name") + Save/Cancel; Enter submits.
- **Delete** asks via `useConfirm()` (`confirmLabel: 'Delete'`, `destructive`), same messages as before (with/without children).
- **`CategorySelect`** is an `Autocomplete`, props unchanged. Options: "Uncategorised" first (`null`, no group header), then the `categoryChoices` groups (Expense, Income) via `groupBy`, children labelled "Parent › Child". `disableClearable` (Uncategorised is the explicit empty choice) and `autoHighlight`; type to filter, Enter picks. A `value` not in `categories` shows Uncategorised. `onChange` fires only when an option is picked. `disabled` is passed through. Group headers use `var(--Paper-overlay)` so they match the popup in dark mode.

**Verified:** typecheck and lint clean for `features/categories` (errors at the time came only from other agents' in-progress files), 154 tests pass. In headless Chrome (fake IPC, extra Categories with children via `reply`): Categories in PC light/dark and phone light/dark, with children and a long name; add (top-level and child), move down, rename (Enter), delete with the confirm dialog (Escape/Cancel sends nothing; Delete sends `category_delete`). `CategorySelect` in the (unmigrated) Transactions table, PC light/dark: grouped list, type-to-filter, picking "Groceries › Supermarket" sends `transaction_set_category` with its id, picking "Uncategorised" sends `category: null`, a Category missing from the list shows Uncategorised. On Uncategorised (PC) picking a Category assigns it; on phone Home (QuickAdd) it renders.

**Not verified:** the Tauri window and Android build; Rules, Planned and Budgets don't use `CategorySelect` (they use `categoryChoices` in their own pickers), so there was nothing of mine to check there; their own tickets cover them.

**Notes for tickets 04/05 (callers of `CategorySelect`):**
- **Label:** with an `aria-label` it has **no visible label** (for table rows and lists: Transactions, Uncategorised); **without one it shows the `TextField` label "Category"** (for forms). So in `TransactionForm` and `QuickAdd`, drop the old `<label className="field"><span>Category</span>` wrapper: until then the label shows twice ("Category" above and in the outline).
- It is `fullWidth` with `minWidth: 180`; put it in a `Stack` or a sized cell. On the PC it is small (theme default).
- The popup renders in a portal, but React events still bubble through it: the `stopPropagation` wrapper in the Transactions table still keeps option clicks from opening the row's dialog.
- Focusing the field from script and typing appends to the shown label; with a real click, stock `selectOnFocus` should select the text first (not checked in the harness).

