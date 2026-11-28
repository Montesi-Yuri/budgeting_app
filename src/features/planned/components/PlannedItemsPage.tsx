import { useCallback, useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import ListSubheader from '@mui/material/ListSubheader'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import EventBusyIcon from '@mui/icons-material/EventBusy'
import { AccountWithBalance, Category, errorMessage, NewPlannedItem, PlannedItem, plannedApi, Schedule, accountsApi, categoriesApi } from '@/shared/api'
import { parseAmount, toAmountInput } from '@/shared/lib/money'
import { localToday } from '@/shared/lib/periods'
import { useAction } from '@/shared/hooks'
import { ErrorAlert, Money, useConfirm } from '@/shared/ui'
import { categoryChoices } from '@/features/categories'
import { lessOftenThanMonthly, scheduleLabel, signedAmount } from '../lib/planned'

type Editing = { item: PlannedItem | null } | null

/** Planned items: Income or Expenses expected on a schedule. */
export default function PlannedItemsPage({ currency }: { currency: string }) {
	const [items, setItems] = useState<PlannedItem[] | null>(null)
	const [accounts, setAccounts] = useState<AccountWithBalance[]>([])
	const [categories, setCategories] = useState<Category[]>([])
	const [editing, setEditing] = useState<Editing>(null)
	const [error, setError] = useState<string | null>(null)
	const confirm = useConfirm()

	const reload = useCallback(() => {
		Promise.all([plannedApi.list(), accountsApi.list(), categoriesApi.list()]).then(([i, a, c]) => {
			setItems(i)
			setAccounts(a)
			setCategories(c)
		}, (e) => setError(errorMessage(e)))
	}, [])
	useEffect(reload, [reload])

	const run = useAction(reload, setError)

	const today = localToday()
	const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? 'Deleted Account'
	const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? 'Deleted Category'

	async function end(item: PlannedItem) {
		const ok = await confirm({
			message: `End "${item.description}"? Today is the last day it can occur.`,
			confirmLabel: 'End',
			destructive: true,
		})
		if (ok) run(() => plannedApi.end(item.id, today))
	}

	async function remove(item: PlannedItem) {
		const ok = await confirm({
			message: `Delete "${item.description}"? To keep its past occurrences, end it instead.`,
			confirmLabel: 'Delete',
			destructive: true,
		})
		if (ok) run(() => plannedApi.delete(item.id))
	}

	const canAdd = accounts.length > 0 && categories.length > 0

	return (
		<Stack spacing={2}>
			<Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'flex-start' } }}>
				<Typography variant="body2" color="textSecondary" sx={{ flexGrow: 1 }}>
					Income or Expenses you expect on a schedule, such as salary every month or insurance once a year. Their expected
					occurrences count in Spendable. Items that occur less often than monthly are spread as Set-asides: their yearly
					total divided by 12 is set aside from every Period instead.
				</Typography>
				{editing === null && (
					<Button
						variant="contained"
						onClick={() => setEditing({ item: null })}
						disabled={!canAdd}
						sx={{ flexShrink: 0, alignSelf: { xs: 'flex-start', sm: 'auto' } }}
					>
						Add Planned item
					</Button>
				)}
			</Stack>
			<ErrorAlert message={error} />

			{editing && (
				<PlannedItemForm
					currency={currency}
					accounts={accounts}
					categories={categories}
					item={editing.item}
					onSubmit={async (fields) => {
						const ok = await run(() =>
							editing.item
								? plannedApi.update({ ...fields, id: editing.item.id, set_aside: fields.set_aside ?? false })
								: plannedApi.create(fields))
						if (ok) setEditing(null)
					}}
					onCancel={() => setEditing(null)}
				/>
			)}

			{items && items.length === 0 && !editing && (
				<Typography color="textSecondary">
					{canAdd ? 'No Planned items yet.' : 'Add an Account and a Category first, then you can plan Income and Expenses.'}
				</Typography>
			)}

			{items && items.length > 0 && (
				<Paper variant="outlined">
					<List disablePadding>
						{items.map((item, index) => {
							const ended = item.end_date !== null && item.end_date < today
							const until = item.end_date && !ended ? ` to ${item.end_date}` : ''
							return (
								<ListItem key={item.id} divider={index < items.length - 1} sx={{ gap: 1.5, flexWrap: 'wrap' }}>
									<ListItemText
										sx={{ flex: '1 1 14rem', minWidth: 0 }}
										primary={(
											<Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
												<Box component="span" sx={{ fontWeight: 500 }}>{item.description}</Box>
												{item.set_aside && <Chip label="Set-aside" size="small" variant="outlined" />}
												{ended && <Chip label={`Ended ${item.end_date}`} size="small" variant="outlined" />}
											</Stack>
										)}
										secondary={[
											scheduleLabel(item.schedule),
											categoryName(item.category_id),
											accountName(item.account_id),
											`from ${item.start_date}${until}`,
										].join(' · ')}
									/>
									<Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', ml: 'auto' }}>
										<Money minor={item.amount_minor} currency={currency} />
										<Tooltip title="Edit">
											<IconButton aria-label={`Edit ${item.description}`} onClick={() => setEditing({ item })}>
												<EditIcon fontSize="small" />
											</IconButton>
										</Tooltip>
										{!ended && (
											<Tooltip title="End">
												<IconButton aria-label={`End ${item.description}`} onClick={() => end(item)}>
													<EventBusyIcon fontSize="small" />
												</IconButton>
											</Tooltip>
										)}
										<Tooltip title="Delete">
											<IconButton aria-label={`Delete ${item.description}`} color="error" onClick={() => remove(item)}>
												<DeleteIcon fontSize="small" />
											</IconButton>
										</Tooltip>
									</Stack>
								</ListItem>
							)
						})}
					</List>
				</Paper>
			)}
		</Stack>
	)
}

