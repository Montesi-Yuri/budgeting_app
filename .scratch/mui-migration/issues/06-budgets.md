# 06: Migrate Budgets (`features/budgets`) to MUI

**What to build:** Replace every native element and `className` in Budgets (`features/budgets`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `BudgetsPage`: the two `window.confirm` calls (end, delete) become `ConfirmDialog`; forms and lists in MUI
- [ ] No `className` or native form/table elements left in these files
- [ ] Verification per the spec
