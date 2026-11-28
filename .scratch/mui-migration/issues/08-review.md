# 08: Migrate Review (`features/review`) to MUI

**What to build:** Replace every native element and `className` in Review (`features/review`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `ReviewPage` and `PlannedReview`; decisions still call `onChanged` so the navigation badge updates
- [ ] No `className` or native form/table elements left in these files
- [ ] Verification per the spec
