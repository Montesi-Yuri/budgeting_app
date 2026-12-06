// The PC Home's table of Category totals (pure, no I/O).
import type { Category, CategoryKind, CategoryTotal } from '@/shared/api'
import type { TransactionFilter } from '@/features/transactions'

export type CategoryTotalsRow = {
	/** Unique in the table. */
	key: string
	/** The Category the row opens; the parent itself for a "(directly)" row. */
	categoryId: string
	label: string
	/** Signed: spending negative, an expense Category in credit positive. */
	amountMinor: number
	/** The absolute amount over the section total's absolute amount; null when that total is 0. */
	share: number | null
	/** A "<Parent> (directly)" row: the Transactions on the parent itself. */
	direct: boolean
	/** A parent's rows, largest first; empty for a child or a Category with no children in the Period. */
	children: CategoryTotalsRow[]
}

export type CategoryTotalsSection = { kind: CategoryKind, label: string, rows: CategoryTotalsRow[], totalMinor: number }

export type CategoryTotalsTable = { income: CategoryTotalsSection, expenses: CategoryTotalsSection, savedMinor: number }

const byLargest = (a: CategoryTotalsRow, b: CategoryTotalsRow) =>
	Math.abs(b.amountMinor) - Math.abs(a.amountMinor) || a.label.localeCompare(b.label)

function section(kind: CategoryKind, label: string, totals: CategoryTotal[], categories: Map<string, Category>): CategoryTotalsSection {
	const ofKind = totals.filter((t) => t.kind === kind)
	const totalMinor = ofKind.reduce((sum, t) => sum + t.net_minor, 0)
	const share = (minor: number) => (totalMinor === 0 ? null : Math.abs(minor) / Math.abs(totalMinor))
	const nameOf = (id: string) => categories.get(id)?.name ?? 'Unknown Category'

	// Group by top-level Category: a child whose parent is unknown stands on its own.
	const groups = new Map<string, { own: number | null, children: CategoryTotal[] }>()
	for (const t of ofKind) {
		const parentId = categories.get(t.category_id)?.parent_id
		const rootId = parentId && categories.has(parentId) ? parentId : t.category_id
		const group = groups.get(rootId) ?? { own: null, children: [] }
		if (rootId === t.category_id) group.own = t.net_minor
		else group.children.push(t)
		groups.set(rootId, group)
	}

	const row = (categoryId: string, label: string, amountMinor: number, direct = false): CategoryTotalsRow => ({
		key: `${kind}-${categoryId}${direct ? '-direct' : ''}`,
		categoryId,
		label,
		amountMinor,
		share: share(amountMinor),
		direct,
		children: [],
	})
	const rows = [...groups].map(([rootId, group]) => {
		const children = group.children.map((c) => row(c.category_id, nameOf(c.category_id), c.net_minor))
		if (children.length > 0 && group.own !== null) children.push(row(rootId, `${nameOf(rootId)} (directly)`, group.own, true))
		const amountMinor = (group.own ?? 0) + group.children.reduce((sum, c) => sum + c.net_minor, 0)
		return { ...row(rootId, nameOf(rootId), amountMinor), children: children.sort(byLargest) }
	})
	return { kind, label, rows: rows.sort(byLargest), totalMinor }
}

/**
 * The Period's Category totals as an Income and an Expenses section (by Category kind, not by sign). Each
 * row is a top-level Category with its children's totals rolled in; Saved is Income + Expenses.
 */
export function categoryTotalsTable(totals: CategoryTotal[], categories: Category[]): CategoryTotalsTable {
	const byId = new Map(categories.map((c) => [c.id, c]))
	const income = section('income', 'Income', totals, byId)
	const expenses = section('expense', 'Expenses', totals, byId)
	return { income, expenses, savedMinor: income.totalMinor + expenses.totalMinor }
}

/** A row's share as a whole percentage ("75%"), or "—" when there is none. */
export function shareLabel(share: number | null, locale?: string): string {
	if (share === null) return '—'
	return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(share)
}

/** "3 Uncategorised Transactions (−€120.00) not shown", or null when there are none. */
export function uncategorisedNote(count: number, amount: string): string | null {
	if (count === 0) return null
	return `${count} Uncategorised Transaction${count === 1 ? '' : 's'} (${amount}) not shown`
}

/** The Transactions page filter for a row's Transactions in `period`: its Category with its children. */
export function transactionsFilter(row: CategoryTotalsRow, period: string): TransactionFilter {
	return { text: '', category: { categoryId: row.categoryId }, period }
}
