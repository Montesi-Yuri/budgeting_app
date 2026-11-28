import { useEffect, useState } from 'react'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { errorMessage, spendableApi } from '@/shared/api'
import { parseAmount, toAmountInput } from '@/shared/lib/money'
import { ErrorAlert } from '@/shared/ui'

/** The Savings target: a fixed amount per Period, set aside from Spendable. */
export default function SavingsTargetForm({ currency }: { currency: string }) {
	const [amount, setAmount] = useState<string | null>(null)
	const [saved, setSaved] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)

	useEffect(() => {
		spendableApi.savingsTargetGet().then(
			(minor) => setAmount(toAmountInput(minor, currency)),
			(e) => setError(errorMessage(e)),
		)
	}, [currency])

	async function submit(e: React.FormEvent) {
		e.preventDefault()
		setSaved(false)
		setError(null)
		const parsed = parseAmount(amount ?? '', currency)
		if (!parsed.ok) return setError(parsed.error)
		if (parsed.minor < 0) return setError('The Savings target can\'t be negative.')
		setBusy(true)
		try {
			await spendableApi.savingsTargetSet(parsed.minor)
			setAmount(toAmountInput(parsed.minor, currency))
			setSaved(true)
		} catch (err) {
			setError(errorMessage(err))
		} finally {
			setBusy(false)
		}
	}

	return (
		<Card variant="outlined">
			<CardContent>
				<Typography variant="h6" component="h2" gutterBottom>Savings target</Typography>
				<Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
					The amount you intend to save every Period. It is set aside when Spendable is calculated.
				</Typography>
				{amount !== null && (
					<Stack component="form" direction="row" spacing={1.5} sx={{ alignItems: 'center' }} onSubmit={submit}>
						<TextField
							label={`Savings target per Period (${currency})`}
							value={amount}
							onChange={(e) => setAmount(e.target.value)}
							slotProps={{ htmlInput: { inputMode: 'decimal' } }}
							sx={{ width: 240 }}
						/>
						<Button type="submit" variant="contained" disabled={busy}>
							Save
						</Button>
					</Stack>
				)}
				{saved && <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>Saved.</Typography>}
				<ErrorAlert message={error} />
			</CardContent>
		</Card>
	)
}
