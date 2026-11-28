# 07: Migrate Planned items (`features/planned`) to MUI

**What to build:** Replace every native element and `className` in Planned items (`features/planned`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** resolved

- [x] `PlannedItemsPage`: list, form and date inputs in MUI
- [x] No `className` or native form/table elements left in these files
- [x] Verification per the spec

## Comments

**Implemented (2026-11-28).** All in `src/features/planned/components/PlannedItemsPage.tsx`; `scheduleLabel` is still exported from the feature for Home.

- **Page:** the `<h1>` is gone (the app bar shows "Planned"); the intro is `Typography body2 text.secondary` with the "Add Planned item" button (`contained`) beside it on the PC and below it on narrow screens. Errors use `ErrorAlert`; the empty and "add an Account and a Category first" states are `Typography color="text.secondary"`.
- **List:** outlined `Paper` + `List` with one `ListItem` per item: description, `Chip`s for "Set-aside" and "Ended <date>", schedule · Category · Account · dates as the secondary line, the amount with `Money`, and icon buttons with tooltips for the row actions (Edit, End (`EventBusy`), Delete in the error colour), `aria-label` "Edit <description>" etc. This also fixes the missing spaces the formatter had introduced ("from2026-01-01", "Ended2026-03-31").
- **Confirmations:** `window.confirm` for End and Delete → `useConfirm()` with `confirmLabel` "End"/"Delete" and `destructive`.
- **Form:** inline as before, in an outlined `Card` (`component="form"`). `TextField`s on a 2-column grid (1 column below `sm`); Category, Account, Repeats and Month are `TextField select`. The Category select is still built from `categoryChoices` (not `CategorySelect`), groups as `ListSubheader`s; the "Deleted Category/Account (pick another)" options stay. Number fields keep `min`/`max` via `slotProps.htmlInput`, amount keeps `inputMode="decimal"`, dates are `TextField type="date"` with a shrunk label. The Set-aside tick is `FormControlLabel` + `Checkbox`. Same state and submit logic, same payloads.

**Verified:** typecheck and lint clean for these files (errors elsewhere were other tickets' work in progress), 154 tests pass. Ran the frontend in headless Chrome (port 1437) on the PC layout, light and dark, with Planned items supplied through `reply`: list with active, set-aside, ended and deleted-Category/Account items; Edit (form prefilled, yearly schedule with month), Cancel; End → confirm dialog → `planned_item_end {id, lastDay: today}`; Delete → Cancel sends nothing; Add with monthly, every-N-months and yearly schedules, Category and Month picked from the menus, sends the expected `planned_item_create` (Income Category → positive amount, `set_aside: null` when untouched); Save of an edit sends `planned_item_update`; an invalid amount shows the inline Alert. No console errors.

**Not verified:** the phone layout (Planned isn't in `PHONE_VIEWS`, so the page isn't reachable there; the form falls back to one column below `sm`), the Tauri window.

**Notes:** the driver's `click`/`fill` can't open an MUI `TextField select` (a `div[role=combobox]`, opened on `mousedown`); `eval` with a `mousedown` on the combobox, then `click <option>`, works, and the menu needs a `wait` of ~500 ms before a screenshot. Worth adding to the run-budgeting-app skill. As before, editing an item whose Category was deleted preselects the first Category rather than the "Deleted Category" option (unchanged behaviour).