type Repeat = 'monthly' | 'every_n_months' | 'yearly'

type FormProps = {
	currency: string
	accounts: AccountWithBalance[]
	categories: Category[]
	item: PlannedItem | null
	onSubmit: (fields: NewPlannedItem) => void
	onCancel: () => void
}

const dateSlotProps = { inputLabel: { shrink: true } }

function PlannedItemForm({ currency, accounts, categories, item, onSubmit, onCancel }: FormProps) {
	const groups = categoryChoices(categories)
	const known = item !== null && categories.some((c) => c.id === item.category_id)
	const s = item?.schedule
	const [accountId, setAccountId] = useState(item?.account_id ?? accounts[0]?.id ?? '')
	const [categoryId, setCategoryId] = useState(known ? item.category_id : (groups[0]?.options[0]?.id ?? ''))
	const [description, setDescription] = useState(item?.description ?? '')
	const [amount, setAmount] = useState(item ? toAmountInput(Math.abs(item.amount_minor), currency) : '')
	const [repeat, setRepeat] = useState<Repeat>(
		s?.kind === 'yearly' ? 'yearly' : s && s.every_months > 1 ? 'every_n_months' : 'monthly',
	)
	const [day, setDay] = useState(String(s?.day ?? 1))
	const [everyMonths, setEveryMonths] = useState(String(s?.kind === 'monthly' && s.every_months > 1 ? s.every_months : 3))
	const [month, setMonth] = useState(String(s?.kind === 'yearly' ? s.month : 1))
	const [startDate, setStartDate] = useState(item?.start_date ?? localToday())
	const [endDate, setEndDate] = useState(item?.end_date ?? '')
	// null = follow the schedule's default until the user ticks or unticks it.
	const [setAside, setSetAside] = useState<boolean | null>(item ? item.set_aside : null)
	const [error, setError] = useState<string | null>(null)

	const schedule: Schedule
		= repeat === 'yearly'
			? { kind: 'yearly', month: Number(month), day: Number(day) }
			: { kind: 'monthly', day: Number(day), every_months: repeat === 'monthly' ? 1 : Number(everyMonths) }
	const spreadable = lessOftenThanMonthly(schedule)
	const spread = spreadable && (setAside ?? true)

	function submit(e: React.FormEvent) {
		e.preventDefault()
		const parsed = parseAmount(amount, currency)
		if (!parsed.ok) {
			setError(`Amount: ${parsed.error}`)
			return
		}
		const kind = categories.find((c) => c.id === categoryId)?.kind ?? 'expense'
		setError(null)
		onSubmit({
			account_id: accountId,
			category_id: categoryId,
			description,
			amount_minor: signedAmount(kind, parsed.minor),
			schedule,
			start_date: startDate,
			end_date: endDate || null,
			set_aside: spreadable ? (item || setAside !== null ? spread : null) : false,
		})
	}

	const monthNames = Array.from({ length: 12 }, (_, i) =>
		new Intl.DateTimeFormat(undefined, { month: 'long' }).format(new Date(2024, i, 1)))

	// A Select needs its options as a flat list, so each group's header is a sibling of its options.
	const categoryOptions = [
		...(!known && item ? [<MenuItem key="deleted" value={item.category_id}>Deleted Category (pick another)</MenuItem>] : []),
		...groups.flatMap((g) => [
			<ListSubheader key={`group-${g.kind}`}>{g.label}</ListSubheader>,
			...g.options.map((o) => <MenuItem key={o.id} value={o.id}>{o.label}</MenuItem>),
		]),
	]

	return (
		<Card variant="outlined" component="form" onSubmit={submit}>
			<CardContent>
				<Typography variant="h6" component="h2" sx={{ mb: 2 }}>
					{item ? 'Edit Planned item' : 'New Planned item'}
				</Typography>
				<Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
					<TextField
						label="Description"
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						placeholder="Salary"
						autoFocus
					/>
					<TextField
						label={`Amount (${currency})`}
						value={amount}
						onChange={(e) => setAmount(e.target.value)}
						placeholder="600.00"
						slotProps={{ htmlInput: { inputMode: 'decimal' } }}
					/>
					<TextField
						select
						label="Category (decides Income or Expense)"
						value={categoryId}
						onChange={(e) => setCategoryId(e.target.value)}
					>
						{categoryOptions}
					</TextField>
					<TextField select label="Account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
						{item && !accounts.some((a) => a.id === item.account_id) && (
							<MenuItem value={item.account_id}>Deleted Account (pick another)</MenuItem>
						)}
						{accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
					</TextField>
				</Box>
				<Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }}>
					<TextField
						select
						label="Repeats"
						value={repeat}
						onChange={(e) => setRepeat(e.target.value as Repeat)}
						sx={{ flex: 2 }}
					>
						<MenuItem value="monthly">Monthly on a day</MenuItem>
						<MenuItem value="every_n_months">Every N months</MenuItem>
						<MenuItem value="yearly">Yearly on a date</MenuItem>
					</TextField>
					{repeat === 'every_n_months' && (
						<TextField
							type="number"
							label="Every (months)"
							value={everyMonths}
							onChange={(e) => setEveryMonths(e.target.value)}
							slotProps={{ htmlInput: { min: 2, max: 120 } }}
							sx={{ flex: 1 }}
						/>
					)}
					{repeat === 'yearly' && (
						<TextField select label="Month" value={month} onChange={(e) => setMonth(e.target.value)} sx={{ flex: 1 }}>
							{monthNames.map((name, i) => <MenuItem key={name} value={String(i + 1)}>{name}</MenuItem>)}
						</TextField>
					)}
					<TextField
						type="number"
						label="Day"
						value={day}
						onChange={(e) => setDay(e.target.value)}
						slotProps={{ htmlInput: { min: 1, max: 31 } }}
						sx={{ flex: 1 }}
					/>
				</Stack>
				<Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 2 }}>
					<TextField
						type="date"
						label="Starts on"
						value={startDate}
						onChange={(e) => setStartDate(e.target.value)}
						slotProps={dateSlotProps}
					/>
					<TextField
						type="date"
						label="Ends on (optional)"
						value={endDate}
						onChange={(e) => setEndDate(e.target.value)}
						slotProps={dateSlotProps}
					/>
				</Box>
				{repeat === 'every_n_months' && (
					<Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
						Counted from the month of the start date.
					</Typography>
				)}
				{spreadable && (
					<FormControlLabel
						sx={{ mt: 1 }}
						control={<Checkbox checked={spread} onChange={(e) => setSetAside(e.target.checked)} />}
						label="Spread as Set-asides: set aside its yearly total divided by 12 from every Period, instead of counting it in the Period it falls due"
					/>
				)}
				<ErrorAlert message={error} />
				<Stack direction="row" spacing={1} sx={{ mt: 2 }}>
					<Button type="submit" variant="contained">
						{item ? 'Save' : 'Add Planned item'}
					</Button>
					<Button onClick={onCancel}>Cancel</Button>
				</Stack>
			</CardContent>
		</Card>
	)
}
