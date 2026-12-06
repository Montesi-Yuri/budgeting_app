# 05: Forecast page redesign

**What to build:** Rebuild the Forecast page so it's calm. The Scenario section (horizon toggle on top, What-if items below) comes first. Under it are three plain starting values. Only when the Scenario has a switched-on item, a results area follows with an Income/Expenses donut, a breakdown and a monthly Expected saved table. See [the spec](../spec.md), section "Page layout (redesign)".

**Blocked by:** 04

**Status:** resolved

- [x] Low-confidence warning: keep it, shortened to one line.
- [x] Scenario section (`ScenarioSection.tsx`): move the horizon toggle into the top of it, out of the KPI section. Below the toggle, the What-if list, form and actions stay as they are. Replace the explanation paragraph with one line. The heading stays "Scenario".
- [x] Starting values: three Net position numbers, **Today**, **End of this Period** (`labels.endOfPeriod`) and **End of year**. Drop the end-of-horizon value, the main Account line, and the "With Scenario" / "Difference" lines.
- [x] Results area, rendered only when `forecast.scenario` isn't null:
  - **Donut**, using the shared `Donut` from `@/shared/ui`, in the style of `features/home/components/IncomeExpenses.tsx`. Its slices are the Scenario's total Income and total Expenses over all months (from ticket 04). The middle shows "Expected saved" and the total. A caption reads "From today to <last day of horizon>".
  - **Breakdown** beside the donut:
    - Income and Expenses (with the Scenario)
    - Expected saved without the Scenario → What-if items' total → Expected saved with the Scenario
    - "Spendable this Period: X → Y" with the signed difference (red when negative)
  - **Monthly table** with these columns: Period | Expected saved | What-if items | Expected saved with Scenario | Net position with Scenario. The first row is labelled as partial, for example "December (rest)". There are no bars.
- [x] Remove the "Everyday spending this Period" section, the old "Month by month" section and its columns (Planned items, Everyday spending, Net position, Spendable change), and the long notes. Keep at most one short line or an info tooltip saying Transfers aren't projected and only what is expected after today counts.
- [x] Keep these as they are: the error state (Scenario section still usable under the error), Make it a Planned item, reloads on focus and `data://changed`, and the session store. Delete helpers that are no longer used (for example `netBars`, if nothing uses it) and their tests.
- [x] Tests (UI): unit-test any new pure helpers, such as horizon totals from the months, the partial first-row label and the breakdown values.
- [x] Verify in headless Chrome (run-budgeting-app), PC layout, light and dark:
  - With no Scenario, the page shows only the warning (if any), the Scenario section and the three starting values.
  - Add a What-if item and the donut, breakdown and table appear.
  - Switch every item off and the results hide.
  - Changing the horizon updates the donut caption and the table length.

## Comments

**Note (2026-12-06, from the user's design):** the donut, the breakdown and the monthly table cover **today to the end of the horizon only**. `forecast.months` runs to the later of the end of the horizon and the end of the year, so the results use only the months up to and including the Period of `forecast.end_of_horizon.date`, and the matching `scenario.months` entries. That selection is the pure, tested helper `withinHorizon`.

**Implemented (2026-12-06).**

- **Layout, top to bottom:** the low-confidence warning (one line, `confidenceText` only), the Scenario section, a "Net position" section with the three starting values, and the results ("With the Scenario") only when `forecast.scenario` isn't null.
- **Scenario section (`ScenarioSection.tsx`):** the heading "Scenario" with the horizon toggle ("Look ahead 6 / 12 / 24 / 36 Periods") on the same row, at the right. It takes `horizon` and `onHorizonChange` props; the page writes the horizon to the session store as before. Below: one line ("Try out Incomes and Expenses without recording them. They're gone when the app closes.") with "Add What-if item" beside it, then the form and list, unchanged.
- **Starting values:** Today, `labels.endOfPeriod` and `labels.endOfYear`, Net position only, with one muted line under them: "Only what is expected after today counts. Transfers aren't projected." No end-of-horizon value, no main Account line, no "with Scenario" figures.
- **Results:** a caption ("From today to <last day of horizon>"), the shared `Donut` (Income green, Expenses red, as on Home; "Expected saved" and its total in the middle; an `aria-label` with the three numbers), and beside it the breakdown: Income, Expenses, a divider, Expected saved without the Scenario, What-if items (signed), **Expected saved with the Scenario**, a divider, "Spendable this Period: X → Y (±diff)" with the difference red when negative. Under them the monthly table: Period | Expected saved | What-if items | Expected saved with Scenario | Net position with Scenario. No bars.
- **Removed:** the end-of-horizon and main Account values, the "With Scenario" / "Difference" lines, the "Everyday spending this Period" section, the old "Month by month" table and its notes, and `netBars` with its tests. `pointLabels` no longer returns `endOfHorizon` (nothing used it).
- **Pure helpers (`lib/forecast.ts`):** `withinHorizon`, `expectedSaved`, `totals` (Income, Expenses, Expected saved over months), `monthLabel` (the first row gets " (rest)"), `horizonCaption`, and `scenarioResults`, which gives the page everything the results show (caption, donut totals, breakdown values, Spendable change, table rows), so the component only lays it out.
- **Decisions:** the first row reads "December 2026 (rest)", keeping the year like the other rows (a 24- or 36-Period table spans several Decembers). The breakdown and the donut use the Scenario's Income/Expenses; the Forecast's Expected saved comes from its own months over the same span. The breakdown is a local stacked list, not Home's `Breakdown` table, so the forecast feature doesn't reach into Home's internals. The table's header cells don't wrap and use slightly narrower padding so the five columns fit the PC page.
- **Unchanged:** the error state (the Scenario section, with the horizon toggle, stays usable under the error), Make it a Planned item, reloads on focus and `data://changed`, the session store.

**Tests:** `src/features/forecast/lib/forecast.test.ts` dropped the 4 `netBars` tests and gained 13: `withinHorizon` (drops later Periods; keeps all when the horizon ends in the last one), `expectedSaved`, `totals` (and with no months), `monthLabel` (first partial, later plain), `horizonCaption`, and `scenarioResults` (horizon-only totals with months past the horizon present, the without → What-if → with chain, Spendable values and difference, table rows, caption). `pointLabels` tests updated. Totals: 210 UI tests and 322 Rust tests pass. `npm run typecheck`, `npm run lint` and `cargo fmt --check` are clean; `cargo clippy --workspace --all-targets` only shows the existing proc-macro-error2 future-incompat note. The core was not changed.

**Verified in headless Chrome (run-budgeting-app), PC, light and dark:** with no Scenario, only the Scenario section and the three starting values show (and the one-line warning when the reply has 1 complete Period); adding a What-if item shows the donut, breakdown and table; switching it off hides them; with the harness reply swapped for `forecastReply(6)` / `forecastReply(24)` and the toggle clicked, the caption reads "From today to June 30, 2027" / "December 31, 2028" and the table has 7 / 25 rows (12: 13 rows), though the 6-Period reply's months run to December 2027; the donut's Income (€23,000 = 7 × €3,200 + €600) confirms only the horizon's months are summed. The error state (a Scenario request rejected after a `data://changed`) shows the error with the Scenario section under it. No console errors.

**Not verified:** the real Tauri app and core numbers (the harness's Scenario is made up), and narrow windows (the page is PC only).
