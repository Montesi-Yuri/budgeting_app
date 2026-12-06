import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import ListSubheader from '@mui/material/ListSubheader'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import type { AccountWithBalance, Category, CategoryKind, NewPlannedItem, PlannedItem, Schedule } from '@/shared/api'
import { parseAmount, toAmountInput } from '@/shared/lib/money'
import { localToday } from '@/shared/lib/periods'
import { ErrorAlert } from '@/shared/ui'
import { categoryChoices } from '@/features/categories'
import { lessOftenThanMonthly, signedAmount } from '../lib/planned'

type Repeat = 'monthly' | 'every_n_months' | 'yearly'

export type PlannedItemFormProps = {
	currency: string
	accounts: AccountWithBalance[]
	categories: Category[]
	/** The item to edit, or null for a new one. */
	item: PlannedItem | null
	/**
	 * A new item's starting values (e.g. from a What-if item). An empty
	 * category_id leaves the Category for the user to pick; it is required.
	 */
	initial?: NewPlannedItem
	/** Offer only Categories of this kind (the direction is already known). */
	kind?: CategoryKind
	/** Replaces "New Planned item" / "Edit Planned item". */
	title?: string
	/** The heading's id, for a Dialog's aria-labelledby. */
	titleId?: string
	/** An error from saving, shown with the form's own. */
	error?: string | null
	/** Inside a Dialog: no outline of its own. */
	inDialog?: boolean
	/** Disables the submit button while saving. */
	busy?: boolean
	onSubmit: (fields: NewPlannedItem) => void
	onCancel: () => void
}

const dateSlotProps = { inputLabel: { shrink: true } }

/** Add or edit a Planned item: on the Planned items page, or from a What-if item on the Forecast. */
export default function PlannedItemForm({
	currency,
	accounts,
	categories,
	item,
	initial,
	kind,
	title,
	titleId,
	error: saveError = null,
	inDialog = false,
	busy = false,
	onSubmit,
	onCancel,
}: PlannedItemFormProps) {
	const groups = categoryChoices(kind ? categories.filter((c) => c.kind === kind) : categories)
	const known = item !== null && categories.some((c) => c.id === item.category_id)
	// What the fields start from: the item being edited, or a new item's starting values.
	const from = item ?? initial
	const s = from?.schedule
	const [accountId, setAccountId] = useState(from?.account_id ?? accounts[0]?.id ?? '')
	const [categoryId, setCategoryId] = useState(
		known ? item.category_id : !item && initial ? initial.category_id : (groups[0]?.options[0]?.id ?? ''),
	)
	const [description, setDescription] = useState(from?.description ?? '')
	const [amount, setAmount] = useState(from ? toAmountInput(Math.abs(from.amount_minor), currency) : '')
	const [repeat, setRepeat] = useState<Repeat>(
		s?.kind === 'yearly' ? 'yearly' : s && s.every_months > 1 ? 'every_n_months' : 'monthly',
	)
	const [day, setDay] = useState(String(s?.day ?? 1))
	const [everyMonths, setEveryMonths] = useState(String(s?.kind === 'monthly' && s.every_months > 1 ? s.every_months : 3))
	const [month, setMonth] = useState(String(s?.kind === 'yearly' ? s.month : 1))
	const [startDate, setStartDate] = useState(from?.start_date ?? localToday())
	const [endDate, setEndDate] = useState(from?.end_date ?? '')
	// null = follow the schedule's default until the user ticks or unticks it.
	const [setAside, setSetAside] = useState<boolean | null>(from ? from.set_aside : null)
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
		if (categoryId === '') {
			setError('Pick a Category.')
			return
		}
		const categoryKind = categories.find((c) => c.id === categoryId)?.kind ?? 'expense'
		setError(null)
		onSubmit({
			account_id: accountId,
			category_id: categoryId,
			description,
			amount_minor: signedAmount(categoryKind, parsed.minor),
			schedule,
			start_date: startDate,
			end_date: endDate || null,
			set_aside: spreadable ? (from || setAside !== null ? spread : null) : false,
		})
	}

	const kindName = kind === 'income' ? 'Income' : 'Expense'
	const noChoice = kind !== undefined && groups.length === 0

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
		<Card {...(inDialog ? { elevation: 0 } : { variant: 'outlined' as const })} component="form" onSubmit={submit}>
			<CardContent>
				<Typography variant="h6" component="h2" id={titleId} sx={{ mb: 2 }}>
					{title ?? (item ? 'Edit Planned item' : 'New Planned item')}
				</Typography>
				<Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
					<TextField
						label="Description"
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						placeholder="Salary"
						// Prefilled from elsewhere, only the Category is missing: start there.
						autoFocus={!initial}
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
						label={kind ? `Category (${kindName})` : 'Category (decides Income or Expense)'}
						value={categoryId}
						onChange={(e) => setCategoryId(e.target.value)}
						// The asterisk only: submit says "Pick a Category." rather than a browser bubble.
						slotProps={{ inputLabel: { required: kind !== undefined } }}
						autoFocus={initial !== undefined}
						error={noChoice}
						helperText={noChoice ? `No ${kindName} Categories yet: add one on the Categories page first.` : undefined}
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
				<ErrorAlert message={error ?? saveError} />
				<Stack direction="row" spacing={1} sx={{ mt: 2 }}>
					<Button type="submit" variant="contained" disabled={busy}>
						{item ? 'Save' : 'Add Planned item'}
					</Button>
					<Button onClick={onCancel}>Cancel</Button>
				</Stack>
			</CardContent>
		</Card>
	)
}
