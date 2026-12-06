// Pure helpers for showing the Forecast (no I/O).
import type { Forecast } from '@/shared/api'
import { periodLabel } from '@/shared/lib/periods'

/** Complete Periods of history below which the Forecast is low confidence. */
export const HISTORY_PERIODS = 3

/**
 * Bar lengths (0-100) for the month-by-month Net position: the largest
 * amount, by size, is a full bar. A negative Net position is marked so it
 * can be drawn in the negative colour. A non-zero amount is never shorter
 * than 1%, so it stays visible.
 */
export function netBars(amounts: number[]): { percent: number, negative: boolean }[] {
	const largest = Math.max(0, ...amounts.map(Math.abs))
	return amounts.map((amount) => {
		const percent = largest === 0 ? 0 : Math.round((Math.abs(amount) / largest) * 100)
		return { percent: amount !== 0 ? Math.max(1, percent) : 0, negative: amount < 0 }
	})
}

/** Why the Forecast is low confidence, or null when it isn't. */
export function confidenceText(completePeriods: number): string | null {
	if (completePeriods >= HISTORY_PERIODS) return null
	if (completePeriods === 0) return 'Low confidence: no complete Period of history yet.'
	const periods = completePeriods === 1 ? '1 complete Period' : `${completePeriods} complete Periods`
	return `Low confidence: only ${periods} of history.`
}

/** The horizons the user can pick, in Periods after the current one. */
export const HORIZONS = [6, 12, 24, 36] as const

export type Horizon = (typeof HORIZONS)[number]

/** The horizon when the app starts. */
export const DEFAULT_HORIZON: Horizon = 12

/** "1 Period ahead", "12 Periods ahead". */
export function horizonText(horizon: number): string {
	return `${horizon} ${horizon === 1 ? 'Period' : 'Periods'} ahead`
}

/**
 * The labels of the projected points: "End of November 2026", "End of 2026"
 * and, for the horizon, "End of November 2027" (the picker above says how
 * many Periods ahead that is).
 */
export function pointLabels(
	forecast: Pick<Forecast, 'end_of_period' | 'end_of_year' | 'end_of_horizon'>,
	locale?: string,
): { endOfPeriod: string, endOfYear: string, endOfHorizon: string } {
	const endOf = (date: string) => `End of ${periodLabel(date.slice(0, 7), locale)}`
	return {
		endOfPeriod: endOf(forecast.end_of_period.date),
		endOfYear: `End of ${forecast.end_of_year.date.slice(0, 4)}`,
		endOfHorizon: endOf(forecast.end_of_horizon.date),
	}
}
