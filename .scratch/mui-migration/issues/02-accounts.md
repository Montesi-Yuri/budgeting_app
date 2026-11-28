# 02: Migrate Accounts (`features/accounts`) to MUI

**What to build:** Replace every native element and `className` in Accounts (`features/accounts`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `AccountsPage` and `AccountForm`: lists become `List`/`Card`, inputs `TextField`/`TextField select`, buttons `Button`/`IconButton` with icons for row actions
- [ ] The delete `window.confirm` becomes `ConfirmDialog`; errors become `ErrorAlert`
- [ ] No `className` or native form/table elements left in these files
- [ ] Verification per the spec (Accounts is a phone view: check both layouts)
