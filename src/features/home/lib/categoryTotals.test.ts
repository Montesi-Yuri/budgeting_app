import { describe, expect, it } from 'vitest'
import type { Category, CategoryKind, CategoryTotal } from '@/shared/api'
import { categoryTotalsTable, shareLabel, transactionsFilter, uncategorisedNote } from './categoryTotals'

function category(id: string, kind: CategoryKind, parent_id: string | null = null): Category {
	return { id, name: id[0].toUpperCase() + id.slice(1), kind, parent_id, color: null, position: 0 }
}
const total = (category_id: string, kind: CategoryKind, net_minor: number): CategoryTotal => ({ category_id, kind, net_minor })

const CATEGORIES = [
	category('salary', 'income'),
	category('bonus', 'income'),
	category('home', 'expense'),
	category('rent', 'expense', 'home'),
	category('energy', 'expense', 'home'),
	category('food', 'expense'),
	category('groceries', 'expense', 'food'),
	category('gifts', 'expense'),
]

describe('categoryTotalsTable: the Period\'s Income and Expenses by Category', () => {
	it('splits the totals into an Income and an Expenses section by Category kind, with subtotals and Saved', () => {
		const table = categoryTotalsTable(
			[total('salary', 'income', 250_000), total('bonus', 'income', -1_000), total('gifts', 'expense', -3_000)],
			CATEGORIES,
		)
		expect(table.income.label).toBe('Income')
		expect(table.income.rows.map((r) => [r.label, r.amountMinor])).toEqual([['Salary', 250_000], ['Bonus', -1_000]])
		expect(table.income.totalMinor).toBe(249_000)
		expect(table.expenses.label).toBe('Expenses')
		expect(table.expenses.rows.map((r) => [r.label, r.amountMinor])).toEqual([['Gifts', -3_000]])
		expect(table.expenses.totalMinor).toBe(-3_000)
		expect(table.savedMinor).toBe(246_000)
	})

	it('rolls children up into their parent, which expands to them', () => {
		const table = categoryTotalsTable(
			[total('rent', 'expense', -100_000), total('energy', 'expense', -8_000), total('groceries', 'expense', -40_000)],
			CATEGORIES,
		)
		const [home, food] = table.expenses.rows
		expect([home.label, home.amountMinor, home.categoryId]).toEqual(['Home', -108_000, 'home'])
		expect(home.children.map((c) => [c.label, c.amountMinor, c.categoryId])).toEqual([
			['Rent', -100_000, 'rent'],
			['Energy', -8_000, 'energy'],
		])
		expect([food.label, food.amountMinor, food.children.map((c) => c.label)]).toEqual(['Food', -40_000, ['Groceries']])
		expect(table.expenses.totalMinor).toBe(-148_000)
	})

	it('shows Transactions on the parent itself as a "(directly)" child row, which opens the parent', () => {
		const table = categoryTotalsTable([total('home', 'expense', -2_000), total('rent', 'expense', -100_000)], CATEGORIES)
		const [home] = table.expenses.rows
		expect(home.amountMinor).toBe(-102_000)
		expect(home.children.map((c) => [c.label, c.amountMinor, c.categoryId, c.direct])).toEqual([
			['Rent', -100_000, 'rent', false],
			['Home (directly)', -2_000, 'home', true],
		])
	})

	it('has no children when only the parent itself has Transactions', () => {
		const table = categoryTotalsTable([total('home', 'expense', -2_000)], CATEGORIES)
		expect(table.expenses.rows.map((r) => [r.label, r.amountMinor, r.children])).toEqual([['Home', -2_000, []]])
	})

	it('sorts by the largest amount first, by absolute value, within each section and among children', () => {
		const table = categoryTotalsTable(
			[
				total('gifts', 'expense', 50_000), // a Category in credit: Refunds larger than the spending
				total('groceries', 'expense', -20_000),
				total('energy', 'expense', -1_000),
				total('rent', 'expense', -90_000),
			],
			CATEGORIES,
		)
		expect(table.expenses.rows.map((r) => r.label)).toEqual(['Home', 'Gifts', 'Food'])
		expect(table.expenses.rows[0].children.map((r) => r.label)).toEqual(['Rent', 'Energy'])
	})

	it('keeps a Category in credit positive, not clamped, and lets it reduce the Expenses', () => {
		const table = categoryTotalsTable([total('gifts', 'expense', 1_500), total('groceries', 'expense', -5_000)], CATEGORIES)
		expect(table.expenses.rows.map((r) => [r.label, r.amountMinor])).toEqual([['Food', -5_000], ['Gifts', 1_500]])
		expect(table.expenses.totalMinor).toBe(-3_500)
	})

	it('gives each row its share of its section: absolute amount over absolute section total', () => {
		const table = categoryTotalsTable(
			[total('rent', 'expense', -60_000), total('energy', 'expense', -15_000), total('gifts', 'expense', -25_000), total('salary', 'income', 10_000)],
			CATEGORIES,
		)
		const [home, gifts] = table.expenses.rows
		expect([home.share, gifts.share]).toEqual([0.75, 0.25])
		expect(home.children.map((c) => c.share)).toEqual([0.6, 0.15])
		expect(table.income.rows[0].share).toBe(1)
	})

	it('has no share when the section total is zero', () => {
		const table = categoryTotalsTable([total('groceries', 'expense', -1_000), total('gifts', 'expense', 1_000)], CATEGORIES)
		expect(table.expenses.totalMinor).toBe(0)
		expect(table.expenses.rows.map((r) => r.share)).toEqual([null, null])
		expect(table.expenses.rows[0].children.map((r) => r.share)).toEqual([null])
	})

	it('has empty sections, both totalling zero, when there are no totals', () => {
		const table = categoryTotalsTable([], CATEGORIES)
		expect([table.income.rows, table.income.totalMinor, table.expenses.rows, table.expenses.totalMinor, table.savedMinor])
			.toEqual([[], 0, [], 0, 0])
	})

	it('still shows a total whose Category is not in the list, as a top-level row', () => {
		const table = categoryTotalsTable([total('gone', 'expense', -500)], CATEGORIES)
		expect(table.expenses.rows.map((r) => [r.label, r.categoryId, r.amountMinor])).toEqual([['Unknown Category', 'gone', -500]])
	})
})

