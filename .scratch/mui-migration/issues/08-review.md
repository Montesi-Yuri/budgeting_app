# 08: Migrate Review (`features/review`) to MUI

**What to build:** Replace every native element and `className` in Review (`features/review`) with MUI components, following [the spec](../spec.md). Like-for-like: same flows and the same data.

**Blocked by:** 01

**Status:** resolved

- [x] `ReviewPage` and `PlannedReview`; decisions still call `onChanged` so the navigation badge updates
- [x] No `className` or native form/table elements left in these files
- [x] Verification per the spec

## Comments

**Implemented (2026-11-28).**

- **Layout:** each part of the page is a `ReviewSection` (outlined `Card`, `h6` title as `<h2>`, optional `text.secondary` hint); items are `ReviewRow`s in a `List` (description left, actions right, wrapping on narrow widths). These live in `features/review/components/ReviewSection.tsx`, local to Review; a generic "section card" could move to `shared/ui` if other slices end up with the same thing.
- **ReviewPage:** the `<h1>To review</h1>` is gone (the app bar shows the title); the intro is `Typography color="text.secondary"`. Confirm/Merge are contained buttons, Reject/Keep both/Unlink outlined. The "Entered by hand, then imported" comparison is an MUI `Table` (size from the theme), with the Account name as a `subtitle2` above it instead of a `<caption>` and an `aria-label` on the table. The manual Transfer link form is the same inline form: two `TextField select`s (second disabled until the first is chosen, reset when it changes), a disabled empty-list `MenuItem` when there are no candidates, and "Link as Transfer".
- **PlannedReview:** same structure. "Still expected" rows have Skipped, a `TextField type="date"` labelled "New expected date" (shrunk label) and Arrives later. The manual Planned item link form uses `TextField select` like above.
- **Errors:** `ErrorAlert` (both the page's and PlannedReview's own). Decisions still go through `run`, which calls `onChanged` and reloads.
- **Small fix on the way:** the lines describing a Transfer or a fulfilment had lost their spaces in the formatting refactor ("From:Current account", "due2026-11-01"); they are template strings now ("From: Current account", "Rent, due 2026-11-01: planned -€950.00").

**Verified:** typecheck, lint (no problems in `features/review`), 154 tests. Ran the frontend in headless Chrome (PC layout, light and dark) with every kind of review item supplied via `reply` (Transfer suggestion, manual match, missing side, fulfilment suggestion, still expected moved from another date, fulfilments, Transfers): all sections render, amounts in `error.main` when negative, the select menu opens. Confirming a Transfer called `transfer_confirm`, then `review_list` again, and the drawer badge went from 5 to 4. A failing decision shows the error in an inline `Alert`.

**Not verified:** the Tauri window. No phone layout: Review isn't one of the `PHONE_VIEWS`. The harness's `transactions_list` returns the same five Transactions for every Account, so the link selects show duplicates and React warns about duplicate keys; that's the fixture, not the page (real Transaction ids are unique).

**Notes for ticket 13:** nothing in Review depends on `styles.css` any more (`card`, `row-item`, `actions`, `grow`, `name`, `muted`, `small`, `compare`, `list`, `form`, `field`, `error` are no longer used here).
