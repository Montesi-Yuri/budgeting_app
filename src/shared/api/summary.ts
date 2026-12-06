import { invoke } from '@tauri-apps/api/core'
import type { CategoryKind } from './categories'

/** The signed sum of one Category's Transactions: spending negative, Refunds positive. */
export type CategoryTotal = { category_id: string, kind: CategoryKind, net_minor: number }

/** Where the money went in a Period (YYYY-MM), from its actual Transactions on all Accounts. */
export type PeriodSummary = {
	period: string
	first_day: string
	last_day: string
	income_minor: number
	/** Negative, reduced by Refunds (positive when Refunds are larger). */
	expenses_minor: number
	/** Income + Expenses; negative when more was spent than came in. */
	saved_minor: number
	/** Per Category with Transactions in the Period; children are not rolled up into their parents. */
	categories: CategoryTotal[]
	/** The Uncategorised Transactions, left out of everything above. */
	uncategorised_count: number
	uncategorised_minor: number
}

export const summaryApi = {
	/** Read-only. */
	periodSummaryGet: (period: string) => invoke<PeriodSummary>('period_summary_get', { period }),
}
