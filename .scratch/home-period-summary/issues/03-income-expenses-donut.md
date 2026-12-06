# 03: Income and Expenses donut

**What to build:** Above the Category totals on the PC Home, a donut with two slices, Income and Expenses, and **Saved** in its centre. It is hand-drawn in SVG with no chart library. See [the spec](../spec.md).

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] A small reusable `Donut` component in `src/shared/ui` (SVG arcs, about 60 lines). It takes slices (label, value ≥ 0, colour) and centre content. Colours come from the theme palette (for example `success.main` for Income and `error.main` for Expenses), so dark mode works. There is no global CSS: style through `sx` (ADR 0004).
- [ ] Slice sizes: Income = `income_minor`, Expenses = `-expenses_minor` (net of Refunds). If either is ≤ 0 it gets no slice, so a Period with no Income yet is a full Expenses ring. Handle the single-slice case (a full circle: one arc can't draw 360°) and the case where both are zero.
- [ ] The centre shows "Saved" and the amount (`Money`), in `error` colour when negative.
- [ ] A legend next to or under the donut shows Income and Expenses with their amounts.
- [ ] Accessible: the SVG has `role="img"` and an `aria-label` that gives the numbers ("Income 2,500.00, Expenses 2,080.00, Saved 420.00").
- [ ] The donut uses the same summary data as the table (no second call), and is hidden by the same empty state.
- [ ] Layout: the donut and legend sit in their own `HomeCard` above the table, or share a card with it, whichever reads better at PC widths.
- [ ] Tests (TS): the pure arc and slice maths (angles from values, single-slice full circle, zero total, negative values dropped).
- [ ] Verify in headless Chrome: a normal Period, Expenses larger than Income (red Saved), no Income yet, an empty Period, PC layout, light and dark.
