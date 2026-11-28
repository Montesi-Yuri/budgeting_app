# 10: Migrate Imports (`features/imports`) to MUI

**What to build:** Replace every native element and `className` in Imports (`features/imports`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** resolved

- [x] `ImportPage` and `ImportProfileForm`, including the file picker button and the preview table as MUI `Table`
- [x] No `className` or native form/table elements left in these files
- [x] Verification per the spec

## Comments

**Implemented (2026-11-28).**

- **`ImportPage`:** the page `<h1>` is gone (the app bar shows "Import"); "Edit Import profile" moved to the right end of the toolbar row. Account is a `TextField select`; the file picker is an outlined `Button component="label"` ("Choose bank CSV file", upload icon) wrapping a hidden `<input type="file">` (the only native element left: the browser's file picker needs it), with the chosen file's name next to it. Errors use `ErrorAlert`; hints, "Loading"/empty states use `Typography color="text.secondary"`. The import result is an outlined `Card`; its balance mismatch is now an `Alert severity="warning"` (was red text: it's a check to act on, not a failed operation). The preview is an outlined `Card` with an MUI `Table` (Line, Date, Description with the line's error under it in `error` colour, Balance, Amount with `Money`); a `problem` shows as `Alert severity="error"` plus the first lines in a monospace `Typography component="pre"`. History is a `List` of `ListItem`s (file name; date and date range as secondary; "N new · M skipped" as secondary action). Import stays an inline `contained` button, the result stays inline (not a Snackbar: it can carry the mismatch warning, and it's not in the spec's list).
- **`ImportProfileForm`:** outlined `Card` with `CardContent component="form"`; all selects are `TextField select` + `MenuItem`; fields wrap in rows (`FieldRow`, flex `1 1 180px`). Amount mode is a `RadioGroup`, description columns a row `FormGroup` of `Checkbox`es with `FormHelperText` hints, the custom date format a `TextField` with the "%d day, %m month, %Y year" hint as `helperText`. `ColumnField` is a free `TextField` before a file is chosen, otherwise a select with `displayEmpty` + shrunk label so "Choose…"/"None" shows. "None" for the thousands separator uses the value `'none'` internally (MUI treats `''` as empty), still mapping to `null`.
- **Fixed on the way:** several strings had lost their spaces in the earlier formatting refactor ("Preview ofbank.csv", "Imported{name}", "new ·3 skipped", "balance€…", "calculates€…", "Joined as:Text"); they are template strings now.

**Verified:** typecheck, lint (imports clean), 154 tests pass. Ran the frontend in headless Chrome (PC, light and dark) with `reply` fixtures and the file input faked via `DataTransfer` in `eval`: setup step with guessed columns, saving the profile, live preview table with an error row, Import button and result card with the mismatch warning, history list, Edit/Cancel, "Other…" date format with custom input, split debit/credit mode, a preview `problem`, changing Account (reloads profile and history), and "Add an Account first". No console errors.

**Not verified:** the real file picker in the Tauri window (only the `change` event was faked), and the phone layout (Import isn't a phone view). The "Choose…" placeholder of an empty column select wasn't seen on screen (the guessed columns always filled them).

**Notes for later tickets:** no shared components were needed. The driver's `fill` can't set an MUI `TextField select` (it's not an input); open it with `eval` (`mousedown` on the `[role=combobox]`) and then `click` the option.
