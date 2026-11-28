# 13: Remove styles.css and every className

**What to build:** Finish the migration: no global CSS beyond `CssBaseline`, per [the spec](../spec.md).

**Blocked by:** 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12

**Status:** ready-for-agent

- [ ] Delete `src/app/styles.css` and its import in `main.tsx`
- [ ] `grep -rn "className" src` finds nothing (apart from what MUI or `PairingQr` truly need, explained in a comment)
- [ ] No native `<button>`, `<input>`, `<select>`, `<table>`, `<dialog>`, `<progress>` or `window.confirm` left in `src`
- [ ] README mentions MUI in the frontend stack, if it describes the stack
- [ ] Verification per the spec, every view, both layouts, light and dark
