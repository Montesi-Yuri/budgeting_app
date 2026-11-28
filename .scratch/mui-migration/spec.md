# Migrate the frontend to Material UI

Replace the hand-written HTML elements and `src/app/styles.css` with Material UI components everywhere it is reasonable. Decision record: [ADR 0004](../../docs/adr/0004-material-ui-stock-look.md).

## Goals

Touch-friendly controls on the phone and less custom CSS to maintain; a more polished look comes as a side effect.

## Decisions

- **Look:** stock Material palette (default `primary`); negative amounts use `error.main`. System font stack, no bundled Roboto.
- **Dark mode:** follows the system via `createTheme({ cssVariables: true, colorSchemes: { light: true, dark: true } })`. No toggle.
- **Density:** the theme is built from the `mobile` flag (`settingsApi.appInfo()`). PC: `size: 'small'` defaults for `TextField`, `Button`, `Table`, dense `List`. Phone: stock sizes.
- **Styling:** only the theme and `sx`; layout with `Stack`, `Box`, `Card`/`Paper`, `Typography`. No `className`, no global CSS beyond `CssBaseline`. Repeated patterns become small components in `src/shared/ui`.
- **Icons:** `@mui/icons-material`, path imports only (`import EditIcon from '@mui/icons-material/Edit'`). Icons for navigation and row actions (with `aria-label`/tooltip); primary actions stay labelled buttons.
- **Navigation:** PC: permanent left `Drawer` with icon + label per view and an `AppBar` showing the current view's title; the "To review" count is an MUI `Badge`. Phone: `BottomNavigation` with the 5 `PHONE_VIEWS` and a slim `AppBar` title.
- **Like-for-like flows:** forms stay inline where they are inline today. Only these change:
  - native `<dialog>` → MUI `Dialog` (`fullScreen` on the phone);
  - `window.confirm` → `ConfirmDialog` from `shared/ui`;
  - transient success messages (quick add, backup saved, restore summary, sync summary) → `useNotify()` `Snackbar`;
  - errors → inline `Alert severity="error"`; "Loading…" and empty states → `Typography color="text.secondary"`.
- **Pickers:** `CategorySelect` and `CurrencyPicker` become `Autocomplete`. Categories are grouped by kind with `groupBy`; "Uncategorised" is an explicit option mapping to `null`; a Category no longer known shows as Uncategorised (as today).
- **Not migrated / no MUI X:** tables use plain MUI `Table` + `TableSortLabel`, keeping `transactionTable.ts`. Dates stay native inside `TextField type="date"` (`slotProps={{ inputLabel: { shrink: true } }}`). `PairingQr` keeps its QR rendering. `<progress>` → `LinearProgress variant="determinate"`.
- **Notifications:** a custom `NotifyProvider` + `useNotify()` in `shared/ui`, one `Snackbar` showing one message at a time. No `notistack`.

## Verification (every ticket)

- `npm run typecheck`, `npm run lint`, `npm test` pass.
- Run the app (`npm run tauri dev`) and check the migrated views in light and dark system mode on the PC layout; for phone views, also the phone layout.
- No component tests are added; logic stays tested in `lib/`.
