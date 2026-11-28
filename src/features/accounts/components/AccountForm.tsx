import { useState } from 'react'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { Account, AccountKind, errorMessage, accountsApi } from '@/shared/api'
import { parseAmount, toAmountInput } from '@/shared/lib/money'
import { ErrorAlert } from '@/shared/ui'
import { ACCOUNT_KINDS } from '../lib/accountKinds'

type Props = {
	currency: string
	/** null = create a new Account */
	account: Account | null
	onDone: () => void
	onCancel: () => void
}

const today = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD in local time

export default function AccountForm({ currency, account, onDone, onCancel }: Props) {
	const [name, setName] = useState(account?.name ?? '')
	const [kind, setKind] = useState<AccountKind>(account?.kind ?? 'current')
	const [opening, setOpening] = useState(account ? toAmountInput(account.opening_minor, currency) : '')
	const [openingDate, setOpeningDate] = useState(account?.opening_date ?? today())
	const [isMain, setIsMain] = useState(account?.is_main ?? false)
	const [error, setError] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)

	async function submit(e: React.FormEvent) {
		e.preventDefault()
		const amount = parseAmount(opening, currency)
		if (!amount.ok) {
			setError(`Opening balance: ${amount.error}`)
			return
		}
		const fields = { name, kind, opening_minor: amount.minor, opening_date: openingDate, is_main: isMain }
		setBusy(true)
		setError(null)
		try {
			if (account) await accountsApi.update({ ...fields, id: account.id })
			else await accountsApi.create(fields)
			onDone()
		} catch (err) {
			setError(errorMessage(err))
		} finally {
			setBusy(false)
		}
	}

	return (
		<Card variant="outlined" sx={{ mb: 2 }}>
			<CardContent component="form" onSubmit={submit}>
				<Typography variant="h6" component="h2" sx={{ mb: 2 }}>
					{account ? 'Edit Account' : 'New Account'}
				</Typography>
				<Stack spacing={2}>
					<TextField
						label="Name"
						value={name}
						onChange={(e) => setName(e.target.value)}
						placeholder="e.g. Everyday account"
						autoFocus
						fullWidth
					/>
					<TextField select label="Kind" value={kind} onChange={(e) => setKind(e.target.value as AccountKind)} fullWidth>
						{ACCOUNT_KINDS.map((k) => (
							<MenuItem key={k.kind} value={k.kind}>
								{k.label}
							</MenuItem>
						))}
					</TextField>
					<Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
						<TextField
							label={`Opening balance (${currency})`}
							value={opening}
							onChange={(e) => setOpening(e.target.value)}
							placeholder="0.00"
							slotProps={{ htmlInput: { inputMode: 'decimal' } }}
							sx={{ flex: 1 }}
						/>
						<TextField
							label="on"
							type="date"
							value={openingDate}
							onChange={(e) => setOpeningDate(e.target.value)}
							slotProps={{ inputLabel: { shrink: true } }}
							sx={{ flex: 1 }}
						/>
					</Stack>
					{kind === 'credit_card' && (
						<Typography variant="body2" color="textSecondary">
							Money owed on a credit card is negative: enter a debt of 350 as -350.
						</Typography>
					)}
					<FormControlLabel
						control={<Checkbox checked={isMain} onChange={(e) => setIsMain(e.target.checked)} />}
						label="Main Account (the current account shown in the Forecast)"
					/>
				</Stack>
				<ErrorAlert message={error} />
				<Stack direction="row" spacing={1} sx={{ mt: 2 }}>
					<Button type="submit" variant="contained" disabled={busy}>
						{account ? 'Save' : 'Add Account'}
					</Button>
					<Button onClick={onCancel}>Cancel</Button>
				</Stack>
			</CardContent>
		</Card>
	)
}
