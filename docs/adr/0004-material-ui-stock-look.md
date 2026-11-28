# Material UI with the stock look, styled only through the theme and `sx`

The UI is built from Material UI (`@mui/material`) components with the stock Material palette, not a custom design system, and the app's own green palette and global `styles.css` are dropped. The goals are touch-friendly controls on the Android phone (ripples, tap targets, proper dialogs and menus) and less hand-written CSS to maintain; adopting MUI's default look rather than re-theming it to the old palette keeps the theme close to zero code. All styling goes through the theme and the `sx` prop, with no global CSS beyond `CssBaseline`.

## Considered options

- **Keep the existing palette as an MUI theme:** rejected. It would preserve the old identity, but the goal is maintainability, not branding.
- **MUI wrapped in our own classed components / a small global CSS file:** rejected. Two styling systems side by side is what we are trying to remove.
- **MUI X (`@mui/x-data-grid`, `@mui/x-date-pickers`):** rejected. The Transactions table keeps its own tested sorting and filters (`transactionTable.ts`) on a plain MUI `Table`, and dates stay native inputs inside `TextField type="date"`; MUI X would add large dependencies on the phone and replace logic that already works.

## Consequences

- Dark mode follows the system (`colorSchemes` with `cssVariables`); there is no in-app toggle.
- One theme is built from the `mobile` flag: compact sizes (`size: 'small'`, dense lists and tables) on the PC, stock touch sizes on the phone.
- PC navigation is a permanent side `Drawer` (12 views); the phone uses `BottomNavigation` (5 views).
- The font stays the system stack (Segoe UI on Windows, Roboto on Android); Roboto is not bundled.
- The migration is like-for-like: flows stay as they are, except `window.confirm` becomes an MUI confirm dialog, transient success messages become a `Snackbar`, and errors become `Alert`s.
