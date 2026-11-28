# 13: Remove styles.css and every className

**What to build:** Finish the migration: no global CSS beyond `CssBaseline`, per [the spec](../spec.md).

**Blocked by:** 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12

**Status:** resolved

- [x] Delete `src/app/styles.css` and its import in `main.tsx`
- [x] `grep -rn "className" src` finds nothing (apart from what MUI or `PairingQr` truly need, explained in a comment)
- [x] No native `<button>`, `<input>`, `<select>`, `<table>`, `<dialog>`, `<progress>` or `window.confirm` left in `src`
- [x] README mentions MUI in the frontend stack, if it describes the stack
- [x] Verification per the spec, every view, both layouts, light and dark

## Comments

**Implemented (2026-11-28).**

- **styles.css gone:** deleted, with its import in `main.tsx`. The last three `className`s (the `phone` class on the phone shell and on `Welcome`, `amount` on `Money`) were only there for it and are removed.
- **Native elements:** the only one left is the hidden `<input type="file">` inside the "Choose bank CSV file" `Button` in `ImportPage` (the browser's file picker needs it; commented). `grep -rn className src` finds nothing.
- **`text.secondary` sweep:** on MUI 9.6, `Typography color="text.secondary"` type-checks but renders in the primary text colour (only palette keys and `textPrimary`/`textSecondary`/`textDisabled` are styled; confirmed with computed styles: rgba(0,0,0,0.87) instead of 0.6). All 58 uses, all on `Typography`, are now `color="textSecondary"`. `sx={{ color: 'text.secondary' }}` still works.
- **Phone Snackbar:** sat over the `BottomNavigation`. The phone theme (`theme.ts`) now lifts `MuiSnackbar` above it (56px + safe-area inset).
- **README:** the `src/app/` row describes the MUI shell (`AppShell.tsx`, `theme.ts`, no global CSS, ADR 0004); `shared/ui` lists its components.
- **run-budgeting-app skill:** a gotcha for MUI selects (`fill` can't set them).

**Verified:** typecheck, lint, 154 tests and `npm run build` pass. Headless Chrome on the dev server: all 12 views on the PC in light and dark, Home (Quick Add with its Snackbar above the navigation), Transactions, Accounts and Settings on the phone, the Welcome screen on the PC (light) and phone (dark); no console errors.

**Not verified:** the Tauri window and the Android build. Forecast and parts of To review/Settings show "(harness) no reply for …" because `fixtures.mjs` has no default replies for `forecast_get`, `transfers_list`, `fulfilments_list` and `backup_schedule_get` (the slice tickets checked those with `reply`).

**Possible follow-ups:** several features wrote similar local helpers that could move to `src/shared/ui`: an icon button with tooltip for row actions (Rules `RowAction`), an outlined card with a heading (Review `ReviewSection`, Home `HomeCard`, the Settings sections). A `useMobile()` context would let Transactions' narrow table and full-screen dialog follow the phone flag instead of the viewport width.
