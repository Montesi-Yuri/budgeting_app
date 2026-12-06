import { useCallback, useEffect, useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import ListSubheader from '@mui/material/ListSubheader'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TableSortLabel from '@mui/material/TableSortLabel'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import AddIcon from '@mui/icons-material/Add'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { AccountWithBalance, Category, errorMessage, Transaction, TransactionView, accountsApi, categoriesApi, transactionsApi } from '@/shared/api'
import { ErrorAlert, Money, useConfirm } from '@/shared/ui'
import { localToday, periodLabel, periodOf, shiftPeriod } from '@/shared/lib/periods'
import { categoryChoices, CategorySelect, FLOW_LABEL, transactionFlow } from '@/features/categories'
import {
	ALL_TRANSACTIONS,
	CategoryFilter,
	filterTransactions,
	isFiltered,
	NEWEST_FIRST,
	SortKey,
	sortTransactions,
	TransactionFilter,
	TransactionSort,
} from '../lib/transactionTable'
import TransactionDialog from './TransactionDialog'

/** The Account choice that lists every Account's Transactions together. */
const ALL_ACCOUNTS = 'all-accounts'

// The Account, filters and sort outlive the page (switching tab) until the app restarts.
let remembered: { accountId: string | null, filter: TransactionFilter, sort: TransactionSort } = {
	accountId: null,
	filter: ALL_TRANSACTIONS,
	sort: NEWEST_FIRST,
}

/** Make the Transactions page open on All Accounts with `filter`, the next time it is shown. */
export function showInAllAccounts(filter: TransactionFilter) {
	remembered = { ...remembered, accountId: ALL_ACCOUNTS, filter }
}

/** The Transaction table of one Account or of All Accounts, with sorting, filters and add/edit/delete. */
export default function TransactionsPage({ currency }: { currency: string }) {
	const [accounts, setAccounts] = useState<AccountWithBalance[] | null>(null)
	const [categories, setCategories] = useState<Category[]>([])
	const [accountId, setAccountIdState] = useState<string | null>(remembered.accountId)
	const [transactions, setTransactions] = useState<TransactionView[] | null>(null)
	const [editing, setEditing] = useState<Transaction | 'new' | null>(null)
	const [error, setError] = useState<string | null>(null)
	const [filter, setFilterState] = useState(remembered.filter)
	const [sort, setSortState] = useState(remembered.sort)
	// Rows whose Category was changed in the table stay visible until the filters or the Account change.
	const [kept, setKept] = useState<Set<string>>(new Set())
	// Category changes being saved, shown in the row until the list reloads.
	const [saving, setSaving] = useState<Map<string, string | null>>(new Map())
	const confirm = useConfirm()
	const theme = useTheme()
	// Narrow screens and the phone: no Category or Note column; the Category goes under the description.
	const narrow = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true })

	function setFilter(next: TransactionFilter) {
		remembered = { ...remembered, filter: next }
		setFilterState(next)
		setKept(new Set())
	}
	function setAccountId(next: string) {
		remembered = { ...remembered, accountId: next }
		setAccountIdState(next)
		setKept(new Set())
	}
	function setSort(next: TransactionSort) {
		remembered = { ...remembered, sort: next }
		setSortState(next)
	}

	useEffect(() => {
		Promise.all([accountsApi.list(), categoriesApi.list()]).then(([accs, cats]) => {
			setAccounts(accs)
			setCategories(cats)
			// A remembered Account may have been deleted since: start on the first one instead.
			setAccountIdState((current) =>
				current === ALL_ACCOUNTS || accs.some((a) => a.id === current) ? current : (accs[0]?.id ?? null))
		}, (e) => setError(errorMessage(e)))
	}, [])

	const reload = useCallback(() => {
		if (!accountId) return
		accountsApi.list().then(setAccounts, (e) => setError(errorMessage(e)))
		const list = accountId === ALL_ACCOUNTS ? transactionsApi.listAll() : transactionsApi.list(accountId)
		return list.then(setTransactions, (e) => setError(errorMessage(e)))
	}, [accountId])
	useEffect(() => {
		void reload()
	}, [reload])

	// A remembered Category may have been deleted since (e.g. on another Device): show everything instead.
	const category = filter.category
	const activeFilter = useMemo<TransactionFilter>(
		() => typeof category === 'object' && !categories.some((c) => c.id === category.categoryId)
			? { ...filter, category: 'all' }
			: filter,
		[filter, category, categories],
	)

	const allAccounts = accountId === ALL_ACCOUNTS
	// Sorting by Account only makes sense with the Account column.
	const activeSort = !allAccounts && sort.key === 'account' ? NEWEST_FIRST : sort

	const shown = useMemo(() => {
		if (!transactions) return null
		const matching = new Set(filterTransactions(transactions, activeFilter, categories).map((t) => t.id))
		return sortTransactions(
			transactions.filter((t) => matching.has(t.id) || kept.has(t.id)),
			activeSort,
		)
	}, [transactions, activeFilter, categories, kept, activeSort])

	/** Called from the Edit dialog, which shows the error if it fails. */
	async function remove(t: Transaction) {
		const ok = await confirm({ message: `Delete the Transaction "${t.description}"?`, confirmLabel: 'Delete', destructive: true })
		if (!ok) return
		await transactionsApi.delete(t.id)
		setEditing(null)
		void reload()
	}

	async function setCategory(t: TransactionView, categoryId: string | null) {
		setError(null)
		setSaving((m) => new Map(m).set(t.id, categoryId))
		setKept((k) => new Set(k).add(t.id))
		try {
			await transactionsApi.setCategory(t.id, categoryId)
			await reload()
		} catch (e) {
			setError(errorMessage(e))
		} finally {
			setSaving((m) => {
				const next = new Map(m)
				next.delete(t.id)
				return next
			})
		}
	}

	if (accounts && accounts.length === 0) return <Typography color="textSecondary">Add an Account first.</Typography>
	const account = accounts?.find((a) => a.id === accountId)
	// A new Transaction goes on the shown Account; in All Accounts, on the main Account (the form can change it).
	const newAccountId = account?.id ?? accounts?.find((a) => a.is_main)?.id ?? accounts?.[0]?.id ?? null
	// Tighter cells on a narrow screen, so date, description and amount fit.
	const cell = narrow ? { px: 1 } : {}

	return (
		<Stack spacing={2}>
			{accounts && (
				<Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
					<TextField
						select
						label="Account"
						value={accountId ?? ''}
						onChange={(e) => setAccountId(e.target.value)}
						sx={{ minWidth: 200 }}
					>
						<MenuItem value={ALL_ACCOUNTS}>All Accounts</MenuItem>
						{accounts.map((a) => (
							<MenuItem key={a.id} value={a.id}>
								{a.name}
							</MenuItem>
						))}
					</TextField>
					{account && (
						<Typography variant="subtitle1" component="p" sx={{ fontWeight: 500 }}>
							{'Balance '}
							<Money minor={account.balance_minor} currency={currency} />
						</Typography>
					)}
					{accountId && (
						<Button variant="contained" startIcon={<AddIcon />} sx={{ ml: 'auto' }} onClick={() => setEditing('new')}>
							Add Transaction
						</Button>
					)}
				</Stack>
			)}
			<ErrorAlert message={error} />

			<Filters filter={activeFilter} categories={categories} onChange={setFilter} />

			{editing !== null && accounts && newAccountId && (
				<TransactionDialog
					currency={currency}
					accounts={accounts}
					categories={categories}
					accountId={newAccountId}
					transaction={editing === 'new' ? null : editing}
					onDone={() => {
						setEditing(null)
						void reload()
					}}
					onCancel={() => setEditing(null)}
					onDelete={editing === 'new' ? undefined : () => remove(editing)}
				/>
			)}

			{transactions && transactions.length > 0 && shown && isFiltered(activeFilter) && (
				<Typography variant="body2" color="textSecondary">
					{`${shown.length} of ${transactions.length} Transactions · total `}
					<Money minor={shown.reduce((sum, t) => sum + t.amount_minor, 0)} currency={currency} />
				</Typography>
			)}
			{transactions && transactions.length === 0 && (
				<Typography color="textSecondary">{allAccounts ? 'No Transactions yet.' : 'No Transactions on this Account yet.'}</Typography>
			)}
			{transactions && transactions.length > 0 && shown?.length === 0 && (
				<Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
					<Typography color="textSecondary">No Transactions match these filters.</Typography>
					<Button onClick={() => setFilter(ALL_TRANSACTIONS)}>Clear filters</Button>
				</Stack>
			)}
			{shown && shown.length > 0 && (
				<TableContainer component={Paper} variant="outlined">
					<Table>
						<TableHead>
							<TableRow>
								<SortHeader label="Date" sortKey="date" sort={activeSort} onSort={setSort} sx={cell} />
								<SortHeader label="Description" sortKey="description" sort={activeSort} onSort={setSort} sx={cell} />
								{!narrow && allAccounts && <SortHeader label="Account" sortKey="account" sort={activeSort} onSort={setSort} />}
								{!narrow && <SortHeader label="Category" sortKey="category" sort={activeSort} onSort={setSort} />}
								{!narrow && <TableCell>Note</TableCell>}
								<SortHeader label="Amount" sortKey="amount" sort={activeSort} onSort={setSort} align="right" sx={cell} />
							</TableRow>
						</TableHead>
						<TableBody>
							{shown.map((t) => {
								const refund = transactionFlow(t.category_kind, t.amount_minor) === 'refund'
								const refundChip = refund && <Chip component="span" size="small" label={FLOW_LABEL.refund} sx={{ ml: 0.75 }} />
								const pending = saving.has(t.id)
								return (
									<TableRow
										key={t.id}
										hover
										tabIndex={0}
										aria-label={`Edit ${t.description}`}
										onClick={() => setEditing(t)}
										onKeyDown={(e) => {
											if (e.key === 'Enter' && e.target === e.currentTarget) setEditing(t)
										}}
										sx={{
											'cursor': 'pointer',
											'&:last-child td': { borderBottom: 0 },
											'&:focus-visible': { outline: 'none', bgcolor: 'action.hover', boxShadow: `inset 3px 0 0 ${theme.vars?.palette.primary.main}` },
										}}
									>
										<TableCell sx={{ ...cell, whiteSpace: 'nowrap' }}>{t.date}</TableCell>
										<TableCell sx={cell}>
											{t.description}
											{narrow && (
												<Typography variant="body2" color="textSecondary">
													{t.category_name ?? 'Uncategorised'}
													{allAccounts && ` · ${t.account_name}`}
													{refundChip}
												</Typography>
											)}
										</TableCell>
										{!narrow && allAccounts && <TableCell sx={{ whiteSpace: 'nowrap' }}>{t.account_name}</TableCell>}
										{!narrow && (
											<TableCell>
												<Stack direction="row" sx={{ alignItems: 'center' }}>
													{/* The picker edits in place; the rest of the row opens the dialog. */}
													<Box sx={{ width: 240 }} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
														<CategorySelect
															aria-label={`Category for ${t.description}`}
															categories={categories}
															value={pending ? (saving.get(t.id) ?? null) : t.category_id}
															disabled={pending}
															onChange={(categoryId) => setCategory(t, categoryId)}
														/>
													</Box>
													{refundChip}
												</Stack>
											</TableCell>
										)}
										{!narrow && (
											<TableCell>
												<Typography variant="body2" color="textSecondary">{t.note}</Typography>
											</TableCell>
										)}
										<TableCell align="right" sx={cell}>
											<Money minor={t.amount_minor} currency={currency} />
										</TableCell>
									</TableRow>
								)
							})}
						</TableBody>
					</Table>
				</TableContainer>
			)}
			{account && (
				<Typography variant="body2" color="textSecondary">
					{`The balance is the Opening balance on ${account.opening_date} plus every Transaction after that day.`}
				</Typography>
			)}
		</Stack>
	)
}

