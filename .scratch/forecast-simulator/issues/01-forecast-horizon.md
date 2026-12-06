# 01: Forecast horizon

**What to build:** The Forecast projects up to a horizon the user picks (6, 12, 24 or 36 Periods ahead, default 12) instead of stopping at December. The page shows the Net position today, at the end of the current Period, at the end of the year and at the end of the horizon, each with the main Account under it. In December, "end of the year" means the end of the next year. See [the spec](../spec.md).

**Blocked by:** none

**Status:** resolved

- [x] `budget_core::forecast::for_today` takes the horizon (in Periods). `months` runs from the current Period to the horizon's last Period, and `Forecast` gains an `end_of_horizon` point. The hard-coded December stop ([forecast.rs](../../../core/src/forecast.rs), `period.last_day().month() == 12`) is gone.
- [x] `end_of_year` is the end of `today`'s year, or of the next year when `today` is in December. When the horizon ends before that date, the projection still runs to the end of the year, so the KPI is always there (write this in the module docs).
- [x] Planned item occurrences are loaded up to the horizon's last day (check that `planned::expected_occurrences` and the schedule expansion work across year boundaries). Budgets apply per Period by their validity dates. Averages stay flat over the whole horizon.
- [x] `forecast_get(today, horizon)` command and `forecastApi.get(today, horizon)`. Reject a horizon outside 1..=36 with an error.
- [x] UI: a horizon picker (6 / 12 / 24 / 36) on the Forecast page, held in frontend state that lasts until the app closes (not a setting). It defaults to 12. A fourth KPI for the end of the horizon. The month-by-month table covers the whole horizon.
- [x] Module docs in `forecast.rs` and the `Forecast` entry in CONTEXT.md agree (the glossary is already updated).
- [x] Tests: the horizon crosses a year boundary, today is in December (end of year = next year), a yearly Planned item appears in each year within the horizon, a Budget that ends partway through the horizon, and the 36-Period limit. Update the UI tests for the new KPI and picker.
- [x] Verify in headless Chrome with the run-budgeting-app skill: PC layout, light and dark. Add a `forecast_get` fixture to `fixtures.mjs` if there still isn't one.

## Comments

**Implemented (2026-12-01).**

- **Horizon:** a number of Periods *after* the current one, so 12 on 22 November 2026 ends on 30 November 2027 and `months` has horizon + 1 rows (13 for 12). In December the default 12 ends exactly at the end of the next year, so those two KPIs show the same day. `budget_core::forecast::MAX_HORIZON = 36`; `for_today(store, today, horizon)` rejects anything outside 1..=36 with `Error::Invalid("The Forecast looks 1 to 36 Periods ahead.")` before reading anything.
- **Core:** a private `Span { current, horizon_end, year_end, last }` (built from `today` + horizon) says which Periods are projected: `last` = the later of the horizon's last Period and December of the end-of-year's year (today's year, or the next one in December). `calculate` stays the one pure function; it loops from `current` to `last` and picks `end_of_period`, `end_of_year` and `end_of_horizon` (all `ForecastPoint`) off the Periods as it passes them. The December stop (`period.last_day().month() == 12`) is gone. `Data` gained `horizon`; occurrences are loaded with `planned::expected_occurrences(today + 1, last.last_day())`. `Forecast` gained `end_of_horizon`; everything else is unchanged.
- **Across years:** `occurrences_between` walks Period by Period and `Schedule::falls_in` counts months with `month_index` (year × 12 + month), so yearly and every-N-months items carry over the year boundary with no change. Budgets were already picked per Period by `valid_from`/`valid_to`; averages are computed once and are the same in every Period.
- **Command / API:** `forecast_get(today: String, horizon: u32)`; `forecastApi.get(today, horizon)` sends `{ today, horizon }`; TS `Forecast` gained `end_of_horizon: ForecastPoint`.
- **UI (`ForecastPage.tsx`):** "Look ahead [6 | 12 | 24 | 36] Periods", an exclusive small `ToggleButtonGroup` (each button's `aria-label` is "N Periods ahead") above the KPIs, and a fourth KPI "End of <Month Year>" (the picker says how many Periods ahead; putting "(12 Periods ahead)" in the label wrapped it onto two lines). The month table already renders whatever `months` holds. A reply for a horizon the user has since changed is dropped. New helpers in `lib/forecast.ts`: `HORIZONS`, `Horizon`, `DEFAULT_HORIZON = 12`, `horizonText`, `pointLabels`.
- **Where the horizon lives:** `src/features/forecast/lib/session.ts`, a module-level store (`ForecastSession = { horizon }`, `getForecastSession`, `updateForecastSession(partial)`, `resetForecastSession`, `useForecastSession()` via `useSyncExternalStore`). It is outside React, so it survives moving between pages and resets to 12 when the app restarts. Not a setting, never stored.
- **Docs:** module docs in `forecast.rs` describe the horizon, the end of year in December, the stretching and that `calculate` is the one place for the arithmetic. CONTEXT.md's Forecast entry already agrees (it doesn't mention the stretching, which is an implementation detail; left as is).
- **Harness:** `fixtures.mjs` has `forecastReply(horizon = 12)` and a default `forecast_get` reply built from it (runs to the end of the horizon or the year, a yearly insurance in June and a holiday in August so a month goes negative). The reply is static, so it doesn't follow the horizon the UI asks for; use `reply forecast_get` with `forecastReply(n)` for another one. SKILL.md mentions it.

**Tests:** `core/tests/forecast.rs` 17 (was 12): the horizon crosses the year boundary (13 months to November 2027), December (end of year = 31 Dec 2027 = end of horizon for 12), a horizon of 6 in December and of 1 in November stretched to the end of the year, a yearly Planned item in June 2027/2028/2029 with 36, a Budget ended on 31 March 2027 giving way to the average from April, and 0/37 rejected, 36 = 37 months. The old December test was replaced; the existing tests now use horizon 12 (end-of-year values unchanged; the Planned items test checks the first 3 months). UI: `forecast.test.ts` (horizons, `horizonText`, `pointLabels` incl. December) and new `session.test.ts` (default 12, keeps the pick, new object per change). Totals: 297 Rust tests, 161 UI tests, all pass; `npm run typecheck`, `npm run lint`, `cargo clippy --workspace --all-targets` and `cargo fmt --check` clean.

**Verified** in headless Chrome (today = 1 December 2026, so the December case), PC layout, light and dark: picker with 12 pressed on load; `forecast_get {"today":"2026-12-01","horizon":12}`; clicking 6 and 36 sends 6 and 36; after Accounts → Forecast it still sends 36 and 36 is pressed; after a reload (= app restart) it is back to 12. Four KPIs on one row; with 6 the horizon KPI is June 2027 while End of 2027 stays; with 36 the table has 37 months to December 2029. The core's horizon error shows as the page's error. No console errors.

**Not verified:** the Tauri window and the real command (covered by the Rust tests only); the phone (Forecast is PC only); the loading state on screen.

**Notes for ticket 02:**
- Add the Scenario to `ForecastSession` in `lib/session.ts` (`updateForecastSession({ scenario })`) and include it in `reload`'s dependencies, as `horizon` is.
- Add the What-if items to `Data` and do the Scenario maths in `calculate`, on the same `Span`; the KPI points are picked by Period inside the loop, so the "with Scenario" points can be picked the same way. `for_today` validates the horizon before loading; validate the What-if items there too.
- A horizon ending before the end of the year is stretched, so `months` can run past `end_of_horizon`; per-month Scenario effects should cover all of `months`.
