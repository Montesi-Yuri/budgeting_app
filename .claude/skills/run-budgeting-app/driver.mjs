#!/usr/bin/env node
// Drives the real React frontend in headless Chrome with the Tauri backend faked (see SKILL.md).
// Usage (from the repo root):  node .claude/skills/run-budgeting-app/driver.mjs [script.txt]  (or pipe commands on stdin)
// No dependencies: Chrome DevTools Protocol over Node's built-in WebSocket.

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { defaultReplies } from './fixtures.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
// Real casing: a lowercase "c:\" cwd makes Vite bundle React twice (see SKILL.md, Gotchas).
const ROOT = realpathSync.native(resolve(HERE, '../../..'))
const PORT = Number(process.env.HARNESS_PORT ?? 1430)
const APP_URL = `http://localhost:${PORT}/`
const SHOTS = process.env.HARNESS_SHOTS ?? join(tmpdir(), 'budget-run')
const CHROME = process.env.CHROME ?? [
	'C:/Program Files/Google/Chrome/Application/chrome.exe',
	'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
	'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
	'/usr/bin/google-chrome',
	'/usr/bin/chromium',
	'/usr/bin/chromium-browser',
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((p) => existsSync(p))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(...a)

// ---- Vite dev server (started unless something already answers on PORT) ----
let vite = null
async function up(url) {
	try {
		return (await fetch(url)).ok
	} catch {
		return false
	}
}
async function startVite() {
	if (await up(APP_URL)) return log(`vite: reusing ${APP_URL}`)
	// Run vite.js with node directly: one process, so killing it really stops the server (npx leaves an orphan on Windows).
	vite = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] })
	let out = ''
	vite.stdout.on('data', (d) => (out += d))
	vite.stderr.on('data', (d) => (out += d))
	for (let i = 0; i < 60; i++) {
		if (await up(APP_URL)) return log(`vite: started on ${APP_URL}`)
		if (vite.exitCode !== null) throw new Error(`vite exited:\n${out}`)
		await sleep(500)
	}
	throw new Error(`vite did not answer on ${APP_URL}:\n${out}`)
}

// ---- Chrome + CDP ----
let chrome = null
let profile = null
let ws = null
let nextId = 1
const pending = new Map()
const consoleLines = []

async function startChrome() {
	if (!CHROME) throw new Error('No Chrome/Edge found; set CHROME=/path/to/chrome')
	profile = mkdtempSync(join(tmpdir(), 'budget-chrome-'))
	chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' })
	const portFile = join(profile, 'DevToolsActivePort')
	for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100)
	const port = readFileSync(portFile, 'utf8').split('\n')[0]
	let page
	for (let i = 0; i < 50 && !page; i++) {
		page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')
		if (!page) await sleep(100)
	}
	ws = new WebSocket(page.webSocketDebuggerUrl)
	await new Promise((res, rej) => {
		ws.onopen = res
		ws.onerror = rej
	})
	ws.onmessage = ({ data }) => {
		const msg = JSON.parse(data)
		if (msg.id && pending.has(msg.id)) {
			const { res, rej } = pending.get(msg.id)
			pending.delete(msg.id)
			if (msg.error) rej(new Error(msg.error.message))
			else res(msg.result)
		} else if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(msg.params.type)) {
			consoleLines.push(`[${msg.params.type}] ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 400)}`)
		} else if (msg.method === 'Runtime.exceptionThrown') {
			const d = msg.params.exceptionDetails
			consoleLines.push(`[exception] ${(d.exception?.description ?? d.text).slice(0, 400)}`)
		}
	}
	await send('Page.enable')
	await send('Runtime.enable')
}

function send(method, params = {}) {
	const id = nextId++
	ws.send(JSON.stringify({ id, method, params }))
	return new Promise((res, rej) => pending.set(id, { res, rej }))
}

async function evaluate(expression) {
	const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
	if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
	return r.result.value
}

// ---- The fake Tauri backend, injected before the app's scripts on every load ----
let replies = {}
let mockScriptId = null

function mockSource() {
	return `(() => {
	const h = window.__harness = { replies: ${JSON.stringify(replies)}, calls: [], callbacks: new Map(), listeners: [], nextId: 1 };
	window.__TAURI_INTERNALS__ = {
		metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
		transformCallback(cb) { const id = h.nextId++; h.callbacks.set(id, cb); return id },
		unregisterCallback(id) { h.callbacks.delete(id) },
		convertFileSrc: (p) => p,
		async invoke(cmd, args) {
			h.calls.push({ cmd, args });
			if (cmd === 'plugin:event|listen') { h.listeners.push({ event: args.event, handler: args.handler }); return h.listeners.length }
			if (cmd === 'plugin:event|unlisten') return null;
			if (cmd in h.replies) {
				let r = h.replies[cmd];
				// { __byArg: { arg, empty, nonEmpty } }: one reply when that argument is missing or [], another otherwise.
				if (r && r.__byArg) {
					const v = args && args[r.__byArg.arg];
					r = v == null || (Array.isArray(v) && v.length === 0) ? r.__byArg.empty : r.__byArg.nonEmpty;
				}
				if (r && r.__error) throw r.__error;
				return r === undefined ? null : JSON.parse(JSON.stringify(r));
			}
			throw { kind: 'internal', message: '(harness) no reply for ' + cmd };
		},
	};
	window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
	h.emit = (event, payload) => { for (const l of h.listeners) if (l.event === event) h.callbacks.get(l.handler)?.({ event, id: 0, payload }) };
})()`
}

