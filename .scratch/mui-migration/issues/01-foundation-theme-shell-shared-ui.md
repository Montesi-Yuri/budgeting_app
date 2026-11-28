# 01: Foundation: theme, app shell and shared UI

**What to build:** The base every other ticket builds on, following [the spec](../spec.md). The old CSS stays in place so unmigrated views keep working.

**Blocked by:** none

**Status:** resolved

- [x] Add `@mui/icons-material`
- [x] A theme module in `src/app` (or `src/shared/ui`) that builds the theme from the `mobile` flag: stock palette, `cssVariables` + light/dark `colorSchemes` following the system, compact PC defaults (`size: 'small'` for `TextField`, `Button`, `Table`; dense `List`), stock sizes on the phone
- [x] `ThemeProvider` + `CssBaseline` in `main.tsx`/`App.tsx`; the theme switches once `appInfo()` reports `mobile`
- [x] PC shell: permanent left `Drawer` listing all `VIEWS` with an icon each, the selected view highlighted, an MUI `Badge` on "To review" (`badgeText(pending)`, same `aria-label`); `AppBar` showing the current view's label
- [x] Phone shell: `BottomNavigation` with the 5 `PHONE_VIEWS` (icon + label), slim `AppBar` with the view's label
- [x] The loading and error screens in `App.tsx` and `Welcome.tsx` use MUI (`Alert`, `Typography`, `Container`)
- [x] `src/shared/ui`: `Money` (MUI `Typography`/`Box`, tabular numbers, `error.main` when negative), `ErrorAlert`, `ConfirmDialog` (promise or callback API replacing `window.confirm`), `NotifyProvider` + `useNotify()` (one `Snackbar`, one message at a time)
- [x] Remove the CSS rules for the topbar, tabs and nav from `styles.css`
- [x] Verification per the spec, both layouts

## Comments

**Implemented (2026-11-28).**

- **Theme:** `src/app/theme.ts`, `createAppTheme(mobile)`: stock palette, `cssVariables` + light/dark `colorSchemes` (follows the system), system font stack, compact defaults on the PC only (`TextField`, `FormControl`, `Autocomplete`, `Button`, `IconButton`, `ToggleButtonGroup`, `Chip`, `Table` small; `List`, `MenuItem` dense). `App` now waits for `appInfo()` (as well as the Currency) before rendering, so the theme is right from the first frame; a failing `appInfo()` means PC.
- **Shell:** `src/app/AppShell.tsx`. PC: permanent 220px `Drawer` (`List component="nav"`, `aria-current="page"` on the selected view), "Budget" at the top, fixed `AppBar` with the view's label, content in `Container maxWidth="md"`. Phone: sticky `AppBar`, `BottomNavigation` (5 `PHONE_VIEWS`, `minWidth: 0` so five fit at 360px) fixed at the bottom with the safe-area inset. The "To review" icon carries a `Badge` (`badgeText(pending)`, `aria-label` "N to review"). Icons in `src/app/viewIcons.tsx`.
- **Shared UI** (`src/shared/ui`): `Money` (`Box` span, tabular numbers, `error.main` when negative; still carries class `amount` for the old `.net .amount` rule until ticket 13), `ErrorAlert({ message })` (renders nothing without one), `ConfirmProvider` + `useConfirm()` (`await confirm({ message, title?, confirmLabel?, destructive? })` resolves `true`/`false`), `NotifyProvider` + `useNotify()` (queued, one `Snackbar` at a time, 5 s). Both providers are mounted in `App`.
- **styles.css (transitional):** the old variables now point at MUI's CSS variables (`--mui-palette-*`), so unmigrated views follow the theme's colours and dark mode. Topbar/brand/nav/tab/`.page` rules removed; generic `input`/`button` rules skip `.MuiInputBase-input`/`.MuiButtonBase-root` so they never override MUI. The touch-size and phone-table rules now hang off a `phone` class on the phone shell and on `Welcome` (to go with ticket 13).
- **Vite fix (`vite.config.ts`):** with the shell opened as `c:\...` (lowercase, as VS Code does), Vite saw the app's files under `c:` and packages' imports under `C:`, and bundled React twice: MUI failed with "Invalid hook call", in both the dev server and the production build. The config now sets `root` (and the `@` alias) from `realpathSync.native`, which keeps one React. Before MUI no package imported React, so this never showed.

**Verified:** typecheck, lint, 154 tests and build pass. Ran the real frontend (Vite dev server) in headless Chrome with the Tauri IPC faked: PC and phone layouts in light and dark; drawer, badge (7), app bar title, bottom navigation with all five views, unmigrated Home pages in theme colours. The big gaps between Quick Add fields on the phone were there before (old `.field` flex-basis in a column) and go with ticket 05.

**Not verified:** the Tauri window itself and the Android build; `ConfirmDialog` and `useNotify` have no callers yet (the slice tickets add them).

**Notes for the slices:** the app bar now shows the view's title, so a page `<h1>` that repeats it can go. The JS bundle is ~540 kB (Vite warns above 500 kB); fine for a local app, code splitting per view is possible later.

**Later (ticket 13):** `Typography color="text.secondary"` doesn't style the text on MUI 9.6 (use `color="textSecondary"`); every use was swept. The `phone`/`amount` transitional classes are gone with `styles.css`.
