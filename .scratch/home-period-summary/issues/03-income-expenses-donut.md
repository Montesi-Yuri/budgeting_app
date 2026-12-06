# 03: Income and Expenses donut

**What to build:** Above the Category totals on the PC Home, a donut with two slices, Income and Expenses, and **Saved** in its centre. It is hand-drawn in SVG with no chart library. See [the spec](../spec.md).

**Blocked by:** 02

**Status:** resolved

- [x] A small reusable `Donut` component in `src/shared/ui` (SVG arcs, about 60 lines). It takes slices (label, value ≥ 0, colour) and centre content. Colours come from the theme palette (for example `success.main` for Income and `error.main` for Expenses), so dark mode works. There is no global CSS: style through `sx` (ADR 0004).
- [x] Slice sizes: Income = `income_minor`, Expenses = `-expenses_minor` (net of Refunds). If either is ≤ 0 it gets no slice, so a Period with no Income yet is a full Expenses ring. Handle the single-slice case (a full circle: one arc can't draw 360°) and the case where both are zero.
- [x] The centre shows "Saved" and the amount (`Money`), in `error` colour when negative.
- [x] A legend next to or under the donut shows Income and Expenses with their amounts.
- [x] Accessible: the SVG has `role="img"` and an `aria-label` that gives the numbers ("Income 2,500.00, Expenses 2,080.00, Saved 420.00").
- [x] The donut uses the same summary data as the table (no second call), and is hidden by the same empty state.
- [x] Layout: the donut and legend sit in their own `HomeCard` above the table, or share a card with it, whichever reads better at PC widths.
- [x] Tests (TS): the pure arc and slice maths (angles from values, single-slice full circle, zero total, negative values dropped).
- [x] Verify in headless Chrome: a normal Period, Expenses larger than Income (red Saved), no Income yet, an empty Period, PC layout, light and dark.

## Comments

**Implemented (2026-12-06).**

- **Maths (pure, tested):** `src/shared/lib/donut.ts`: `donutArcs(slices)` → `{ slice, start, end, full }` in degrees clockwise from 12 o'clock, dropping values ≤ 0 (none when nothing is above zero; the last slice ends exactly at 360); `arcPath(cx, cy, r, start, end)` builds the SVG arc with the large-arc flag past 180°.
- **Component:** `src/shared/ui/Donut.tsx` (`slices`, `label`, `children` for the hole, `size` = 200). A `divider`-coloured track ring is always drawn, so a donut with no slices is a bare ring; a lone slice is drawn as a `<circle>`. The SVG has `role="img"` and the `aria-label`; the centre is `aria-hidden` (the label already has the numbers).
- **Home:** `components/IncomeExpenses.tsx`, in its own "Income and Expenses" card above "Category totals", hidden by the same empty state. Colours from `palette.success.main` / `palette.error.main` via `useTheme`. The legend and the `aria-label` show the signed amounts like the table ("Income €3,200.00, Expenses -€1,024.70, Saved €2,175.30"), so Expenses in credit read correctly; the slice uses `-expenses_minor`.
