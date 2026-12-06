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
	{ id: 'cat-bakery', name: 'Bakery', kind: 'expense', parent_id: 'cat-groceries', color: null, position: 0 },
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

// A Forecast like `forecast_get` returns for `horizon` Periods after the current one (the reply is the same whatever
// horizon the UI asks for; use `reply forecast_get` with `forecastReply(36)` to see another one). It runs to the
// end of the horizon or of the year, whichever is later; in December the year is the next one.
// With `scenario`, it also carries a made-up Forecast with the Scenario (a 300 Expense every month from the next
// Period on, plus 600 Income once in the current one), whatever What-if items the UI sent: the harness doesn't do
// the core's maths, it only shows how the page draws a reply.
export function forecastReply(horizon = 12, { scenario = false } = {}) {
	const ym = (y, m) => `${y}-${pad(m)}`
	const last = (y, m) => `${ym(y, m)}-${pad(new Date(y, m, 0).getDate())}`
	const index = today.getFullYear() * 12 + today.getMonth()
	const yearEnd = (today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear()) * 12 + 11
	const horizonEnd = index + horizon
	let net = 698895
	let main = 182345
	const months = []
	const points = {}
	for (let i = index; i <= Math.max(horizonEnd, yearEnd); i++) {
		const [y, m] = [Math.floor(i / 12), (i % 12) + 1]
		// Salary (Income) and rent every month; insurance in June; a holiday in August.
		const income = 320000
		const planned = income - 95000 - (m === 6 ? 60000 : 0) - (m === 8 ? 240000 : 0)
		const everyday = i === index ? 31000 : 52000
		net += planned - everyday
		main += planned - everyday
		months.push({
			period: ym(y, m),
			planned_minor: planned,
			everyday_minor: everyday,
			income_minor: income,
			expenses_minor: planned - income - everyday,
			net_position_minor: net,
			main_account_minor: main,
		})
		const point = { date: last(y, m), net_position_minor: net, main_account_minor: main }
		if (i === index) points.end_of_period = point
		if (i === yearEnd) points.end_of_year = point
		if (i === horizonEnd) points.end_of_horizon = point
	}
	return {
		today: { date: day(today.getDate()), net_position_minor: 698895, main_account_minor: 182345 },
		...points,
		main_account_name: 'Current account',
		months,
		everyday: [
			{ category_id: 'cat-groceries', name: 'Groceries', source: 'budget', per_period_minor: 40000, left_this_period_minor: 25000 },
			{ category_id: 'cat-eating', name: 'Eating out', source: 'average', per_period_minor: 12000, left_this_period_minor: 6000 },
		],
		complete_periods: 3,
		low_confidence: false,
		scenario: null,
		...(scenario ? { scenario: scenarioReply(months, points, today) } : {}),
	}
}

function scenarioReply(months, points, todayDate) {
	let added = 0
	const withMonths = months.map((m, i) => {
		const whatIf = i === 0 ? 60000 : -30000
		added += whatIf
		return {
			period: m.period,
			what_if_minor: whatIf,
			spendable_change_minor: whatIf,
			income_minor: m.income_minor + Math.max(whatIf, 0),
			expenses_minor: m.expenses_minor + Math.min(whatIf, 0),
			net_position_minor: m.net_position_minor + added,
			main_account_minor: m.main_account_minor + added,
		}
	})
	const at = (point) => {
		const m = withMonths.find((w) => point.date.startsWith(w.period))
		return { date: point.date, net_position_minor: m.net_position_minor, main_account_minor: m.main_account_minor }
	}
	return {
		today: { date: day(todayDate.getDate()), net_position_minor: 698895, main_account_minor: 182345 },
		end_of_period: at(points.end_of_period),
		end_of_year: at(points.end_of_year),
		end_of_horizon: at(points.end_of_horizon),
		months: withMonths,
		spendable_minor: 150232,
		spendable_with_scenario_minor: 210232,
	}
}

const plannedItems = [
	{ id: 'pi-salary', account_id: 'acc-main', category_id: 'cat-salary', description: 'Salary', amount_minor: 320000, schedule: { kind: 'monthly', day: 27, every_months: 1 }, start_date: '2026-01-01', end_date: null, set_aside: false },
	{ id: 'pi-insurance', account_id: 'acc-main', category_id: 'cat-rent', description: 'Home insurance', amount_minor: -60000, schedule: { kind: 'yearly', month: 6, day: 15 }, start_date: '2026-01-01', end_date: null, set_aside: true },
]

export function defaultReplies({ mobile }) {
	return {
		app_info: { device_id: 'dev-harness', schema_version: 1, platform: mobile ? 'android' : 'windows', mobile },
		currency_get: 'EUR',
		accounts_list: accounts,
		categories_list: categories,
		transactions_list: transactions,
		// All Accounts: the Current account's Transactions plus a Bakery one on the Credit card.
		transactions_list_all: [
			{ ...txn('t6', 8, -1300, 'Bakery', 'cat-bakery'), account_id: 'acc-cc', account_name: 'Credit card' },
			...transactions,
		].sort((a, b) => b.date.localeCompare(a.date)),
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
		// The Home summary: Transactions on Groceries itself and on its child Bakery, so the row expands.
		period_summary_get: {
			period,
			first_day: day(1),
			last_day: day(lastDay),
			income_minor: 320000,
			expenses_minor: -102470,
			saved_minor: 217530,
			categories: [
				{ category_id: 'cat-salary', kind: 'income', net_minor: 320000 },
				{ category_id: 'cat-rent', kind: 'expense', net_minor: -95000 },
				{ category_id: 'cat-groceries', kind: 'expense', net_minor: -4320 },
				{ category_id: 'cat-bakery', kind: 'expense', net_minor: -1300 },
				{ category_id: 'cat-eating', kind: 'expense', net_minor: -1850 },
			],
			uncategorised_count: 1,
			uncategorised_minor: -1299,
		},
		savings_progress_get: { period, target_minor: 50000, transferred_minor: 20000 },
		savings_target_get: 50000,
		planned_period_get: { period, occurrences: [], set_asides: [], covered_by_set_asides_minor: 0 },
		planned_items_list: plannedItems,
		// Static: the harness doesn't store what was sent (check it with `calls`).
		planned_item_create: { ...plannedItems[0], id: 'pi-new', description: 'Created by harness' },
		planned_item_update: plannedItems[0],
		peers_list: [],
		// With What-if items in the request, the reply carries the made-up Scenario.
		forecast_get: { __byArg: { arg: 'whatIf', empty: forecastReply(12), nonEmpty: forecastReply(12, { scenario: true }) } },
		transaction_create: { ...txn('t-new', today.getDate(), -1250, 'Created by harness', null) },
	}
}
