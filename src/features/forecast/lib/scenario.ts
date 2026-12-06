// Pure helpers for the Scenario: the What-if items the user is trying out on
// the Forecast (CONTEXT.md). No Forecast maths here: the core works out what
// they do; this only keeps the list, builds the request and formats.
import type { CategoryKind, NewPlannedItem, Schedule, WhatIfItem, WhatIfSchedule } from '@/shared/api'
import { parseAmount, toAmountInput } from '@/shared/lib/money'

/** One What-if item in the Scenario, with its on/off switch. */
export type ScenarioItem = {
	/** Only identifies it in the Scenario; never stored. */
	id: string
	enabled: boolean
	item: WhatIfItem
}

export type Scenario = readonly ScenarioItem[]

export function addToScenario(scenario: Scenario, id: string, item: WhatIfItem): Scenario {
	return [...scenario, { id, enabled: true, item }]
}

/** Replace an item after it was edited; its switch stays as it was. */
export function replaceInScenario(scenario: Scenario, id: string, item: WhatIfItem): Scenario {
	return scenario.map((s) => (s.id === id ? { ...s, item } : s))
}

export function switchInScenario(scenario: Scenario, id: string, enabled: boolean): Scenario {
	return scenario.map((s) => (s.id === id ? { ...s, enabled } : s))
}

export function removeFromScenario(scenario: Scenario, id: string): Scenario {
	return scenario.filter((s) => s.id !== id)
}

/** What the Forecast command gets: the enabled items only, in order. */
export function whatIfRequest(scenario: Scenario): WhatIfItem[] {
	return scenario.filter((s) => s.enabled).map((s) => s.item)
}

/**
 * A signed difference in the Currency: "+€150.00", "-€150.00", "€0.00".
 * Negative is shown in red by the caller.
 */
export function formatDifference(minor: number, currency: string, locale?: string): string {
	const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency, signDisplay: 'exceptZero' })
	return formatter.format(toAmountInput(minor, currency) as unknown as number)
}

/** How a What-if item repeats in the form: a Planned item schedule or Once. */
export type Repeat = 'once' | 'monthly' | 'every_n_months' | 'yearly'

/** The What-if item form's fields, as typed. */
export type WhatIfDraft = {
	description: string
	kind: 'income' | 'expense'
	/** As typed, without a sign. */
	amount: string
	accountId: string
	repeat: Repeat
	day: string
	everyMonths: string
	month: string
	startDate: string
	endDate: string
	/** null = the default: spread when less often than monthly. */
	setAside: boolean | null
}

/** The form's fields for `item`, or for a new item (an Expense from today on the main Account). */
export function whatIfDraft(
	item: WhatIfItem | null,
	currency: string,
	defaults: { accountId: string, today: string },
): WhatIfDraft {
	const s = item?.schedule
	const startDay = Number(defaults.today.slice(8, 10))
	return {
		description: item?.description ?? '',
		kind: item && item.amount_minor > 0 ? 'income' : 'expense',
		amount: item ? toAmountInput(Math.abs(item.amount_minor), currency) : '',
		accountId: item?.account_id ?? defaults.accountId,
		repeat: !s ? 'monthly' : s.kind === 'once' ? 'once' : s.kind === 'yearly' ? 'yearly' : s.every_months > 1 ? 'every_n_months' : 'monthly',
		day: String(s && s.kind !== 'once' ? s.day : startDay),
		everyMonths: String(s?.kind === 'monthly' && s.every_months > 1 ? s.every_months : 3),
		month: String(s?.kind === 'yearly' ? s.month : Number(defaults.today.slice(5, 7))),
		startDate: item?.start_date ?? defaults.today,
		endDate: item?.end_date ?? '',
		setAside: item ? item.set_aside : null,
	}
}

/** The schedule the draft describes. */
export function draftSchedule(draft: WhatIfDraft): WhatIfSchedule {
	switch (draft.repeat) {
		case 'once': return { kind: 'once' }
		case 'yearly': return { kind: 'yearly', month: Number(draft.month), day: Number(draft.day) }
		case 'monthly': return { kind: 'monthly', day: Number(draft.day), every_months: 1 }
		case 'every_n_months': return { kind: 'monthly', day: Number(draft.day), every_months: Number(draft.everyMonths) }
	}
}

/** Whether a schedule may be spread as Set-asides: less often than monthly, and not Once. */
export function spreadable(schedule: WhatIfSchedule): boolean {
	return schedule.kind === 'yearly' || (schedule.kind === 'monthly' && schedule.every_months > 1)
}

/** Whether the draft is spread: the user's choice, or the default (yes when allowed). */
export function draftSpread(draft: WhatIfDraft): boolean {
	return spreadable(draftSchedule(draft)) && (draft.setAside ?? true)
}

/**
 * The What-if item the draft describes, or why it can't be one. Only the
 * amount is checked here (it has to be parsed); the core checks the rest
 * (dates, Account, zero, Set-asides) when the Forecast is asked for.
 */
export function whatIfFromDraft(
	draft: WhatIfDraft,
	currency: string,
): { ok: true, item: WhatIfItem } | { ok: false, error: string } {
	const parsed = parseAmount(draft.amount, currency)
	if (!parsed.ok) return { ok: false, error: `Amount: ${parsed.error}` }
	const size = Math.abs(parsed.minor)
	const schedule = draftSchedule(draft)
	return {
		ok: true,
		item: {
			description: draft.description.trim(),
			amount_minor: draft.kind === 'income' ? size : -size,
			account_id: draft.accountId,
			start_date: draft.startDate,
			schedule,
			// Once happens on its start date: an end means nothing.
			end_date: schedule.kind === 'once' ? null : draft.endDate || null,
			set_aside: draftSpread(draft),
		},
	}
}

/** "Once on 2027-07-10"; otherwise the Planned item label from `scheduleLabel`. */
export function whatIfScheduleLabel(
	item: WhatIfItem,
	scheduleLabel: (schedule: Schedule) => string,
): string {
	return item.schedule.kind === 'once' ? `Once on ${item.start_date}` : scheduleLabel(item.schedule)
}

/** Income or Expense: a What-if item has no Category, so its sign says which. */
export function whatIfKind(item: WhatIfItem): CategoryKind {
	return item.amount_minor > 0 ? 'income' : 'expense'
}

/**
 * The Planned item a What-if item becomes ("Make it a Planned item"). Every
 * field carries over except the Category, which is left empty for the user
 * to pick (of the kind `whatIfKind` says). Planned items have no Once: it
 * becomes a monthly item on its day that starts and ends on that date, so it
 * happens exactly once and isn't spread.
 */
export function plannedFromWhatIf(item: WhatIfItem): NewPlannedItem {
	const base = {
		account_id: item.account_id,
		category_id: '',
		description: item.description,
		amount_minor: item.amount_minor,
		start_date: item.start_date,
	}
	if (item.schedule.kind === 'once') {
		return {
			...base,
			schedule: { kind: 'monthly', day: Number(item.start_date.slice(8, 10)), every_months: 1 },
			end_date: item.start_date,
			set_aside: false,
		}
	}
	return { ...base, schedule: item.schedule, end_date: item.end_date, set_aside: item.set_aside }
}
