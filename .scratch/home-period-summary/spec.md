# Home: where the money went in a Period

Turn the PC Home into a summary of one Period: a donut of Income against Expenses with **Saved** in the middle, and a table of totals by Category. The Spendable cards that are on Home today move to their own PC view. Terms: **Period**, **Income**, **Expense**, **Refund**, **Uncategorised**, **Saved** and **Category** in [CONTEXT.md](../../CONTEXT.md).

## Goals

- Open the app on the PC and see at a glance how much came in, how much went out and how much was Saved in a Period, and which Categories it went to.
- Go from a Category total to the Transactions behind it in one click.

## Decisions

- **PC only.** The phone Home (Spendable, quick add, Sync) is unchanged.
- **Header:** as today. The Period label is top-left; Previous / This Period / Next are top-right. Next is disabled on the current Period, and This Period appears only when another Period is shown. The view follows into a new Period at midnight if the user was on the current one.
- **Actual Transactions only.** Expected Planned item occurrences are not counted. All Accounts are combined. Transfers are left out. Pending Suggestions count as if confirmed (as `totals::for_dates` already does). Refunds reduce their Category's Expenses.
- **Donut:** two slices, Income and Expenses (as sizes, Expenses net of Refunds), with **Saved** (Income + Expenses) in the centre, red when negative. It is a hand-drawn SVG using theme colours: no chart library (ADR 0004 keeps dependencies small). A Period with no Income and no Expenses shows an empty-state message instead of the donut and the table.
- **Table of Category totals:** an Income section and an Expenses section, each with a subtotal, then a **Saved** row. One row per parent Category that has Transactions in the Period. A row expands to its children. Transactions assigned to the parent itself show as a "<Parent> (directly)" child row. Columns: Category, amount, share of its section. Largest amount first within each section and among children. An expense Category in credit (Refunds larger than spending) shows its positive amount and reduces total Expenses. It is not clamped.
- **Uncategorised:** left out of the donut and the table. If there are any in the Period, a note says how many and their total ("3 Uncategorised Transactions (−120.00) not shown"), with a link to the Uncategorised view.
- **Drill-down:** clicking a Category row opens the Transactions page with a new **All Accounts** choice, filtered to that Category (with its children) and the Period.
- **Spendable view:** the current Home content moves, unchanged, to a new PC view called "Spendable", second in the sidebar under Home. That content is Spendable, Weekly Spendable, "How it is calculated", Savings and "Planned this Period", with their own Period controls. It does not share the selected Period with Home.

## Out of scope

- The phone Home.
- Expected Planned items, future Periods and any Forecast on Home.
- Charts over several Periods (trends).
- A chart library.

## Tickets

1. [01 Spendable view](issues/01-spendable-view.md)
2. [02 Category totals on Home](issues/02-category-totals-on-home.md)
3. [03 Income and Expenses donut](issues/03-income-expenses-donut.md)
4. [04 All Accounts and opening Transactions from Home](issues/04-all-accounts-drill-down.md)
