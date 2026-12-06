// What the Forecast page remembers while the app is open: the horizon and
// the Scenario. It lives in this module, outside React, so it survives
// moving between pages, and it is gone when the app closes. It is never a
// setting: nothing here is stored, synced or backed up.
import { useSyncExternalStore } from 'react'
import type { WhatIfItem } from '@/shared/api'
import { DEFAULT_HORIZON, Horizon } from './forecast'
import { addToScenario, removeFromScenario, replaceInScenario, Scenario, switchInScenario } from './scenario'

export type ForecastSession = {
	horizon: Horizon
	/** The What-if items being tried out, each with its on/off switch. */
	scenario: Scenario
}

export const INITIAL_SESSION: ForecastSession = { horizon: DEFAULT_HORIZON, scenario: [] }

let session = INITIAL_SESSION
let lastId = 0
const listeners = new Set<() => void>()

export function getForecastSession(): ForecastSession {
	return session
}

/** Replace some of the session's fields; the Forecast page re-renders. */
export function updateForecastSession(change: Partial<ForecastSession>) {
	session = { ...session, ...change }
	for (const listener of listeners) listener()
}

/** Back to how the app starts (for tests). */
export function resetForecastSession() {
	updateForecastSession(INITIAL_SESSION)
}

/** Add a What-if item to the Scenario, switched on. Returns its id. */
export function addWhatIfItem(item: WhatIfItem): string {
	lastId += 1
	const id = `what-if-${lastId}`
	updateForecastSession({ scenario: addToScenario(session.scenario, id, item) })
	return id
}

/** Replace the What-if item `id` after an edit (its switch stays as it was). */
export function replaceWhatIfItem(id: string, item: WhatIfItem) {
	updateForecastSession({ scenario: replaceInScenario(session.scenario, id, item) })
}

export function switchWhatIfItem(id: string, enabled: boolean) {
	updateForecastSession({ scenario: switchInScenario(session.scenario, id, enabled) })
}

/** Take the What-if item `id` out of the Scenario. */
export function removeWhatIfItem(id: string) {
	updateForecastSession({ scenario: removeFromScenario(session.scenario, id) })
}

function subscribe(listener: () => void) {
	listeners.add(listener)
	return () => {
		listeners.delete(listener)
	}
}

/** The session, re-rendering when it changes. */
export function useForecastSession(): ForecastSession {
	return useSyncExternalStore(subscribe, getForecastSession)
}
