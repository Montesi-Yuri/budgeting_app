# 05: Migrate Home (`features/home`) to MUI

**What to build:** Replace every native element and `className` in Home (`features/home`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01, 03

**Status:** resolved

- [x] `HomePage`: cards as `Card`, the savings bar `<progress>` becomes `LinearProgress variant="determinate"` (same clamping)
- [x] `PhoneHome` and `QuickAdd`: the success messages ("Added …", sync summary, "Paired with …") go through `useNotify()`; errors stay inline as `ErrorAlert`
- [x] No `className` or native form/table elements left in these files
- [x] Verification per the spec (check `HomePage` on PC and `PhoneHome` in the phone layout)

## Comments

**Implemented (2026-11-28).**

- **Shared bits (feature-local):** `src/features/home/components/homeUi.tsx`: `HomeCard` (outlined `Card component="section"` with an optional `h2` title, or an `aria-label`), `Muted` (`body2 text.secondary`) and `Breakdown` (a two-column label/amount MUI `Table`, cells `px: 0` so they line up with the heading, a `total` row bold). Amounts everywhere use `Money`.
- **`HomePage`:** the Period label stays as the page `h1` (`h5`; the app bar only says "Home"), with outlined Previous / This Period / Next buttons beside it (same `aria-label`s, Next disabled on the current Period). Spendable and Weekly Spendable side by side in one card (wrapping). "How it is calculated", "Savings" and "Planned this Period" (with its "Set-asides" sub-table) as `HomeCard` + `Breakdown`. "covered by its Set-aside" is an outlined `Chip`. The savings bar is `LinearProgress variant="determinate"` with the same clamping (`max(0, min(transferred, target)) / target`), shown only with a target, `aria-label` "Savings target reached". Errors via `ErrorAlert`. Fixed the missing spaces the old JSX had lost ("…savings Accounts so far", "of the 10 days", "Spendable · November 2026").
- **`PhoneHome`:** Spendable card, `QuickAdd`, Sync card. "Sync now with …" is a full-width large contained `Button`; Last Sync as `Muted`. The sync summary and "Paired with …" (produced in PhoneHome's own `joined` callback, so `PairWithPc` is untouched) go through `useNotify()`; errors stay inline (`ErrorAlert`), the rescan `PairWithPc` still appears under an unreachable error. The automatic Sync stays silent, as before.
- **`QuickAdd`:** outlined `Card` + `CardContent component="form"`, fields in a `Stack spacing={2}` (this removes the big gaps from the old `.field` flex-basis). Direction is a full-width exclusive `ToggleButtonGroup` (`aria-label` "Direction"; deselecting is ignored). Amount `TextField` (`inputMode="decimal"`, larger font), Description, `CategorySelect` without the old label wrapper (it shows its own "Category" label), Account (`TextField select`) and Date (`type="date"`, shrunk label) side by side. "Added …" goes through `useNotify()`; errors (amount parse, backend) inline as `ErrorAlert`. The full-width large "Add" button keeps its disabled rule.

**Verified:** typecheck (0 errors), lint for `features/home`, 154 tests pass. In headless Chrome (fake IPC, a plan with an occurrence, a set-aside occurrence and a Set-aside via `reply`): `HomePage` PC light/dark, Previous Period / This Period (October loads `spendable_get`/`planned_period_get`/`savings_progress_get` for 2026-10). `PhoneHome` phone light/dark: Quick add with Money in sends `transaction_create` with `+1250` and shows the snackbar "Added €12.50 · Bakery.", an invalid amount and a backend error ("disk on fire") show inline; pairing by pasted code shows "Paired with Desk PC. Sent 2 changes, received 5 changes."; "Sync now" success shows "Sent none, received 3 changes."; an unreachable Sync shows the inline error and the rescan button; `emit data://changed` reloads Spendable and remounts Quick add (accounts/categories reloaded). No console errors.

**Not verified:** the Tauri window and the Android build (real QR scan, the soft keyboard over the form).

**Notes for ticket 13:** on the phone the `Snackbar` (shared `NotifyProvider`) sits at the bottom edge and covers the `BottomNavigation` while shown; it could get a bottom offset (e.g. `sx={{ bottom: { xs: 72 } }}` when mobile) in `shared/ui/Notify.tsx`. Home no longer uses the `.phone-home`, `.phone-spendable`, `.phone-weekly`, `.spendable`, `.weekly`, `.headline`, `.small-headline`, `.breakdown`, `.total`, `.quick-add`, `.segmented`, `.big-input`, `.badge.muted-badge` rules in `styles.css` (check other users before deleting).
