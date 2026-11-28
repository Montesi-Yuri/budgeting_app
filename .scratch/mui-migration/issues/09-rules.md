# 09: Migrate Rules (`features/rules`) to MUI

**What to build:** Replace every native element and `className` in Rules (`features/rules`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** resolved

- [x] `RulesPage`: rule list (or table) and rule form in MUI
- [x] No `className` or native form/table elements left in these files
- [x] Verification per the spec

## Comments

**Implemented (2026-11-28).** Only `src/features/rules/components/RulesPage.tsx` changed.

- **Page:** the `<h1>` is gone (the app bar shows "Rules"); the intro text (`body2`, `text.secondary`) sits next to a contained "Add Rule" button. Errors use `ErrorAlert`; the empty state is `Typography color="text.secondary"` (both texts unchanged).
- **Rule list:** an outlined `Paper` holding a `List component="ol"`; each Rule is a `ListItem` with `ListItemText` (`ruleSummary`) and four icon buttons (Move up, Move down, Edit, Delete) with the same `aria-label`s plus a tooltip (`RowAction`, local to the file; no tooltip on a disabled button). A broken Rule shows an error `Chip` "Broken: Category deleted" and the same hint as secondary text.
- **Rule form:** inline as before, an outlined `Card component="form"`. "Description contains" is a `TextField` (the "upper or lower case doesn't matter" part moved to `helperText`); Account, Direction, Then and Category are `TextField select` with `MenuItem`s, wrapping in a row (`flex: 1 1 180px`). The Category select is still built from `categoryChoices` (not `CategorySelect`): one `ListSubheader` per kind, the disabled placeholder ("Choose a Category" / "Deleted Category (pick another)") shown via `displayEmpty`.
- **Re-categorise prompt:** stays inline, as an outlined `Card` with the matching Transactions in a `List` (`ListItem` rows around `TransactionSummary`) and "Re-categorise" / "Leave them as they are" buttons.
- **Flow changes per the spec:** `window.confirm` on delete → `useConfirm()` (title "Delete Rule?", destructive "Delete" button, same message). The "N Transactions re-categorised." line → `useNotify()` Snackbar (it was a transient success message shown inline).

**Verified:** typecheck, lint, 154 tests pass. Ran the frontend in headless Chrome (PC layout, light and dark) with Rule fixtures via `reply`: list with a broken Rule, add (categorise, with the Category picked from the grouped menu) → re-categorise prompt with 2 Transactions → `rule_recategorise` with both ids → Snackbar; add a Transfer Rule (Category select hidden, Transfer hint shown, `category_id: null` sent); edit a broken Rule (placeholder "Deleted Category (pick another)"); move down (`rule_move` index 1); delete through the confirm dialog (`rule_delete`); empty state with no Categories; `rules_list` error shown in an `Alert`. No console errors.

**Not verified:** the Tauri window itself; the phone layout (Rules is not one of the `PHONE_VIEWS`, though the form row wraps).

**Notes for later tickets:** `TransactionSummary` (owned by ticket 04) still renders `className` spans (`date`, `grow`, `name`, `badge refund`); inside the MUI `ListItem` they currently rely on `styles.css` for the date/grow layout, so ticket 04 or 13 should migrate it before the CSS goes. The `RowAction` icon-button-with-tooltip pattern is likely repeated in other features (accounts, categories, planned) and could become a shared component in `src/shared/ui`.
