import { describe, expect, it } from 'vitest'
import { confidenceText, DEFAULT_HORIZON, HORIZONS, horizonText, netBars, pointLabels } from './forecast'

describe('netBars scales the month-by-month Net position', () => {
	it('makes the largest amount a full bar and the others relative to it', () => {
		expect(netBars([40000, 20000, 10000])).toEqual([
			{ percent: 100, negative: false },
			{ percent: 50, negative: false },
			{ percent: 25, negative: false },
		])
	})

	it('measures a negative Net position by its size and marks it', () => {
		expect(netBars([10000, -20000])).toEqual([
			{ percent: 50, negative: false },
			{ percent: 100, negative: true },
		])
	})

	it('shows no bars when everything is zero', () => {
		expect(netBars([0, 0])).toEqual([
			{ percent: 0, negative: false },
			{ percent: 0, negative: false },
		])
	})

	it('keeps a tiny amount visible', () => {
		expect(netBars([100000, 10])[1].percent).toBe(1)
	})
})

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

	it('labels the end of the Period, of the year and of the horizon', () => {
		const labels = pointLabels(
			{ end_of_period: at('2026-11-30'), end_of_year: at('2026-12-31'), end_of_horizon: at('2027-11-30') },
			'en-GB',
		)
		expect(labels).toEqual({
			endOfPeriod: 'End of November 2026',
			endOfYear: 'End of 2026',
			endOfHorizon: 'End of November 2027',
		})
	})

	it('in December, names the next year for the end of the year', () => {
		const labels = pointLabels(
			{ end_of_period: at('2026-12-31'), end_of_year: at('2027-12-31'), end_of_horizon: at('2027-06-30') },
			'en-GB',
		)
		expect(labels.endOfYear).toBe('End of 2027')
		expect(labels.endOfHorizon).toBe('End of June 2027')
	})
})