async function installMock() {
	if (mockScriptId) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: mockScriptId })
	mockScriptId = (await send('Page.addScriptToEvaluateOnNewDocument', { source: mockSource() })).identifier
}

// ---- Page helpers (run in the page) ----
const FIND = `
	const norm = (s) => (s ?? '').replace(/\\s+/g, ' ').trim().toLowerCase();
	const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' };
	function findClickable(text) {
		const t = norm(text);
		const els = [...document.querySelectorAll('button, [role=button], [role=tab], [role=option], [role=menuitem], a, summary, label')].filter(visible);
		const label = (el) => norm(el.getAttribute('aria-label')) || norm(el.innerText);
		return els.find((el) => label(el) === t) ?? els.find((el) => label(el).startsWith(t)) ?? els.find((el) => label(el).includes(t));
	}
	function findControl(text) {
		const t = norm(text);
		const controls = [...document.querySelectorAll('input, select, textarea')].filter(visible);
		const byAria = controls.find((c) => norm(c.getAttribute('aria-label')) === t);
		if (byAria) return byAria;
		for (const lab of document.querySelectorAll('label')) {
			const own = norm([...lab.childNodes].filter((n) => !(n instanceof HTMLSelectElement)).map((n) => n.textContent).join(' '));
			if (own === t || own.startsWith(t)) {
				const c = lab.htmlFor ? document.getElementById(lab.htmlFor) : lab.querySelector('input, select, textarea');
				if (c) return c;
			}
		}
		return controls.find((c) => norm(c.placeholder) === t);
	}
`

async function waitForApp() {
	for (let i = 0; i < 60; i++) {
		const ready = await evaluate(`!!document.querySelector('main') && document.readyState === 'complete'`).catch(() => false)
		if (ready) return sleep(600)
		await sleep(250)
	}
	throw new Error('the app did not render a <main> within 15 s (see `logs`)')
}

