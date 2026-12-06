import { describe, expect, it } from 'vitest'
import type { WhatIfItem } from '@/shared/api'
import {
	addToScenario,
	draftSpread,
	formatDifference,
	plannedFromWhatIf,
	removeFromScenario,
	replaceInScenario,
	switchInScenario,
	whatIfDraft,
	whatIfFromDraft,
	whatIfKind,
	whatIfRequest,
	whatIfScheduleLabel,
} from './scenario'

const lease: WhatIfItem = {
	description: 'Car lease',
	amount_minor: -30000,
	account_id: 'main',
	start_date: '2026-12-01',
	schedule: { kind: 'monthly', day: 1, every_months: 1 },
	end_date: null,
	set_aside: false,
}

const holiday: WhatIfItem = {
	description: 'Holiday',
	amount_minor: -240000,
	account_id: 'main',
	start_date: '2027-07-10',
	schedule: { kind: 'once' },
	end_date: null,
	set_aside: false,
}

describe('the Scenario list', () => {
	it('adds items switched on, in order', () => {
		const scenario = addToScenario(addToScenario([], 'a', lease), 'b', holiday)
		expect(scenario).toEqual([
			{ id: 'a', enabled: true, item: lease },
			{ id: 'b', enabled: true, item: holiday },
		])
	})

	it('switches, replaces and removes one item, leaving the others', () => {
		const scenario = addToScenario(addToScenario([], 'a', lease), 'b', holiday)
		const off = switchInScenario(scenario, 'a', false)
		expect(off.map((s) => s.enabled)).toEqual([false, true])
		const edited = replaceInScenario(off, 'a', { ...lease, amount_minor: -35000 })
		expect(edited[0]).toEqual({ id: 'a', enabled: false, item: { ...lease, amount_minor: -35000 } })
		expect(removeFromScenario(edited, 'a')).toEqual([{ id: 'b', enabled: true, item: holiday }])
	})
})

describe('whatIfRequest builds the Forecast request from the Scenario', () => {
	it('sends only the enabled items', () => {
		const scenario = switchInScenario(addToScenario(addToScenario([], 'a', lease), 'b', holiday), 'a', false)
		expect(whatIfRequest(scenario)).toEqual([holiday])
	})

	it('sends nothing for an empty Scenario or one with every item off', () => {
		expect(whatIfRequest([])).toEqual([])
		expect(whatIfRequest(switchInScenario(addToScenario([], 'a', lease), 'a', false))).toEqual([])
	})
})

describe('formatDifference', () => {
	it('signs the difference', () => {
		expect(formatDifference(15000, 'EUR', 'en')).toBe('+€150.00')
		expect(formatDifference(-15000, 'EUR', 'en')).toBe('-€150.00')
		expect(formatDifference(0, 'EUR', 'en')).toBe('€0.00')
	})
})

