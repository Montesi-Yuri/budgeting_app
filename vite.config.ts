import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Settings recommended for Tauri: a fixed port the Rust side points at,
// and no watching of the Rust sources.
const host = process.env.TAURI_DEV_HOST

// The project folder with its real casing. On Windows a shell opened as "c:\..." (VS Code does this) makes Vite
// see the app's files under "c:" but packages' own imports under "C:", so React got bundled twice and MUI's
// hooks failed ("Invalid hook call"). Resolving everything from the real path keeps one copy.
const root = realpathSync.native(dirname(fileURLToPath(import.meta.url)))

export default defineConfig({
	plugins: [react()],
	root,
	resolve: { alias: { '@': join(root, 'src') } },
	clearScreen: false,
	server: {
		port: 1420,
		strictPort: true,
		host: host || false,
		hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
		watch: { ignored: ['**/src-tauri/**', '**/core/**', '**/target/**'] },
	},
	test: {
		include: ['src/**/*.test.ts'],
	},
})
