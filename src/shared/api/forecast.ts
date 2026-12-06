import { invoke } from '@tauri-apps/api/core'
import type { Schedule } from './planned'

/** Projected balances on one day. */
export type ForecastPoint = {
	date: string
	/** All Accounts, credit card debt negative. */
	net_position_minor: number
	/** Null when no Account is marked as main. */
	main_account_minor: number | null
}

/**
 * One Period of the Forecast, from the current one to the end of the horizon
 * or the end of the year, whichever is later.
 */
export type ForecastMonth = {
	period: string
	/** Expected Planned item occurrences after today, signed. */
	planned_minor: number
	/** Estimated everyday spending after today (positive). */
	everyday_minor: number
	/** Projected Income after today: Planned items in income Categories (usually positive). */
	income_minor: number
	/**
	 * Projected Expenses after today: Planned items in expense Categories (a
	 * positive one is a Refund) less the everyday estimate (usually negative).
	 * `income_minor + expenses_minor` is the Period's Expected saved, the change
	 * in the Net position.
	 */
	expenses_minor: number
	net_position_minor: number
	main_account_minor: number | null
}

export type EverydayEstimate = {
	/** Null for the Uncategorised Transactions. */
	category_id: string | null
	name: string
	source: 'budget' | 'average'
	per_period_minor: number
	left_this_period_minor: number
}

/** When a What-if item happens: a Planned item schedule, or once on its start date. */
export type WhatIfSchedule = Schedule | { kind: 'once' }

/**
 * An Income or Expense tried out in the Forecast, never stored. It has no
 * Category, so the sign says Income (positive) or Expense (negative).
 */
export type WhatIfItem = {
	description: string
	/** Signed, as it would appear on the Account. */
	amount_minor: number
	account_id: string
	/** YYYY-MM-DD, not before today. For Once, the day it happens. */
	start_date: string
	schedule: WhatIfSchedule
	/** YYYY-MM-DD, the last day it can occur; null = no end. Not used by Once. */
	end_date: string | null
	/** Spread as Set-asides: only less often than monthly, never Once. */
	set_aside: boolean
}

/** One Period of the Forecast with the Scenario, matching `Forecast.months`. */
export type ScenarioMonth = {
	period: string
	/** The Scenario's occurrences after today, signed, on their due dates. */
	what_if_minor: number
	/** Its occurrences that aren't spread, plus its Set-asides for the Period. */
	spendable_change_minor: number
	/** The Forecast's Income plus the Scenario's positive occurrences. */
	income_minor: number
	/**
	 * The Forecast's Expenses plus the Scenario's negative occurrences.
	 * `income_minor + expenses_minor` is the change in the Net position with the Scenario.
	 */
	expenses_minor: number
	net_position_minor: number
	main_account_minor: number | null
}

/** The Forecast with the Scenario applied: the same points and Periods. */
export type ScenarioForecast = {
	today: ForecastPoint
	end_of_period: ForecastPoint
	end_of_year: ForecastPoint
	end_of_horizon: ForecastPoint
	months: ScenarioMonth[]
	/** The current Period's Spendable without and with the Scenario. */
	spendable_minor: number
	spendable_with_scenario_minor: number
}

export type Forecast = {
	today: ForecastPoint
	end_of_period: ForecastPoint
	/** 31 December of today's year, or of the next year in December. */
	end_of_year: ForecastPoint
	/** The last day of the horizon's last Period. */
	end_of_horizon: ForecastPoint
	main_account_name: string | null
	months: ForecastMonth[]
	everyday: EverydayEstimate[]
	complete_periods: number
	low_confidence: boolean
	/** Null when no What-if item was sent. */
	scenario: ScenarioForecast | null
}

export const forecastApi = {
	/**
	 * `today` is the local date (YYYY-MM-DD); `horizon` is the number of
	 * Periods after the current one, 1 to 36 (the core rejects others);
	 * `whatIf` is the Scenario's enabled What-if items (the core checks
	 * them). Read-only: nothing is stored.
	 */
	get: (today: string, horizon: number, whatIf: WhatIfItem[] = []) =>
		invoke<Forecast>('forecast_get', { today, horizon, whatIf }),
}