/** The Category filter's value for Uncategorised. */
const UNCATEGORISED_VALUE = 'uncategorised'

function Filters({
	filter,
	categories,
	onChange,
}: {
	filter: TransactionFilter
	categories: Category[]
	onChange: (filter: TransactionFilter) => void
}) {
	const categoryValue
		= filter.category === 'all' ? '' : filter.category === 'uncategorised' ? UNCATEGORISED_VALUE : filter.category.categoryId
	const toCategory = (value: string): CategoryFilter =>
		value === '' ? 'all' : value === UNCATEGORISED_VALUE ? 'uncategorised' : { categoryId: value }
	const stepPeriod = (delta: number) =>
		onChange({ ...filter, period: filter.period === null ? periodOf(localToday()) : shiftPeriod(filter.period, delta) })

	return (
		<Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
			<TextField
				type="search"
				label="Search"
				value={filter.text}
				placeholder="Description or note"
				onChange={(e) => onChange({ ...filter, text: e.target.value })}
				sx={{ flex: '1 1 150px' }}
			/>
			<TextField
				select
				label="Category"
				value={categoryValue}
				onChange={(e) => onChange({ ...filter, category: toCategory(e.target.value) })}
				slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
				sx={{ flex: '1 1 150px' }}
			>
				<MenuItem value="">All Categories</MenuItem>
				<MenuItem value={UNCATEGORISED_VALUE}>Uncategorised</MenuItem>
				{/* Select needs its options as direct children, so the groups are flattened into subheaders and items. */}
				{categoryChoices(categories).flatMap((group) => [
					<ListSubheader key={`kind-${group.kind}`}>{group.label}</ListSubheader>,
					...group.options.map((o) => (
						<MenuItem key={o.id} value={o.id}>
							{o.label}
						</MenuItem>
					)),
				])}
			</TextField>
			<Stack direction="row" role="group" aria-label="Period" sx={{ alignItems: 'center' }}>
				<Tooltip title="Previous Period">
					<IconButton aria-label="Previous Period" onClick={() => stepPeriod(-1)}>
						<ChevronLeftIcon />
					</IconButton>
				</Tooltip>
				<Typography sx={{ minWidth: 110, textAlign: 'center' }}>
					{filter.period === null ? 'All Periods' : periodLabel(filter.period)}
				</Typography>
				<Tooltip title="Next Period">
					<IconButton aria-label="Next Period" onClick={() => stepPeriod(1)}>
						<ChevronRightIcon />
					</IconButton>
				</Tooltip>
				{filter.period !== null && <Button onClick={() => onChange({ ...filter, period: null })}>All</Button>}
			</Stack>
		</Stack>
	)
}

function SortHeader({
	label,
	sortKey,
	sort,
	onSort,
	align,
	sx,
}: {
	label: string
	sortKey: SortKey
	sort: TransactionSort
	onSort: (sort: TransactionSort) => void
	align?: 'right'
	sx?: { px?: number }
}) {
	const active = sort.key === sortKey
	// A new column starts with the order you most likely want: newest, A–Z, biggest spend first.
	const first = sortKey === 'date' ? 'desc' : 'asc'
	return (
		<TableCell align={align} sortDirection={active ? sort.dir : false} sx={{ whiteSpace: 'nowrap', ...sx }}>
			<TableSortLabel
				active={active}
				direction={active ? sort.dir : first}
				onClick={() => onSort({ key: sortKey, dir: active ? (sort.dir === 'asc' ? 'desc' : 'asc') : first })}
			>
				{label}
			</TableSortLabel>
		</TableCell>
	)
}