describe('the What-if item form', () => {
	const defaults = { accountId: 'main', today: '2026-12-01' }

	it('starts as a monthly Expense from today on the main Account', () => {
		const draft = whatIfDraft(null, 'EUR', defaults)
		expect(draft).toMatchObject({ kind: 'expense', accountId: 'main', repeat: 'monthly', day: '1', startDate: '2026-12-01', setAside: null })
	})

	it('builds a signed item: an Expense negative, Income positive', () => {
		const draft = { ...whatIfDraft(null, 'EUR', defaults), description: ' Car lease ', amount: '300' }
		expect(whatIfFromDraft(draft, 'EUR')).toEqual({ ok: true, item: lease })
		const income = whatIfFromDraft({ ...draft, kind: 'income', amount: '-300' }, 'EUR')
		expect(income.ok && income.item.amount_minor).toBe(30000)
	})

	it('reports an amount it cannot read', () => {
		const draft = { ...whatIfDraft(null, 'EUR', defaults), amount: 'lots' }
		expect(whatIfFromDraft(draft, 'EUR')).toEqual({ ok: false, error: 'Amount: Enter an amount such as 1250.50' })
	})

	it('spreads a yearly item by default, never a monthly or Once item', () => {
		const draft = { ...whatIfDraft(null, 'EUR', defaults), amount: '600', repeat: 'yearly' as const, month: '6' }
		expect(draftSpread(draft)).toBe(true)
		expect(draftSpread({ ...draft, setAside: false })).toBe(false)
		expect(draftSpread({ ...draft, repeat: 'monthly' })).toBe(false)
		expect(draftSpread({ ...draft, repeat: 'once', setAside: true })).toBe(false)
		const built = whatIfFromDraft(draft, 'EUR')
		expect(built.ok && built.item.schedule).toEqual({ kind: 'yearly', month: 6, day: 1 })
		expect(built.ok && built.item.set_aside).toBe(true)
	})

	it('drops the end date of a Once item', () => {
		const draft = { ...whatIfDraft(holiday, 'EUR', defaults), endDate: '2027-08-01' }
		expect(draft.repeat).toBe('once')
		expect(whatIfFromDraft(draft, 'EUR')).toEqual({ ok: true, item: holiday })
	})

	it('round-trips an item through the form', () => {
		const quarterly: WhatIfItem = {
			...lease,
			amount_minor: 50000,
			schedule: { kind: 'monthly', day: 15, every_months: 3 },
			end_date: '2027-12-31',
			set_aside: false,
		}
		expect(whatIfFromDraft(whatIfDraft(quarterly, 'EUR', defaults), 'EUR')).toEqual({ ok: true, item: quarterly })
	})
})

describe('whatIfScheduleLabel', () => {
	it('says when a Once item happens, and otherwise uses the Planned item label', () => {
		expect(whatIfScheduleLabel(holiday, () => 'x')).toBe('Once on 2027-07-10')
		expect(whatIfScheduleLabel(lease, (s) => `${s.kind}`)).toBe('monthly')
	})
})

describe('plannedFromWhatIf: the Planned item a What-if item becomes', () => {
	it('carries a monthly item over field by field, with the Category left to pick', () => {
		const ending: WhatIfItem = { ...lease, account_id: 'savings', end_date: '2029-11-30' }
		expect(plannedFromWhatIf(ending)).toEqual({
			account_id: 'savings',
			category_id: '',
			description: 'Car lease',
			amount_minor: -30000,
			schedule: { kind: 'monthly', day: 1, every_months: 1 },
			start_date: '2026-12-01',
			end_date: '2029-11-30',
			set_aside: false,
		})
		expect(whatIfKind(ending)).toBe('expense')
	})

	it('keeps a yearly item spread as Set-asides spread, and an Income positive', () => {
		const bonus: WhatIfItem = {
			description: 'Bonus',
			amount_minor: 120000,
			account_id: 'main',
			start_date: '2027-01-01',
			schedule: { kind: 'yearly', month: 3, day: 15 },
			end_date: null,
			set_aside: true,
		}
		expect(plannedFromWhatIf(bonus)).toEqual({
			account_id: 'main',
			category_id: '',
			description: 'Bonus',
			amount_minor: 120000,
			schedule: { kind: 'yearly', month: 3, day: 15 },
			start_date: '2027-01-01',
			end_date: null,
			set_aside: true,
		})
		expect(plannedFromWhatIf({ ...bonus, set_aside: false }).set_aside).toBe(false)
		expect(whatIfKind(bonus)).toBe('income')
	})

	it('turns a Once item into a monthly item on its day that starts and ends on its date', () => {
		expect(plannedFromWhatIf(holiday)).toEqual({
			account_id: 'main',
			category_id: '',
			description: 'Holiday',
			amount_minor: -240000,
			schedule: { kind: 'monthly', day: 10, every_months: 1 },
			start_date: '2027-07-10',
			end_date: '2027-07-10',
			set_aside: false,
		})
	})
})
