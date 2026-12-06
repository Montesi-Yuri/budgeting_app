# 01: Spendable view

**What to build:** A new PC view, "Spendable", second in the sidebar under Home. It shows everything the PC Home shows today: Spendable and Weekly Spendable, "How it is calculated", Savings, "Planned this Period", and the Period header with its controls. It is a move, not a redesign. Home keeps only the Period header for now (tickets 02 and 03 fill it). See [the spec](../spec.md).

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] `View` gains `'spendable'`. It goes in `VIEWS` straight after `home`, with an icon in `viewIcons.tsx`. It is not in `PHONE_VIEWS`.
- [x] The current `HomePage` body moves to `SpendablePage`. It keeps its own Period state, clock tick, `useWhenVisible` and `useDataChanged` reloads, and the follow-into-the-new-Period behaviour. Put it in `features/spendable/` (or keep it in `features/home/` if that reads better), with the shared `HomeCard` / `Muted` / `Breakdown` helpers reused, not copied.
- [x] The Period header (label on the left; Previous / This Period / Next on the right, Next disabled on the current Period) becomes one shared component used by both Home and Spendable.
- [x] Home on the PC shows the Period header and nothing else for now. The phone Home (`PhoneHome`) is unchanged.
- [x] Sync refresh: Spendable refreshes itself on `data://changed`, as Home does today. Update the `DataView` comments and `views.test.ts` if the lists change.
- [x] Existing UI tests still pass. Add a test if the view lists have one for order or membership.
- [x] Verify in headless Chrome (run-budgeting-app): the sidebar shows Spendable under Home, the Spendable view looks like the old Home, PC layout, light and dark. The phone layout is unchanged.

## Comments

**Implemented (2026-12-06).**

- **Where:** kept in `features/home/` (it reuses `homeUi.tsx`): `components/SpendablePage.tsx` is the old `HomePage` body, unchanged below the header. `SpendablePage` is exported from `features/home/index.ts`.
- **Shared Period state:** `hooks/useShownPeriod.ts` holds today (60s clock tick, refreshed on `useWhenVisible`), the shown Period and the follow-into-the-new-Period rule; it returns `{ today, current, period, setPeriod, isCurrent }`. Home and Spendable each call it, so they don't share the selected Period. Each page still reloads its own data on `useWhenVisible` and `useDataChanged`.
- **Header:** `components/PeriodHeader.tsx` (`period`, `current`, `onChange`).
- **Nav:** `View` gains `'spendable'`, second in `VIEWS`, icon `AccountBalanceWallet`, not in `PHONE_VIEWS`, not a `DataView` (it refreshes itself). New test in `views.test.ts` for the order and phone membership.
