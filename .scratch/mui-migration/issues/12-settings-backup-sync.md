# 12: Migrate Settings, Backup and Sync (`features/settings`, `features/backup`, `features/sync`) to MUI

**What to build:** Replace every native element and `className` in Settings, Backup and Sync (`features/settings`, `features/backup`, `features/sync`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** resolved

- [x] `SettingsPage`, `SavingsTargetForm`, `BackupSettings`, `RestoreBackup`, `SyncSettings`, `PairWithPc`
- [x] `CurrencyPicker` becomes an `Autocomplete` showing `CODE · name`, common currencies first, filtered by code or name (also used by `Welcome`)
- [x] "Backup saved to …" and the restore summary go through `useNotify()`
- [x] `PairingQr` keeps its QR rendering; only its container is MUI
- [x] Includes the firewall explanation and its three choices in `SyncSettings` as an MUI `Dialog` or `Alert` with actions
- [x] No `className` or native form/table elements left in these files
- [x] Verification per the spec (Settings is a phone view: check both layouts)

## Comments

**Implemented (2026-11-28).**

- **Layout:** each Settings section (Currency, Savings target, Backup, Sync, This Device) is an outlined `Card` with an `h6` heading, stacked with `Stack spacing={2}`. The page `<h1>` is gone (the app bar shows "Settings"). Sub-sections ("Export", "Weekly Backup", "Pair new device", …) are `subtitle1` `h3`s; explanations are `body2` `text.secondary`.
- **CurrencyPicker:** `Autocomplete` over currency codes, labelled `CODE · name` (one `Intl.DisplayNames` per mount), EUR/USD/GBP/CHF first, `disableClearable`, `autoHighlight`; MUI's default filter matches anywhere in the label, so typing a code or a name works ("swiss" → CHF). Column layout on the phone (full-width button), row on the PC. Same props, so `Welcome` needed no change.
- **Backup:** passphrase `TextField type="password"`, "Choose … file/folder" as outlined buttons with the chosen path beside them, "Turn off" in `error` colour. "Backup saved to …" and the restore summary go through `useNotify()` (the Welcome screen's restore too: `NotifyProvider` sits above `Welcome` in `App`). Errors are `ErrorAlert`s.
- **Sync:** "Allow Sync" is a `Switch`; Port a small `TextField`. The firewall explanation is an inline `Alert severity="info"` with an `AlertTitle` and its three buttons (add rule + turn on / turn on without it / cancel); the "rule missing" note is an `Alert severity="warning"` with its button. Sync messages (paired, sync summary, "Paired with X. …") go through `useNotify()`; progress stays inline; errors are `ErrorAlert`s. Paired Devices are a `List` with row actions as `IconButton`s with tooltips (`Sync`, `LinkOff`; `aria-label` "Sync now with X" / "Unpair X"; a spinner while syncing). Unpair asks through `useConfirm()` (destructive, "Unpair"). The pairing code fields are monospace multiline `TextField`s.
- **PairingQr:** still the shell's SVG as an image, now a `Box component="img"` with the old sizing/white background in `sx`.
- **PairWithPc:** same props and exports. Scan = large full-width contained button; "Paste the pairing code instead" = text `Button` (an MUI `Link component="button"` picked up the old global `button` CSS); paste field = `TextField` labelled "Pairing code"; errors in `ErrorAlert`. It does **not** notify on its own: `onJoined` gets the `JoinResult` and the caller shows the outcome.
- **Fix (pre-existing):** on the phone, `SettingsPage` mounted `SyncSettings` with `mobile=false` until `appInfo()` answered, so `PairWithPc` started with the paste form open under the scan button. `SyncSettings` now mounts once `appInfo()` has settled (failure still means PC).

**Verified:** typecheck, lint and 154 tests pass. Drove the frontend in headless Chrome (driver, port 1442) with `reply` fixtures for `sync_status`, `backup_schedule_get`, `peers_list`, `pairing_start`, `sync_now`, `peer_remove`, `currency_set`: Settings on PC light/dark and phone light/dark; weekly Backup on; firewall explanation (switch on with `firewall_asked: false`) and its Cancel; "rule missing" warning; pairing QR + code; Sync now → Snackbar "Pixel 8: Sent 3 changes, received 2 changes."; Unpair → confirm dialog → `peer_remove`; currency filter by name and saving GBP; phone paste with an invalid code → inline error; Welcome (`reply currency_get null`) on PC light and phone light/dark. No console errors.

**Not verified:** native file/folder dialogs, export/restore success paths (dialogs aren't faked, so the notify calls for them were not exercised in the browser), the QR scanner, real `sync://` events, the Tauri window and Android.

**Notes for later tickets:**
- **05 (PhoneHome):** `PairWithPc`'s API is unchanged and it doesn't show success itself. PhoneHome's own "Paired with … / sync summary" message should go through `useNotify()` like `SyncSettings.joined` does. If PhoneHome mounts `PairWithPc` before `mobile` is known, it has the same "paste form already open" issue (`pasting` is initialised from `mobile` on mount).
- **13:** the `.pairing-qr`, `.pair-with-pc`, `button.link`, `button.big`, `textarea.code`, `input.port`, `.peers` and `.notice` rules in `styles.css` are no longer used by these features (check other users before deleting). The Tooltip wrappers on disabled icon buttons are plain `<span>`s, as MUI recommends.
- **Shared follow-up (optional):** Settings, Backup and Sync each repeat "outlined `Card` + `h6` heading" and a `subtitle1` sub-heading; a small `Section`/`SectionHeading` in `shared/ui` could replace them if other views use the same pattern.
