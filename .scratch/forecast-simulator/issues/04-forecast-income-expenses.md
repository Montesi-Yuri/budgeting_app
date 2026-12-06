# 04: Income and Expenses in the Forecast

**What to build:** The Forecast returns projected Income and Expenses separately for each Period, both for the Forecast and for the Forecast with the Scenario. Ticket 05 needs them for the donut and the Expected saved columns. Also add **Expected saved** to CONTEXT.md. See [the spec](../spec.md), section "Page layout (redesign)".

**Blocked by:** none

**Status:** resolved

- [x] Core: each `ForecastMonth` gains `income_minor` (positive) and `expenses_minor` (negative), counting only things after today, as now:
  - A Planned item's occurrences are Income or Expenses by its Category's kind, not by sign. This matches CONTEXT.md, so a positive occurrence in an expense Category is a Refund that reduces Expenses.
  - The everyday spending estimate is Expenses (`-everyday_minor`).
- [x] Core: each `ScenarioMonth` gains `income_minor` and `expenses_minor` with the Scenario applied: the Forecast's values plus the What-if items' occurrences, split by sign (What-if items have no Category).
- [x] Core: keep one calculation path. The split comes from the same loop as `net_position_minor`. Invariant, to be tested: for every Period, `income_minor + expenses_minor` equals the change in Net position across that Period. Transfers aren't projected, so that holds for the Forecast and for the Scenario.
- [x] Optional: horizon totals (`income_minor` / `expenses_minor` over all months, for the Forecast and the Scenario) if that reads better than summing in the UI. Summing the months in TS is fine. It isn't a second Forecast.
- [x] Command / API: `forecast_get` is unchanged apart from the new fields. Update `ForecastMonth` and `ScenarioMonth` in `src/shared/api/forecast.ts` and the run-budgeting-app harness's `forecastReply`.
- [x] CONTEXT.md: add **Expected saved** after **Saved**: "A Period's projected Income plus Expenses in the Forecast, counting only what is expected after today. It is not Saved, which counts only Transactions that have happened." Add *Projected saved* to its _Avoid_ list. Also update the **Forecast** entry: it is shown today, at the end of the current Period and at the end of the year, and no longer at the end of the horizon or for the current account.
- [x] Tests (core):
  - A Planned Income and a Planned Expense land in the right fields in their month.
  - A positive Planned item in an expense Category reduces Expenses.
  - The everyday estimate is in Expenses.
  - A What-if Income and a What-if Expense split by sign in `ScenarioMonth` only.
  - The invariant above across a multi-Period horizon, with and without a Scenario.
  - The Forecast's existing fields are unchanged.

## Comments

**Implemented (2026-12-06).**

- **Core (`core/src/forecast.rs`):** `ForecastMonth` gained `income_minor` and `expenses_minor`. Both are worked out inside the existing `calculate` loop, from the same occurrences and everyday lines that give `planned_minor`, `everyday_minor` and `net_position_minor`, so there's no second calculation path. Each Planned occurrence goes to `income_minor` or `expenses_minor` by `Occurrence::kind`, which is its Category's kind, not by sign. `expenses_minor` then takes away `everyday_minor`. So `income_minor + expenses_minor == planned_minor - everyday_minor`, which is the Period's change in the Net position.
- **Scenario:** `ScenarioMonth` gained `income_minor` and `expenses_minor`. They are the Forecast month's values plus that Period's What-if amounts, split by sign (`amount > 0` goes to Income, the rest to Expenses; What-if amounts are never 0). This is done in the same per-item loop that gives `what_if_minor`.
- **Sign convention:** values are signed as on the Account. Income is usually positive and Expenses usually negative, but they aren't clamped. A large Refund could make a Period's Expenses positive, and a negative occurrence in an income Category would lower Income.
- **Horizon totals:** not added. Ticket 05 can sum the months in TS. Note: `months` runs to the later of the end of the horizon and the end of the year, so the donut ("from today to the end of the horizon") must only sum the months up to the Period of `end_of_horizon.date`. The same goes for the table rows.
- **Command / API:** `forecast_get` is unchanged; the new fields are serialised automatically. `ForecastMonth` and `ScenarioMonth` in `src/shared/api/forecast.ts` gained the two fields, with doc comments.
- **Harness:** `forecastReply` months have Income 3200 every month. Expenses are the rest of `planned_minor` (unchanged) less everyday. The Scenario months add the made-up What-if amount to Income or Expenses by its sign. Checked with node: Income plus Expenses equals the change in the Net position in every month.
- **CONTEXT.md:** added **Expected saved** after **Saved**, with _Avoid_: Projected saved. The **Forecast** entry now says it is shown today, at the end of the current Period and at the end of the year, for the Net position. The end of the horizon and the current account are dropped.
- **Finding:** `planned::create` / `update` reject a positive amount in an expense Category ("An Expense Planned item takes money out…"), so through the API a Planned Refund can't exist. The Forecast still classifies by kind, as the ticket asks. The test makes such an item by creating it negative and flipping `amount_minor` in the store, as a synced row could carry it.

**Tests:** `core/tests/forecast.rs` now has 34 tests, up from 28. The new ones:

- a Planned Income and a yearly Planned Expense land in their fields and months;
- a positive Planned item in an expense Category reduces Expenses and isn't Income;
- the everyday estimate is in Expenses (what's left of the Budget this Period, then all of it);
- What-if Income (Once) and a What-if Expense (monthly) split by sign in `ScenarioMonth` only, and the Forecast's split is unchanged;
- the invariant over a 24-Period horizon (25 months) with and without a Scenario, with salary, rent, a Refund, a Set-aside insurance, an average estimate, and What-if items on the main and a savings Account (one spread as Set-asides);
- the Forecast's existing month fields and points keep their values.

All 28 existing tests pass unchanged. Totals: 322 Rust tests and 201 UI tests, all passing. `npm run typecheck`, `npm run lint` and `cargo fmt --check` are clean. `cargo clippy --workspace --all-targets` is clean apart from the existing proc-macro-error2 future-incompat note.

**Not verified:** the real Tauri command (covered by the core tests only). Nothing in the UI uses the new fields yet; that comes in ticket 05.
