// Pure helpers for showing the Forecast (no I/O).
import type { Forecast, ScenarioForecast } from '@/shared/api'
import { periodLabel, periodOf } from '@/shared/lib/periods'

/** Complete Periods of history below which the Forecast is low confidence. */
export const HISTORY_PERIODS = 3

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

/** The labels of the projected points: "End of November 2026" and "End of 2026". */
export function pointLabels(
	forecast: Pick<Forecast, 'end_of_period' | 'end_of_year'>,
	locale?: string,
): { endOfPeriod: string, endOfYear: string } {
	return {
		endOfPeriod: `End of ${periodLabel(periodOf(forecast.end_of_period.date), locale)}`,
		endOfYear: `End of ${forecast.end_of_year.date.slice(0, 4)}`,
	}
}

/**
 * The months from today to the end of the horizon: the Forecast's months run
 * to the end of the horizon or of the year, whichever is later, so later
 * Periods are dropped.
 */
export function withinHorizon<T extends { period: string }>(months: T[], endOfHorizon: string): T[] {
	const last = periodOf(endOfHorizon)
	return months.filter((m) => m.period <= last)
}

type IncomeExpenses = { income_minor: number, expenses_minor: number }

/** Income, Expenses and Expected saved over a span of Periods. */
export type Totals = IncomeExpenses & { expected_saved_minor: number }

/** Expected saved: projected Income plus Expenses (the change in the Net position). */
export function expectedSaved(month: IncomeExpenses): number {
	return month.income_minor + month.expenses_minor
}

/** Income, Expenses and Expected saved added up over some months. */
export function totals(months: IncomeExpenses[]): Totals {
	const sum: IncomeExpenses = {
		income_minor: months.reduce((s, m) => s + m.income_minor, 0),
		expenses_minor: months.reduce((s, m) => s + m.expenses_minor, 0),
	}
	return { ...sum, expected_saved_minor: expectedSaved(sum) }
}

/** A monthly table row's Period: the first one is partial, as only what is expected after today counts. */
export function monthLabel(period: string, first: boolean, locale?: string): string {
	return first ? `${periodLabel(period, locale)} (rest)` : periodLabel(period, locale)
}

/** "From today to 30 November 2027": the span the results cover. */
export function horizonCaption(endOfHorizon: string, locale?: string): string {
	const [year, month, day] = endOfHorizon.split('-').map(Number)
	const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' })
		.format(new Date(year, month - 1, day))
	return `From today to ${date}`
}

export type ResultRow = {
	period: string
	label: string
	/** The Forecast's Expected saved. */
	expected_saved_minor: number
	what_if_minor: number
	/** Expected saved with the Scenario. */
	expected_saved_with_minor: number
	net_with_minor: number
}

export type ScenarioResults = {
	caption: string
	/** Income, Expenses and Expected saved with the Scenario: the donut. */
	withScenario: Totals
	/** The Forecast's Expected saved, without the Scenario. */
	expected_saved_minor: number
	/** The What-if items' total. */
	what_if_minor: number
	spendable: { without_minor: number, with_minor: number, change_minor: number }
	rows: ResultRow[]
}

/**
 * What the results show with the Scenario, from today to the end of the
 * horizon: the donut's totals, the breakdown and one table row per Period.
 * The Scenario's months match the Forecast's one for one.
 */
export function scenarioResults(
	forecast: Pick<Forecast, 'months' | 'end_of_horizon'>,
	scenario: ScenarioForecast,
	locale?: string,
): ScenarioResults {
	const end = forecast.end_of_horizon.date
	const months = withinHorizon(forecast.months, end)
	const withMonths = withinHorizon(scenario.months, end)
	return {
		caption: horizonCaption(end, locale),
		withScenario: totals(withMonths),
		expected_saved_minor: totals(months).expected_saved_minor,
		what_if_minor: withMonths.reduce((sum, m) => sum + m.what_if_minor, 0),
		spendable: {
			without_minor: scenario.spendable_minor,
			with_minor: scenario.spendable_with_scenario_minor,
			change_minor: scenario.spendable_with_scenario_minor - scenario.spendable_minor,
		},
		rows: months.map((m, i) => ({
			period: m.period,
			label: monthLabel(m.period, i === 0, locale),
			expected_saved_minor: expectedSaved(m),
			what_if_minor: withMonths[i].what_if_minor,
			expected_saved_with_minor: expectedSaved(withMonths[i]),
			net_with_minor: withMonths[i].net_position_minor,
		})),
	}
}
