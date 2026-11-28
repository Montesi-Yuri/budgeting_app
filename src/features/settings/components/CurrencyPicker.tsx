import { useMemo, useState } from 'react'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { errorMessage } from '@/shared/api'
import { ErrorAlert } from '@/shared/ui'

const COMMON = ['EUR', 'USD', 'GBP', 'CHF']

function currencyName(names: Intl.DisplayNames | null, code: string): string {
	try {
		return names?.of(code) ?? code
	} catch {
		return code
	}
}

type Props = { initial: string, submitLabel: string, onSubmit: (code: string) => Promise<void> }

/** Choose the Currency: "CODE · name", the common ones first, filtered by code or name as you type. */
export default function CurrencyPicker({ initial, submitLabel, onSubmit }: Props) {
	const [code, setCode] = useState(initial)
	const [error, setError] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)
	const { all, labels } = useMemo(() => {
		const supported = Intl.supportedValuesOf?.('currency') ?? []
		const all = [...COMMON, ...supported.filter((c) => !COMMON.includes(c))]
		if (!all.includes(initial)) all.unshift(initial)
		let names: Intl.DisplayNames | null = null
		try {
			names = new Intl.DisplayNames(undefined, { type: 'currency' })
		} catch {
			// No display names: show the bare codes.
		}
		return { all, labels: new Map(all.map((c) => [c, `${c} · ${currencyName(names, c)}`])) }
	}, [initial])

	async function submit(e: React.FormEvent) {
		e.preventDefault()
		setBusy(true)
		setError(null)
		try {
			await onSubmit(code)
		} catch (err) {
			setError(errorMessage(err))
		} finally {
			setBusy(false)
		}
	}

	return (
		<Box component="form" onSubmit={submit}>
			<Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
				<Autocomplete
					options={all}
					value={code}
					onChange={(_, next) => setCode(next)}
					getOptionLabel={(c) => labels.get(c) ?? c}
					disableClearable
					autoHighlight
					sx={{ width: { sm: 340 } }}
					renderInput={(params) => <TextField {...params} label="Currency" />}
				/>
				<Button type="submit" variant="contained" disabled={busy}>
					{submitLabel}
				</Button>
			</Stack>
			<ErrorAlert message={error} />
		</Box>
	)
}
