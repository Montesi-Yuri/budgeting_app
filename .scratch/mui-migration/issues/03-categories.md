# 03: Migrate Categories (`features/categories`) to MUI

**What to build:** Replace every native element and `className` in Categories (`features/categories`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `CategoriesPage` (including child rows indented with `sx`), `ConfirmDialog` instead of `window.confirm`
- [ ] `CategorySelect` becomes an `Autocomplete` grouped by kind (`groupBy`, labels from `categoryChoices`), with an explicit "Uncategorised" option mapping to `null`, an unknown `value` shown as Uncategorised, and `disabled`/`aria-label` kept. Its props stay the same, so callers don't change.
- [ ] No `className` or native form/table elements left in these files
- [ ] Verification per the spec (Categories is a phone view: check both layouts, and check `CategorySelect` where Transactions, Uncategorised, Rules, Planned and Budgets use it)
