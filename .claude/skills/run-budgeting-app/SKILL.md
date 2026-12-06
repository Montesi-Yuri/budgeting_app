---
name: run-budgeting-app
description: Run, launch, drive and screenshot the budgeting app's React frontend (PC and phone layouts, light and dark) in headless Chrome with the Tauri backend faked. Use to see a UI change working, click through views, fill forms, check which Tauri commands the UI invokes, or take screenshots.
---

# Run the budgeting app (frontend)

The app is Tauri + React. This skill drives the **real React frontend** (Vite dev server) in headless Chrome, with the Tauri backend replaced by a fake IPC layer serving fixture data. It covers everything in `src/`: layouts, navigation, forms, what the UI sends to the backend, and how it reacts to replies, errors and Sync events. It does **not** run the Rust core, native dialogs or the QR scanner.

All paths are relative to the repo root. The driver is `.claude/skills/run-budgeting-app/driver.mjs`. It has no dependencies (it uses the Chrome DevTools Protocol over Node's built-in `WebSocket`). It starts Vite on port 1430 (not 1420, so it doesn't clash with `tauri dev`), launches headless Chrome, and reads commands one per line.

## Prerequisites

- Node 22+ (verified on v22.12.0) and `npm install` done.
- Chrome or Edge installed. The driver looks in the usual Windows, Linux and macOS locations; otherwise set `CHROME=/path/to/chrome`.

## Run (agent path)

Pipe commands to the driver. It exits on `quit` or at the end of input, stopping Vite and Chrome:

```bash
node .claude/skills/run-budgeting-app/driver.mjs <<'EOF'
open pc light
ss pc-home-light
click Accounts
text
open phone dark
fill Amount (EUR) = 12.50
fill Description = Bakery
click Add
calls
ss phone-after-add
logs
quit
EOF
```

You can also put the commands in a file: `node .claude/skills/run-budgeting-app/driver.mjs script.txt`. Screenshots go to `$TMP/budget-run/<name>.png` (override with `HARNESS_SHOTS`). **Look at them** with the Read tool.

Commands (`help` prints this list):

| Command | What it does |
|---|---|
| `open [pc\|phone] [light\|dark]` | (Re)load the app. `pc` = 1280×800 desktop shell; `phone` = 390×844 with `app_info.mobile = true` (bottom navigation, phone Home). |
| `click <text>` | Click the visible button, link, tab or option whose label or `aria-label` matches: exact match first, then prefix, then substring. Navigation is just `click Accounts`. |
| `fill <label> = <value>` | Set an input, select or textarea found by its label, `aria-label` or placeholder. For a select, `<value>` can be option text (`fill Currency = CHF`). |
| `type <text>` / `key <Enter\|Escape\|Tab\|ArrowDown\|ArrowUp>` | Real keyboard input into the focused element (for MUI `Autocomplete`). |
| `text` | The page's visible text: the quickest way to see what's on screen. |
| `eval <js>` | Evaluate an expression in the page and print the result as JSON. |
| `ss <name>` | Screenshot the viewport. |
| `calls [all]` | The Tauri commands the UI invoked, with their arguments, since the last `calls`. |
| `reply <cmd> <json>` | Set a fake reply now and for later loads. `{"__error":{"kind":"internal","message":"..."}}` makes it reject. |
| `emit <event> <json>` | Fire a Tauri event, e.g. `emit data://changed {"entities":["txn"],"origin":"sync"}`, to simulate a Sync. |
| `logs` | Console errors, warnings and uncaught exceptions since the last `logs`. |
| `wait <ms>`, `reload`, `quit` | |

Verified recipes:

- **First launch (Welcome screen):** `reply currency_get null`, then `open pc light`.
- **Error state:** `reply accounts_list {"__error":{"kind":"internal","message":"disk on fire"}}`, then `open pc dark` and `click Accounts`. The page shows "disk on fire".

## Fixture data