// ---- Commands ----
const commands = {
	/** open [pc|phone] [light|dark]: (re)load the app with that layout and colour scheme. */
	async open(args) {
		const phone = args.includes('phone')
		const dark = args.includes('dark')
		replies = { ...defaultReplies({ mobile: phone }), ...overrides }
		await installMock()
		await send('Emulation.setDeviceMetricsOverride', phone
			? { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }
			: { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
		await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] })
		await send('Page.navigate', { url: APP_URL })
		await sleep(300)
		await waitForApp()
		return `opened ${phone ? 'phone' : 'pc'} ${dark ? 'dark' : 'light'}`
	},
	/** reload: reload the page (fixtures and `reply` overrides kept). */
	async reload() {
		await installMock()
		await send('Page.reload')
		await sleep(300)
		await waitForApp()
		return 'reloaded'
	},
	/** click <text>: click the visible button/link/tab/option whose label or aria-label matches (exact, prefix, then substring). */
	async click(args) {
		const text = args.join(' ')
		const r = await evaluate(`(() => { ${FIND} const el = findClickable(${JSON.stringify(text)}); if (!el) return null; el.scrollIntoView({ block: 'center' }); el.click(); return el.tagName + ' "' + (el.getAttribute('aria-label') || el.innerText).trim().slice(0, 60) + '"' })()`)
		if (!r) throw new Error(`nothing clickable matches "${text}"`)
		await sleep(400)
		return `clicked ${r}`
	},
	/** fill <label> = <value>: set an input/select/textarea found by label, aria-label or placeholder. Selects match option text. */
	async fill(args) {
		const [label, ...rest] = args.join(' ').split(' = ')
		const value = rest.join(' = ')
		const r = await evaluate(`(() => { ${FIND}
			const el = findControl(${JSON.stringify(label)}); if (!el) return null;
			let v = ${JSON.stringify(value)};
			if (el instanceof HTMLSelectElement) { const o = [...el.options].find((o) => o.value === v || norm(o.text).includes(norm(v))); if (o) v = o.value }
			const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
			el.focus(); Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
			el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
			return el.tagName + '=' + el.value })()`)
		if (!r) throw new Error(`no input labelled "${label}"`)
		await sleep(200)
		return `filled ${r}`
	},
	/** type <text>: type into the focused element (real key input; use for MUI Autocomplete). */
	async type(args) {
		await send('Input.insertText', { text: args.join(' ') })
		await sleep(300)
		return 'typed'
	},
	/** key <Enter|Escape|Tab|ArrowDown|ArrowUp>: press a key in the focused element. */
	async key([name]) {
		const codes = { Enter: 13, Escape: 27, Tab: 9, ArrowDown: 40, ArrowUp: 38, Backspace: 8 }
		for (const type of ['keyDown', 'keyUp']) {
			await send('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: codes[name], ...(name === 'Enter' && type === 'keyDown' ? { text: '\r' } : {}) })
		}
		await sleep(300)
		return `pressed ${name}`
	},
	/** text: the visible text of the page (trimmed to 3000 chars). */
	async text() {
		return (await evaluate('document.body.innerText')).slice(0, 3000)
	},
	/** eval <js>: evaluate an expression in the page and print the JSON result. */
	async eval(args) {
		return JSON.stringify(await evaluate(args.join(' ')), null, 1)
	},
	/** ss <name>: screenshot the viewport to <shots dir>/<name>.png. */
	async ss([name = `shot-${Date.now()}`]) {
		mkdirSync(SHOTS, { recursive: true })
		const { data } = await send('Page.captureScreenshot', { format: 'png' })
		const file = join(SHOTS, `${name}.png`)
		writeFileSync(file, Buffer.from(data, 'base64'))
		return `screenshot ${file}`
	},
	/** reply <cmd> <json>: set the fake reply for a Tauri command (now and on later loads). {"__error":{...}} rejects. */
	async reply([cmd, ...json]) {
		const value = JSON.parse(json.join(' '))
		overrides[cmd] = value
		replies[cmd] = value
		await evaluate(`window.__harness && (window.__harness.replies[${JSON.stringify(cmd)}] = ${JSON.stringify(value)}, true)`)
		await installMock()
		return `reply ${cmd} set`
	},
	/** emit <event> <json>: deliver a Tauri event to the app's listeners, e.g. emit data://changed {"entities":["txn"]}. */
	async emit([event, ...json]) {
		const n = await evaluate(`(() => { const h = window.__harness; const before = h.listeners.filter((l) => l.event === ${JSON.stringify(event)}).length; h.emit(${JSON.stringify(event)}, ${json.join(' ') || 'null'}); return before })()`)
		await sleep(400)
		return `emitted ${event} to ${n} listener(s)`
	},
	/** calls [all]: the Tauri commands the app invoked since the last `calls` (with args); `all` keeps them. */
	async calls([all]) {
		const calls = await evaluate(`(() => { const c = window.__harness.calls; ${all ? '' : 'window.__harness.calls = [];'} return c })()`)
		return calls.filter((c) => !c.cmd.startsWith('plugin:event')).map((c) => `${c.cmd} ${JSON.stringify(c.args ?? {})}`).join('\n') || '(none)'
	},
	/** logs: console errors/warnings and uncaught exceptions since the last `logs`. */
	async logs() {
		const out = consoleLines.splice(0).join('\n')
		return out || '(no errors)'
	},
	/** wait <ms> */
	async wait([ms = '500']) {
		await sleep(Number(ms))
		return `waited ${ms} ms`
	},
	async help() {
		return readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.trim().startsWith('/** ')).map((l) => '  ' + l.trim().slice(4, -3)).join('\n')
	},
}
const overrides = {}

async function shutdown(code = 0) {
	try {
		ws?.close()
	} catch { /* closing anyway */ }
	chrome?.kill()
	vite?.kill()
	await sleep(300)
	if (profile) rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
	process.exit(code)
}

async function run(line) {
	const [cmd, ...args] = line.trim().split(/\s+/)
	if (!cmd || cmd.startsWith('#')) return
	if (cmd === 'quit' || cmd === 'exit') return shutdown(0)
	if (!commands[cmd]) return log(`? unknown command "${cmd}" (try help)`)
	// Keep the raw text after the command (spaces matter for fill/eval/reply).
	const rawArgs = line.trim().slice(cmd.length).trim()
	const parsed = ['fill', 'eval', 'reply', 'emit', 'click', 'type'].includes(cmd) ? rawArgs.split(' ') : args
	try {
		log(`> ${line.trim()}\n${await commands[cmd](parsed)}`)
	} catch (e) {
		log(`> ${line.trim()}\n! ${e.message}`)
	}
}

process.on('SIGINT', () => shutdown(130))
await startVite()
await startChrome()
log(`ready (screenshots go to ${SHOTS}). Commands: open, click, fill, type, key, text, eval, ss, reply, emit, calls, logs, wait, reload, help, quit`)

const script = process.argv[2]
const lines = script ? readFileSync(script, 'utf8').split('\n') : createInterface({ input: process.stdin, terminal: false })
for await (const line of lines) await run(line)
await shutdown(0)