describe('shareLabel', () => {
	it('shows a whole percentage, or a dash when there is no share', () => {
		expect(shareLabel(0.75, 'en')).toBe('75%')
		expect(shareLabel(0.004, 'en')).toBe('0%')
		expect(shareLabel(1, 'en')).toBe('100%')
		expect(shareLabel(null, 'en')).toBe('—')
	})
})

describe('uncategorisedNote', () => {
	it('says how many Uncategorised Transactions are left out and their total', () => {
		expect(uncategorisedNote(3, '-€120.00')).toBe('3 Uncategorised Transactions (-€120.00) not shown')
		expect(uncategorisedNote(1, '-€5.00')).toBe('1 Uncategorised Transaction (-€5.00) not shown')
		expect(uncategorisedNote(0, '€0.00')).toBeNull()
	})
})

describe('transactionsFilter: the Transactions behind a row', () => {
	const table = categoryTotalsTable([total('home', 'expense', -2_000), total('rent', 'expense', -100_000)], CATEGORIES)
	const [home] = table.expenses.rows

	it('filters a parent row to its Category (which covers its children) and the Period', () => {
		expect(transactionsFilter(home, '2026-11')).toEqual({ text: '', category: { categoryId: 'home' }, period: '2026-11' })
	})
	it('filters a child row to the child', () => {
		expect(transactionsFilter(home.children[0], '2026-11')).toEqual({ text: '', category: { categoryId: 'rent' }, period: '2026-11' })
	})
	it('filters a "(directly)" row to the parent', () => {
		const direct = home.children.find((c) => c.direct)!
		expect(transactionsFilter(direct, '2026-11').category).toEqual({ categoryId: 'home' })
	})
})
