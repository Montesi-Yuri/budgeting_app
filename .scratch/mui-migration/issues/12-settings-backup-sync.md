# 12: Migrate Settings, Backup and Sync (`features/settings`, `features/backup`, `features/sync`) to MUI

**What to build:** Replace every native element and `className` in Settings, Backup and Sync (`features/settings`, `features/backup`, `features/sync`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `SettingsPage`, `SavingsTargetForm`, `BackupSettings`, `RestoreBackup`, `SyncSettings`, `PairWithPc`
- [ ] `CurrencyPicker` becomes an `Autocomplete` showing `CODE · name`, common currencies first, filtered by code or name (also used by `Welcome`)
- [ ] "Backup saved to …" and the restore summary go through `useNotify()`
- [ ] `PairingQr` keeps its QR rendering; only its container is MUI
- [ ] Includes the firewall explanation and its three choices in `SyncSettings` as an MUI `Dialog` or `Alert` with actions
- [ ] No `className` or native form/table elements left in these files
- [ ] Verification per the spec (Settings is a phone view: check both layouts)
