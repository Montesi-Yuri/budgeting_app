# Forecast horizon and What-if Scenario

Let the user look further ahead than December, and try out Incomes and Expenses on the Forecast page without recording them, to see how they would change the Net position and Spendable in the short and long term. Terms: **Forecast**, **What-if item** and **Scenario** in [CONTEXT.md](../../CONTEXT.md).

## Goals

- The Forecast is useful all year, including in December (today it stops at the end of the calendar year).
- "What happens if I take on a 300/month car lease, or book a 2,400 holiday in July?" is answered on one page, side by side with the Forecast, without touching the stored data.
- A What-if item the user is happy with becomes a real Planned item in one step.

## Decisions

- **Horizon:** the user picks 6, 12, 24 or 36 Periods ahead (default 12). The KPIs are: Net position today, end of the current Period, end of the year, end of the horizon. In December, "end of the year" is the end of the next year. A horizon that ends before the end of the year is stretched to reach it, so that KPI is always there. The choice is not saved; it resets to 12 when the app starts.
- **What-if item:** the same shape as a Planned item (description, signed amount, Account, start date, schedule, optional end date, spread as Set-asides) plus a **Once** schedule. The Account defaults to the main Account. There is no Category. The start date can't be before today, and only occurrences after today count (the same rule the Forecast uses for Planned items).
- **Set-asides:** the same default and toggle as Planned items. An item that occurs less often than monthly is spread as Set-asides by default. This only changes the effect on Spendable: the Net position always takes the hit on the due date.
- **Adds, never replaces:** a What-if item is added on top of the Forecast. It never removes a Category's everyday spending estimate or a Planned item. "Rent goes up by 100" is a What-if item of −100/month.
- **No effect on Budgets:** Category Budgets and their warnings are untouched.
- **Spendable:** show the current Period's Spendable with and without the Scenario, and per Period, the change the Scenario makes to Spendable (its expected occurrences not spread, plus its Set-asides). There is no full projected Spendable for future Periods.
- **Lifetime:** the Scenario lives in the frontend's memory. It survives moving between pages and is gone when the app closes. It is never written to the store, synced or backed up. Each item has an on/off switch.
- **Calculation:** one calculation path in `budget_core`. The UI passes the enabled What-if items and the horizon to the Forecast command along with today. The core returns the Forecast and, when the Scenario isn't empty, the same Forecast with the Scenario applied. There is no second Forecast implementation in TypeScript.
- **Make it a Planned item:** opens the Planned item form filled in from the What-if item, and asks for the Category. A Once item becomes a Monthly item whose start and end dates are the same day. When it is saved, the What-if item leaves the Scenario, so it isn't counted twice.
- **PC only,** like the Forecast page.

## Page layout (redesign, 2026-12-06)

The page as built in tickets 01-03 was too full: four KPIs, each with "With Scenario", "Difference" and main Account lines under it, a seven-column table, and an Everyday spending table. The redesign replaces that layout. Where it conflicts with the decisions above (the four KPIs, the main Account line, the per-KPI difference), the redesign wins. The calculation rules above are unchanged.

From top to bottom:

1. **Low-confidence warning:** one line, only when it applies.
2. **Scenario section:** the horizon toggle ("Look ahead 6 / 12 / 24 / 36 Periods") at the top. Right below it are the What-if items: "Add What-if item", the inline form, and the list with on/off switches, Edit, Make it a Planned item and Remove. A one-line explanation replaces the current paragraph. The section is headed "Scenario", not "Simulation", because CONTEXT.md avoids that word.
3. **Starting values:** three plain Net position numbers: **Today**, **End of this Period** and **End of year**. There is no end-of-horizon value and no main Account line, and these numbers never show "with Scenario" figures. They are the baseline.
4. **Results:** shown only when at least one What-if item is switched on (`forecast.scenario` isn't null). They hide again when every item is switched off.
   - **Donut:** covers today to the end of the horizon, with a label saying so ("From today to <last day of horizon>"). It shows the total projected **Income** against the total projected **Expenses** with the Scenario applied. Planned items count by their Category's kind, the everyday spending estimate counts as Expenses, and What-if items count by their sign. The middle shows the **Expected saved** with the Scenario. It reuses the Home page's `Donut`.
   - **Breakdown** beside the donut: Income, Expenses, then the Forecast's Expected saved → the What-if items' total → Expected saved with the Scenario, and "Spendable this Period: X → Y" (the difference signed, red when negative). There are no per-item totals: the list above already shows each item.
   - **Monthly table:** one row per Period across the horizon, with these columns: Period | Expected saved | What-if items | Expected saved with Scenario | Net position with Scenario. The first row is partial and labelled so, for example "December (rest)".
5. Removed: the end-of-horizon and main Account values, the "Everyday spending this Period" table (the Spendable and Budgets views already cover it), the bars in the month table, the Planned items, Everyday spending and Spendable change columns, and the long notes. At most one short line or an info tooltip remains.

Unchanged: only occurrences after today count. On an error, the Scenario section stays usable. Making a What-if item a Planned item works as before. The page is PC only.

**Expected saved** (new CONTEXT.md term) is the projected Income plus Expenses for a Period, or for a span of Periods. It is not **Saved**, which counts only Transactions that have happened. Transfers aren't projected, so a Period's Expected saved equals the change in the Net position over that Period.

## Out of scope

- What-if *changes* to existing data (salary +10%, cancel a Planned item, change a Budget).
- Saving, naming or comparing several Scenarios.
- A "Once" schedule for Planned items.
- The Scenario's effect on Category Budgets.

## Tickets

1. [01 Forecast horizon](issues/01-forecast-horizon.md)
2. [02 What-if Scenario](issues/02-what-if-scenario.md)
3. [03 Make a What-if item a Planned item](issues/03-what-if-to-planned-item.md)
4. [04 Income and Expenses in the Forecast](issues/04-forecast-income-expenses.md)
5. [05 Forecast page redesign](issues/05-forecast-page-redesign.md)
