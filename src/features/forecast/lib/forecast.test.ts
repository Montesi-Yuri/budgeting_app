import { describe, expect, it } from 'vitest'
import type { ForecastMonth, ForecastPoint, ScenarioForecast, ScenarioMonth } from '@/shared/api'
import {
	confidenceText,
	DEFAULT_HORIZON,
	expectedSaved,
	HORIZONS,
	horizonCaption,
	horizonText,
	monthLabel,
	pointLabels,
	scenarioResults,
	totals,
	withinHorizon,
} from './forecast'

describe('confidenceText says how much history the Forecast is based on', () => {
	it.each([
		[0, 'Low confidence: no complete Period of history yet.'],
		[1, 'Low confidence: only 1 complete Period of history.'],
		[2, 'Low confidence: only 2 complete Periods of history.'],
	])('%i complete Periods', (n, text) => {
		expect(confidenceText(n)).toBe(text)
	})

	it('says nothing with 3 or more complete Periods', () => {
		expect(confidenceText(3)).toBeNull()
		expect(confidenceText(12)).toBeNull()
	})
})

describe('the horizon', () => {
	it('offers 6, 12, 24 and 36 Periods and starts at 12', () => {
		expect(HORIZONS).toEqual([6, 12, 24, 36])
		expect(DEFAULT_HORIZON).toBe(12)
	})

	it('counts Periods ahead', () => {
		expect(horizonText(12)).toBe('12 Periods ahead')
		expect(horizonText(1)).toBe('1 Period ahead')
	})
})

describe('pointLabels names the projected points', () => {
	const at = (date: string) => ({ date, net_position_minor: 0, main_account_minor: null })

	it('labels the end of the Period and of the year', () => {
		const labels = pointLabels({ end_of_period: at('2026-11-30'), end_of_year: at('2026-12-31') }, 'en-GB')
		expect(labels).toEqual({ endOfPeriod: 'End of November 2026', endOfYear: 'End of 2026' })
	})

	it('in December, names the next year for the end of the year', () => {
		const labels = pointLabels({ end_of_period: at('2026-12-31'), end_of_year: at('2027-12-31') }, 'en-GB')
		expect(labels.endOfYear).toBe('End of 2027')
	})
})

const point = (date: string, net = 0): ForecastPoint => ({ date, net_position_minor: net, main_account_minor: null })

/** A Forecast month with only what the results use. */
const month = (period: string, income: number, expenses: number, net: number): ForecastMonth => ({
	period,
	planned_minor: 0,
	everyday_minor: 0,
	income_minor: income,
	expenses_minor: expenses,
	net_position_minor: net,
	main_account_minor: null,
})

const scenarioMonth = (period: string, whatIf: number, income: number, expenses: number, net: number): ScenarioMonth => ({
	period,
	what_if_minor: whatIf,
	spendable_change_minor: whatIf,
	income_minor: income,
	expenses_minor: expenses,
	net_position_minor: net,
	main_account_minor: null,
})

describe('withinHorizon keeps the Periods from today to the end of the horizon', () => {
	const months = ['2026-12', '2027-01', '2027-02', '2027-03'].map((p) => ({ period: p }))

	it('drops the Periods after the one the horizon ends in', () => {
		expect(withinHorizon(months, '2027-01-31').map((m) => m.period)).toEqual(['2026-12', '2027-01'])
	})

	it('keeps them all when the horizon ends in the last one', () => {
		expect(withinHorizon(months, '2027-03-31')).toHaveLength(4)
	})
})

describe('expectedSaved and totals', () => {
	it('a Period\'s Expected saved is its Income plus its Expenses', () => {
		expect(expectedSaved({ income_minor: 320000, expenses_minor: -250000 })).toBe(70000)
	})

	it('adds up Income, Expenses and Expected saved over the months', () => {
		expect(totals([
			{ income_minor: 320000, expenses_minor: -250000 },
			{ income_minor: 100000, expenses_minor: -300000 },
		])).toEqual({ income_minor: 420000, expenses_minor: -550000, expected_saved_minor: -130000 })
	})

	it('is all zero with no months', () => {
		expect(totals([])).toEqual({ income_minor: 0, expenses_minor: 0, expected_saved_minor: 0 })
	})
})

describe('monthLabel names a row of the monthly table', () => {
	it('marks the first Period as partial: only the rest of it counts', () => {
		expect(monthLabel('2026-12', true, 'en-GB')).toBe('December 2026 (rest)')
	})

	it('names later Periods plainly', () => {
		expect(monthLabel('2027-01', false, 'en-GB')).toBe('January 2027')
	})
})

describe('horizonCaption says what the results cover', () => {
	it('runs from today to the last day of the horizon', () => {
		expect(horizonCaption('2027-06-30', 'en-GB')).toBe('From today to 30 June 2027')
	})
})

describe('scenarioResults: the donut, breakdown and table with the Scenario', () => {
	// Today is in December 2026; the horizon ends in February 2027, but the
	// months run to the end of next year (cut here to March).
	const forecast = {
		end_of_horizon: point('2027-02-28'),
		months: [
			month('2026-12', 0, -20000, 980000),
			month('2027-01', 320000, -250000, 1050000),
			month('2027-02', 320000, -250000, 1120000),
			month('2027-03', 320000, -250000, 1190000),
		],
	}
	const scenario: ScenarioForecast = {
		today: point('2026-12-06'),
		end_of_period: point('2026-12-31'),
		end_of_year: point('2027-12-31'),
		end_of_horizon: point('2027-02-28'),
		months: [
			scenarioMonth('2026-12', 60000, 60000, -20000, 1040000),
			scenarioMonth('2027-01', -30000, 320000, -280000, 1080000),
			scenarioMonth('2027-02', -30000, 320000, -280000, 1120000),
			scenarioMonth('2027-03', -30000, 320000, -280000, 1160000),
		],
		spendable_minor: 150000,
		spendable_with_scenario_minor: 210000,
	}
	const results = scenarioResults(forecast, scenario, 'en-GB')

	it('totals Income and Expenses with the Scenario up to the end of the horizon only', () => {
		expect(results.withScenario).toEqual({ income_minor: 700000, expenses_minor: -580000, expected_saved_minor: 120000 })
	})

	it('goes from the Forecast\'s Expected saved, through the What-if items, to the Expected saved with them', () => {
		expect(results.expected_saved_minor).toBe(120000)
		expect(results.what_if_minor).toBe(0)
		expect(results.withScenario.expected_saved_minor).toBe(results.expected_saved_minor + results.what_if_minor)
	})

	it('carries the Spendable this Period without and with the Scenario, and the difference', () => {
		expect(results.spendable).toEqual({ without_minor: 150000, with_minor: 210000, change_minor: 60000 })
	})

	it('has one table row per Period of the horizon, the first one partial', () => {
		expect(results.rows).toEqual([
			{ period: '2026-12', label: 'December 2026 (rest)', expected_saved_minor: -20000, what_if_minor: 60000, expected_saved_with_minor: 40000, net_with_minor: 1040000 },
			{ period: '2027-01', label: 'January 2027', expected_saved_minor: 70000, what_if_minor: -30000, expected_saved_with_minor: 40000, net_with_minor: 1080000 },
			{ period: '2027-02', label: 'February 2027', expected_saved_minor: 70000, what_if_minor: -30000, expected_saved_with_minor: 40000, net_with_minor: 1120000 },
		])
	})

	it('captions the span it covers', () => {
		expect(results.caption).toBe('From today to 28 February 2027')
	})
})
