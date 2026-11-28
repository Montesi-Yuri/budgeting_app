// Fake replies for the Tauri commands, keyed by command name (see src/shared/api/*.ts for the shapes).
// A command with no reply here rejects with "(harness) no reply for <cmd>", which the page shows as an error.
// Override one at runtime with the driver's `reply <cmd> <json>`; reply {"__error": {...}} to make it fail.

const today = new Date()
const pad = (n) => String(n).padStart(2, '0')
const period = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`
const day = (d) => `${period}-${pad(d)}`
const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()

const accounts = [
	{ id: 'acc-main', name: 'Current account', kind: 'current', opening_minor: 150000, opening_date: '2026-01-01', is_main: true, balance_minor: 182345 },
	{ id: 'acc-sav', name: 'Savings', kind: 'savings', opening_minor: 500000, opening_date: '2026-01-01', is_main: false, balance_minor: 540000 },
	{ id: 'acc-cc', name: 'Credit card', kind: 'credit_card', opening_minor: 0, opening_date: '2026-01-01', is_main: false, balance_minor: -23450 },
]

const categories = [
	{ id: 'cat-groceries', name: 'Groceries', kind: 'expense', parent_id: null, color: null, position: 0 },
	{ id: 'cat-eating', name: 'Eating out', kind: 'expense', parent_id: null, color: null, position: 1 },
	{ id: 'cat-rent', name: 'Rent', kind: 'expense', parent_id: null, color: null, position: 2 },
	{ id: 'cat-salary', name: 'Salary', kind: 'income', parent_id: null, color: null, position: 0 },
]

const txn = (id, d, amount, description, categoryId) => {
	const cat = categories.find((c) => c.id === categoryId)
	return {
		id,
		account_id: 'acc-main',
		date: day(d),
		amount_minor: amount,
		description,
		category_id: categoryId ?? null,
		note: null,
		source: 'manual',
		import_id: null,
		fingerprint: null,
		balance_after_minor: null,
		category_source: categoryId ? 'user' : null,
		account_name: 'Current account',
		category_name: cat?.name ?? null,
		category_kind: cat?.kind ?? null,
	}
}

const transactions = [
	txn('t1', 1, 320000, 'Salary', 'cat-salary'),
	txn('t2', 2, -95000, 'Rent', 'cat-rent'),
	txn('t3', 5, -4320, 'Supermarket', 'cat-groceries'),
	txn('t4', 7, -1850, 'Pizza', 'cat-eating'),
	txn('t5', 9, -1299, 'Card payment 4711', null),
]

export function defaultReplies({ mobile }) {
	return {
		app_info: { device_id: 'dev-harness', schema_version: 1, platform: mobile ? 'android' : 'windows', mobile },
		currency_get: 'EUR',
		accounts_list: accounts,
		categories_list: categories,
		transactions_list: transactions,
		transactions_uncategorised: transactions.filter((t) => !t.category_id),
		review_list: { items: [], pending_count: 3 },
		spendable_get: {
			period,
			first_day: day(1),
			last_day: day(lastDay),
			income_minor: 320000,
			expenses_minor: -102469,
			uncategorised_minor: -1299,
			expected_income_minor: 0,
			expected_expenses_minor: -6000,
			set_asides_minor: -10000,
			covered_by_set_asides_minor: 0,
			savings_target_minor: 50000,
			spendable_minor: 150232,
			weekly: { week_first_day: day(1), week_last_day: day(7), days_left_in_period: 10, days_left_in_week: 3, amount_minor: 35000 },
		},
		savings_progress_get: { period, target_minor: 50000, transferred_minor: 20000 },
		savings_target_get: 50000,
		planned_period_get: { period, occurrences: [], set_asides: [], covered_by_set_asides_minor: 0 },
		planned_items_list: [],
		peers_list: [],
		transaction_create: { ...txn('t-new', today.getDate(), -1250, 'Created by harness', null) },
	}
}
