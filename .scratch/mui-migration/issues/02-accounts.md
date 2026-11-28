# 02: Migrate Accounts (`features/accounts`) to MUI

**What to build:** Replace every native element and `className` in Accounts (`features/accounts`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** resolved

- [x] `AccountsPage` and `AccountForm`: lists become `List`/`Card`, inputs `TextField`/`TextField select`, buttons `Button`/`IconButton` with icons for row actions
- [x] The delete `window.confirm` becomes `ConfirmDialog`; errors become `ErrorAlert`
- [x] No `className` or native form/table elements left in these files
- [x] Verification per the spec (Accounts is a phone view: check both layouts)

## Comments

**Implemented (2026-11-28).**

- **`AccountsPage`:** the page `<h1>` is gone (the app bar shows "Accounts"); "Add Account" is a contained `Button` with an add icon, right-aligned above the list. Net position is a `Typography` line with `Money`. The Accounts are one outlined `Card` holding a `List`: each `ListItem` has the name (+ an outlined primary `Chip` "Main"), the kind / opening balance / date as secondary text (the date never wraps mid-way), the balance as `Money` (red when negative), and Edit / Delete `IconButton`s with tooltips and `aria-label`s "Edit <name>" / "Delete <name>". Empty state is `Typography color="text.secondary"`; errors use `ErrorAlert`.
- **Delete** asks through `useConfirm()` (`destructive`, confirm label "Delete") instead of `window.confirm`; same message as before.
- **`AccountForm`:** stays inline, as an outlined `Card` with `CardContent component="form"`. `TextField`s for Name, Kind (`select` + `MenuItem`), Opening balance (`inputMode="decimal"`) and the native date (`type="date"`, label shrunk). Balance and date sit side by side from `sm` up and stack on the phone. The credit-card hint is `Typography body2 text.secondary`; Main is a `FormControlLabel` + `Checkbox`; errors are an `ErrorAlert`; Save/Add Account (contained) and Cancel.
- No `className` and no native form/list elements left in `features/accounts`.

**Verified:** typecheck, lint (`features/accounts` clean), 154 tests pass. In headless Chrome (fake IPC): PC light/dark and phone light/dark list and form; the confirm dialog, then `account_delete {"id":"acc-main"}`; Edit → Save sends `account_update` with the same fields; an invalid opening balance shows "Opening balance: Enter an amount such as 1250.50" in the form; a failing `accounts_list` shows the error alert; an empty list shows the empty-state text. No console errors.

**Not verified:** the Tauri window and the Android build. Changing Kind in the MUI select wasn't driven (the driver's `fill` can't set an MUI select; `click Kind` then `click Credit card` should work); the credit-card hint was seen when editing the credit card.

**Notes for ticket 13:** the `.accounts`, `.account`, `.account .actions`, `.balance` and `.net`/`.net .amount` rules in `styles.css` are no longer used by Accounts (`.net` is still used by `.toolbar .net` elsewhere; `.badge` by other views).
