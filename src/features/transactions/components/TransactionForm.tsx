import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { AccountWithBalance, Category, errorMessage, Transaction, transactionsApi } from '@/shared/api'
import { parseAmount, toAmountInput } from '@/shared/lib/money'
import { ErrorAlert } from '@/shared/ui'
import { CategorySelect } from '@/features/categories'

type Props = {
	currency: string
	accounts: AccountWithBalance[]
	categories: Category[]
	/** The Account preselected for a new Transaction. */
	accountId: string
	/** null = add a new Manual Transaction */
	transaction: Transaction | null
	onDone: () => void
	onCancel: () => void
	/** Shown as a Delete button when editing; a rejection is shown in the form. */
	onDelete?: () => Promise<void>
	/** The id of the title, which labels the dialog. */
	titleId?: string
}

const today = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD in local time

export default function TransactionForm({ currency, accounts, categories, accountId, transaction, onDone, onCancel, onDelete, titleId }: Props) {
	const [account, setAccount] = useState(transaction?.account_id ?? accountId)
	const [date, setDate] = useState(transaction?.date ?? today())
	const [amount, setAmount] = useState(transaction ? toAmountInput(transaction.amount_minor, currency) : '')
	const [description, setDescription] = useState(transaction?.description ?? '')
	const [categoryId, setCategoryId] = useState<string | null>(transaction?.category_id ?? null)
	const [note, setNote] = useState(transaction?.note ?? '')
	const [error, setError] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)

	async function submit(e: React.FormEvent) {
		e.preventDefault()
		const parsed = parseAmount(amount, currency)
		if (!parsed.ok) {
			setError(`Amount: ${parsed.error}`)
			return
		}
		// Keep a Category that was deleted elsewhere unless the user picked another one.
		const keptCategory
			= transaction && categoryId === null && !categories.some((c) => c.id === transaction.category_id)
				? transaction.category_id
				: categoryId
		const fields = {
			account_id: account,
			date,
			amount_minor: parsed.minor,
			description,
			category_id: keptCategory,
			note: note.trim() === '' ? null : note,
		}
		setBusy(true)
		setError(null)
		try {
			if (transaction) await transactionsApi.update({ ...fields, id: transaction.id })
			else await transactionsApi.create(fields)
			onDone()
		} catch (err) {
			setError(errorMessage(err))
		} finally {
			setBusy(false)
		}
	}

	async function remove(onDelete: () => Promise<void>) {
		setBusy(true)
		setError(null)
		try {
			await onDelete()
		} catch (err) {
			setError(errorMessage(err))
		} finally {
			setBusy(false)
		}
	}

	return (
		<Box component="form" onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
			<DialogTitle id={titleId}>{transaction ? 'Edit Transaction' : 'New Manual Transaction'}</DialogTitle>
			<DialogContent>
				{/* Top padding keeps the first field's label clear of the title. */}
				<Stack spacing={2} sx={{ pt: 1 }}>
					<TextField select label="Account" value={account} onChange={(e) => setAccount(e.target.value)} fullWidth>
						{accounts.map((a) => (
							<MenuItem key={a.id} value={a.id}>
								{a.name}
							</MenuItem>
						))}
					</TextField>
					<Stack spacing={1}>
						<Stack direction="row" spacing={2}>
							<TextField
								type="date"
								label="Date"
								value={date}
								onChange={(e) => setDate(e.target.value)}
								slotProps={{ inputLabel: { shrink: true } }}
								sx={{ flex: 1 }}
							/>
							<TextField
								label={`Amount (${currency})`}
								value={amount}
								onChange={(e) => setAmount(e.target.value)}
								placeholder="-12.50"
								autoFocus={!transaction}
								slotProps={{ htmlInput: { inputMode: 'decimal' } }}
								sx={{ flex: 1 }}
							/>
						</Stack>
						<Typography variant="body2" color="textSecondary">
							Money out is negative (-12.50), money in is positive.
						</Typography>
					</Stack>
					<TextField
						label="Description"
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						placeholder="e.g. Bakery"
						fullWidth
					/>
					<CategorySelect categories={categories} value={categoryId} onChange={setCategoryId} />
					<TextField label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} fullWidth />
					<ErrorAlert message={error} />
				</Stack>
			</DialogContent>
			<DialogActions sx={{ px: 3, pb: 2 }}>
				{onDelete && (
					<Button color="error" onClick={() => remove(onDelete)} disabled={busy} sx={{ mr: 'auto' }}>
						Delete
					</Button>
				)}
				<Button onClick={onCancel}>Cancel</Button>
				<Button type="submit" variant="contained" disabled={busy}>
					{transaction ? 'Save' : 'Add Transaction'}
				</Button>
			</DialogActions>
		</Box>
	)
}
