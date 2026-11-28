import { useEffect, useState } from 'react'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { AccountWithBalance, Category, errorMessage, accountsApi, categoriesApi, transactionsApi } from '@/shared/api'
import { formatMinor } from '@/shared/lib/money'
import { defaultAccountId, Direction, quickAmount } from '../lib/quickAdd'
import { localToday } from '@/shared/lib/periods'
import { ErrorAlert, useNotify } from '@/shared/ui'
import { CategorySelect } from '@/features/categories'
import { HomeCard, Muted } from './homeUi'

const LAST_ACCOUNT_KEY = 'quickAdd.lastAccount'

// The last used Account is a per-phone convenience: it may be missing.
function readLastAccount(): string | null {
	try {
		return localStorage.getItem(LAST_ACCOUNT_KEY)
	} catch {
		return null
	}
}
function saveLastAccount(id: string) {
	try {
		localStorage.setItem(LAST_ACCOUNT_KEY, id)
	} catch {
		// Not remembered; the main Account is preselected next time.
	}
}

/** The phone's quick "add Manual Transaction" form: amount first, money out by default. */
export default function QuickAdd({ currency, onAdded }: { currency: string, onAdded: () => void }) {
	const [accounts, setAccounts] = useState<AccountWithBalance[] | null>(null)
	const [categories, setCategories] = useState<Category[]>([])
	const [account, setAccount] = useState<string | null>(null)
	const [direction, setDirection] = useState<Direction>('out')
	const [amount, setAmount] = useState('')
	const [description, setDescription] = useState('')
	const [categoryId, setCategoryId] = useState<string | null>(null)
	const [date, setDate] = useState(localToday)
	const [busy, setBusy] = useState(false)
	const notify = useNotify()
	const [error, setError] = useState<string | null>(null)

	useEffect(() => {
		Promise.all([accountsApi.list(), categoriesApi.list()]).then(
			([a, c]) => {
				setAccounts(a)
				setCategories(c)
				setAccount(defaultAccountId(a, readLastAccount()))
			},
			(e) => setError(errorMessage(e)),
		)
	}, [])

	async function submit(e: React.FormEvent) {
		e.preventDefault()
		if (!account) return
		const parsed = quickAmount(amount, direction, currency)
		if (!parsed.ok) {
			setError(`Amount: ${parsed.error}`)
			return
		}
		const text = description.trim()
		setBusy(true)
		setError(null)
		try {
			await transactionsApi.create({
				account_id: account,
				date,
				amount_minor: parsed.minor,
				description: text,
				category_id: categoryId,
				note: null,
			})
			saveLastAccount(account)
			notify(`Added ${formatMinor(parsed.minor, currency)}${text ? ` · ${text}` : ''}.`)
			setAmount('')
			setDescription('')
			setCategoryId(null)
			setDate(localToday())
			onAdded()
		} catch (err) {
			setError(errorMessage(err))
		} finally {
			setBusy(false)
		}
	}

	if (accounts && accounts.length === 0) {
		return (
			<HomeCard title="Add a Transaction">
				<Muted>Add an Account first, or pair with your PC to get its Accounts.</Muted>
			</HomeCard>
		)
	}

	return (
		<Card variant="outlined" sx={{ mb: 2 }}>
			<CardContent component="form" onSubmit={submit}>
				<Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>Add a Transaction</Typography>
				<Stack spacing={2}>
					<ToggleButtonGroup
						exclusive
						fullWidth
						color="primary"
						value={direction}
						onChange={(_, value: Direction | null) => {
							if (value) setDirection(value)
						}}
						aria-label="Direction"
					>
						<ToggleButton value="out">Money out</ToggleButton>
						<ToggleButton value="in">Money in</ToggleButton>
					</ToggleButtonGroup>
					<TextField
						label={`Amount (${currency})`}
						value={amount}
						onChange={(e) => setAmount(e.target.value)}
						placeholder="12.50"
						fullWidth
						slotProps={{ htmlInput: { inputMode: 'decimal', style: { fontSize: '1.5rem' } } }}
					/>
					<TextField
						label="Description"
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						placeholder="e.g. Bakery"
						fullWidth
					/>
					<CategorySelect categories={categories} value={categoryId} onChange={setCategoryId} />
					<Stack direction="row" spacing={2}>
						<TextField
							select
							label="Account"
							value={account ?? ''}
							onChange={(e) => setAccount(e.target.value)}
							sx={{ flex: 1, minWidth: 0 }}
						>
							{(accounts ?? []).map((a) => (
								<MenuItem key={a.id} value={a.id}>
									{a.name}
								</MenuItem>
							))}
						</TextField>
						<TextField
							label="Date"
							type="date"
							value={date}
							onChange={(e) => setDate(e.target.value)}
							slotProps={{ inputLabel: { shrink: true } }}
							sx={{ flex: 1, minWidth: 0 }}
						/>
					</Stack>
				</Stack>
				<ErrorAlert message={error} />
				<Button
					type="submit"
					variant="contained"
					size="large"
					fullWidth
					disabled={busy || !account || !amount.trim()}
					sx={{ mt: 2 }}
				>
					{busy ? 'Adding…' : 'Add'}
				</Button>
			</CardContent>
		</Card>
	)
}
