# 05: Migrate Home (`features/home`) to MUI

**What to build:** Replace every native element and `className` in Home (`features/home`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01, 03

**Status:** ready-for-agent

- [ ] `HomePage`: cards as `Card`, the savings bar `<progress>` becomes `LinearProgress variant="determinate"` (same clamping)
- [ ] `PhoneHome` and `QuickAdd`: the success messages ("Added …", sync summary, "Paired with …") go through `useNotify()`; errors stay inline as `ErrorAlert`
- [ ] No `className` or native form/table elements left in these files
- [ ] Verification per the spec (check `HomePage` on PC and `PhoneHome` in the phone layout)
