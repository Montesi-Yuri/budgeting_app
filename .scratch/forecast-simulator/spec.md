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

## Out of scope

- What-if *changes* to existing data (salary +10%, cancel a Planned item, change a Budget).
- Saving, naming or comparing several Scenarios.
- A "Once" schedule for Planned items.
- The Scenario's effect on Category Budgets.

## Tickets

1. [01 Forecast horizon](issues/01-forecast-horizon.md)
2. [02 What-if Scenario](issues/02-what-if-scenario.md)
3. [03 Make a What-if item a Planned item](issues/03-what-if-to-planned-item.md)
