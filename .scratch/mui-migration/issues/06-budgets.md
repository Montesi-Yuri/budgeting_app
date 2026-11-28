# 06: Migrate Budgets (`features/budgets`) to MUI

**What to build:** Replace every native element and `className` in Budgets (`features/budgets`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** resolved

- [x] `BudgetsPage`: the two `window.confirm` calls (end, delete) become `ConfirmDialog`; forms and lists in MUI
- [x] No `className` or native form/table elements left in these files
- [x] Verification per the spec

## Comments

**Implemented (2026-11-28).** Only `src/features/budgets/components/BudgetsPage.tsx` changed.

- **Page:** the intro text is a `Typography body2 text.secondary` with "Add Budget" (`contained`) on its right; the page `<h1>` went (the app bar shows "Budgets"). Errors are `ErrorAlert`; the empty states are `Typography color="text.secondary"`.
- **Budget cards:** `Card variant="outlined" component="section"`, border in `error.main` when over. The name is an `h2` `subtitle1`; the state badges are small `Chip`s (Broken and Over by: `color="error"`; Starts/Ended: `outlined`). The meter is `LinearProgress variant="determinate"`, colour from `budgetMeter`'s tone (ok `primary`, near `warning`, over `error`), with an `aria-label` ("Groceries: 30% of the Budget spent"). Amounts use `Money`; "€15.00 over" is in `error.main`. Edit / End / Delete are labelled text buttons in `CardActions` (Delete in `error`), as before: a card has room for labels, and "End" has no obvious icon.
- **Confirms:** End and Delete use `useConfirm()` (`destructive`, titles "End Budget"/"Delete Budget", confirm labels "End"/"Delete"), same messages as before.
- **Form:** inline, as before, in an outlined `Card component="form"`: Expense Category as `TextField select` built from `categoryChoices` (not `CategorySelect`; expense Categories only, plus the "Deleted Category (pick another)" item when editing a broken Budget, first real Category preselected as before), then Amount (`inputMode="decimal"`, autofocus), Per (`TextField select`) and "Starts applying on" (`type="date"`, shrunk label) in a row that stacks on narrow screens. Validation error as `ErrorAlert`.
- Fixed in passing: the old JSX had lost the spaces in "Over by€15.00", "Starts2027-01-01", "This Period:2026-11-01 to2026-11-30"; these are now template strings.

**Verified:** typecheck, lint, 154 tests. Ran the frontend in headless Chrome (PC layout, light and dark) with `budgets_progress` replies covering active (ok / near / over), broken and upcoming Budgets, plus the empty state. Checked: add (validation error, then `budget_create` with the right fields), edit + Save (`budget_update`), editing the broken Budget (deleted item offered, Per changed to Week, saved), End and Delete dialogs (Cancel sends nothing; confirming sends `budget_end` with today / `budget_delete`). No console errors.

**Not verified:** the Tauri window; phone layout (Budgets is not a phone view); an ended Budget (same Chip as upcoming).

**Notes for ticket 13:** the `.budget`, `.budget-head`, `.meter*`, `.badge.over`, `.badge.broken` and `.badge.muted-badge` rules in `styles.css` are no longer used by Budgets (check `.badge` for other users before removing).
