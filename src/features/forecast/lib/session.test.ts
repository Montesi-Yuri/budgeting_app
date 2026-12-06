import { afterEach, describe, expect, it } from 'vitest'
import type { WhatIfItem } from '@/shared/api'
import {
	addWhatIfItem,
	getForecastSession,
	removeWhatIfItem,
	replaceWhatIfItem,
	resetForecastSession,
	switchWhatIfItem,
	updateForecastSession,
} from './session'

const lease: WhatIfItem = {
	description: 'Car lease',
	amount_minor: -30000,
	account_id: 'main',
	start_date: '2026-12-01',
	schedule: { kind: 'monthly', day: 1, every_months: 1 },
	end_date: null,
	set_aside: false,
}

describe('the Forecast session', () => {
	afterEach(resetForecastSession)

	it('starts with a horizon of 12 Periods', () => {
		expect(getForecastSession().horizon).toBe(12)
	})

	it('keeps the horizon the user picked (it lives outside the page)', () => {
		updateForecastSession({ horizon: 36 })
		expect(getForecastSession().horizon).toBe(36)
	})

	it('gives a new object on each change, so React sees it', () => {
		const before = getForecastSession()
		updateForecastSession({ horizon: 6 })
		expect(getForecastSession()).not.toBe(before)
		expect(before.horizon).toBe(12)
	})

	it('starts with an empty Scenario', () => {
		expect(getForecastSession().scenario).toEqual([])
	})

	it('keeps the Scenario: add, switch off, edit and remove an item', () => {
		const id = addWhatIfItem(lease)
		const other = addWhatIfItem({ ...lease, description: 'Gym' })
		expect(other).not.toBe(id)
		switchWhatIfItem(id, false)
		replaceWhatIfItem(id, { ...lease, amount_minor: -35000 })
		expect(getForecastSession().scenario[0]).toEqual({ id, enabled: false, item: { ...lease, amount_minor: -35000 } })
		removeWhatIfItem(id)
		expect(getForecastSession().scenario.map((s) => s.id)).toEqual([other])
		// The horizon is untouched.
		expect(getForecastSession().horizon).toBe(12)
	})
})