`.claude/skills/run-budgeting-app/fixtures.mjs` holds the default replies: 3 Accounts, 4 Categories, 5 Transactions in the current month, Spendable, 3 items to review, an empty plan and peer list, 2 Planned items (a monthly Salary and a yearly Home insurance spread as Set-asides; `planned_item_create` / `planned_item_update` reply with a static item, so check what was sent with `calls`), and a Forecast for 12 Periods ahead (`forecastReply(horizon)` builds one for another horizon; the default reply doesn't change with the horizon the UI asks for). When the request carries What-if items (`whatIf` not empty), the `forecast_get` reply also has a made-up `scenario` (the same whatever items were sent: the harness doesn't do the core's maths). A reply of the form `{"__byArg":{"arg":"whatIf","empty":<reply>,"nonEmpty":<reply>}}` picks one of two replies by whether that argument is missing/`[]`; e.g. make only Scenario requests fail with `reply forecast_get {"__byArg":{"arg":"whatIf","empty":null,"nonEmpty":{"__error":{"kind":"invalid","message":"..."}}}}` (with `null`, a Forecast-only request then shows "Loading…"). A command with no reply rejects with `(harness) no reply for <cmd>`, and the page shows that as its error. When a view needs a new command, add it there (shapes are in `src/shared/api/*.ts`) or use `reply` for one run.

## Run (human path)

The real desktop app is started through Tauri (see the README). This skill has not verified that path, and it opens a native window an agent can't drive.

## Test

```bash
npm run typecheck && npm run lint && npm test
```

## Gotchas

- **Drive letter casing breaks React.** If the shell's working directory is `c:\...` (VS Code opens it like that), Vite saw the app's files under `c:` and packages' imports under `C:`, and bundled React twice. MUI then fails with "Invalid hook call", in both the dev server and `vite build`. `vite.config.ts` now sets `root` from `realpathSync.native`, and the driver does the same. Keep it that way.
- **`npx vite` leaves an orphan on Windows.** Stopping the `npx` wrapper doesn't stop the `node` server underneath. The port stays busy and later runs silently reuse the stale server. The driver runs `node node_modules/vite/bin/vite.js` directly and kills it on exit. If something already answers on port 1430, the driver **reuses** it.
- **The plain `chrome --headless --screenshot` CLI is not enough.** Chrome enforces a minimum window width of about 500px, so a 390px phone shot is a crop of a wider layout. The driver uses CDP device-metrics emulation instead.
- **The app follows the OS colour scheme.** On a PC in dark mode, a "light" screenshot comes out dark unless the scheme is forced. `open` always sets `prefers-color-scheme` explicitly.
- **React StrictMode doubles everything.** In dev, every load shows each command twice in `calls`, and `emit` reaches twice as many listeners. That's expected, not a bug.
- **`fill` can't set an MUI `TextField select`** (it isn't an input). Open it with `eval`, dispatching a `mousedown` on its `[role=combobox]` element (`el.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}))`), then `click <option>`; `wait 500` before a screenshot while the menu fades in. `Autocomplete` pickers (Category, Currency) take `click` on the field, then `type` and `key Enter`.
- **`click` can't toggle an MUI `Switch` or `Checkbox`** (the clickable element is a hidden `input`). Use `eval (document.querySelector('input[aria-label="Include Car lease"]').click(), true)`; the Forecast's Scenario switches are labelled "Include <description>".
- **`click` takes the first match.** It tries an exact match, then a prefix, then a substring. `click Add` hits "Add" rather than "Add Account" because exact matches win. If you get the wrong element, use the full label (check it with `text`).

## Troubleshooting

- **"Invalid hook call" / `Cannot read properties of null (reading 'useMemo')` in `logs`, blank page:** React is bundled twice. Check that `vite.config.ts` still sets `root` from `realpathSync.native`, and that no stale Vite from an older config is answering on port 1430 (see the next entry).
- **The page shows old code, or the driver says `vite: reusing` when you didn't expect it:** stop whatever listens on the port (PowerShell):
  `Get-NetTCPConnection -State Listen -LocalPort 1430 | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Stop-Process -Id $_ }`
- **`! nothing clickable matches "X"` or `! no input labelled "X"`:** run `text` to see the real labels. Unmigrated forms label inputs with `<label><span>Text</span><input/></label>`; MUI fields use their `label`.
- **The page shows `(harness) no reply for <cmd>`:** that command has no fixture. Add it to `fixtures.mjs` or use `reply <cmd> <json>`.
