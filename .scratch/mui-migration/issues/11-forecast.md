# 11: Migrate Forecast (`features/forecast`) to MUI

**What to build:** Replace every native element and `className` in Forecast (`features/forecast`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** resolved

- [x] `ForecastPage`: tables/cards and the loading and error states in MUI
- [x] No `className` or native form/table elements left in these files
- [x] Verification per the spec

## Comments

**Implemented (2026-11-28).** Only `src/features/forecast/components/ForecastPage.tsx` changed.

- **Layout:** each old `.card` is an outlined `Paper` section (`Section` helper, `h6` titles). The `<h1>Forecast</h1>` went: the app bar already shows the view's title.
- **Low confidence:** `Alert severity="warning"` with `role="status"` (was a card with a red left border).
- **Projections:** three points in a wrapping `Stack` (`flex: 1 1 180px`), the Net position as a bold `h5`, the main Account line as secondary `body2`. All amounts use the shared `Money`.
- **Month by month:** MUI `Table`, amounts right-aligned. The bar under each Period is `LinearProgress variant="determinate"` (`error` colour when negative, `aria-hidden`). The old `<caption>` is now a secondary `Typography` above the table plus the table's `aria-label`. "Planned items" and "Everyday spending" are hidden below `sm` (as the old 600px media query did).
- **Everyday spending:** MUI `Table`; the "Budget" / "average of last 3 Periods" badge is an outlined small `Chip`. Empty state and footnotes are `Typography variant="body2" color="text.secondary"`.
- **States:** error → `ErrorAlert`, loading → `Typography color="text.secondary"`.

**Verified:** typecheck and 154 tests pass; lint clean for `features/forecast` (the only lint errors were in another ticket's in-progress `features/review` file). Ran the frontend in headless Chrome, PC layout, light and dark, with a `forecast_get` reply (low confidence, main Account, a negative month, both everyday sources): layout, red negatives, bars, chips all right, no console errors. Error state ("disk on fire") checked in dark.

**Not verified:** the loading state on screen (the fake reply resolves at once), the empty everyday state, and the narrow-width column hiding (Forecast is not a phone view). The Tauri window itself.

**Notes for ticket 13:** the `.forecast-*`, `.low-confidence`, `.headline.small-headline` and `.badge.muted-badge` rules in `styles.css` are no longer used by Forecast (check other users of `.headline`/`.badge` before deleting). `fixtures.mjs` has no `forecast_get` reply; the run above used `reply`.
