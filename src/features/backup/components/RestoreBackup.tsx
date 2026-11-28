import { useState } from 'react'
import { open } from '@tauri-apps/plugin-dialog'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { errorMessage, backupApi } from '@/shared/api'
import { ErrorAlert, useNotify } from '@/shared/ui'
import { restoreSummary } from '../lib/backup'

const FILTERS = [{ name: 'Backup', extensions: ['age'] }]

type Props = { onRestored?: () => void }

/** "Restore backup": choose the file, enter its passphrase, apply every change in it. */
export default function RestoreBackup({ onRestored }: Props) {
	const notify = useNotify()
	const [path, setPath] = useState<string | null>(null)
	const [passphrase, setPassphrase] = useState('')
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string | null>(null)

	async function choose() {
		const picked = await open({ multiple: false, directory: false, filters: FILTERS })
		if (typeof picked === 'string') setPath(picked)
	}

	async function restore(e: React.FormEvent) {
		e.preventDefault()
		if (!path) return
		setBusy(true)
		setError(null)
		try {
			const report = await backupApi.restore(path, passphrase)
			notify(restoreSummary(report))
			setPassphrase('')
			onRestored?.()
		} catch (err) {
			setError(errorMessage(err))
		} finally {
			setBusy(false)
		}
	}

	return (
		<Stack component="form" spacing={1.5} onSubmit={restore}>
			<Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
				<Button variant="outlined" onClick={() => void choose()} sx={{ flexShrink: 0 }}>
					Choose Backup file…
				</Button>
				<Typography variant="body2" color="textSecondary" sx={{ wordBreak: 'break-all' }}>
					{path ?? 'No file chosen'}
				</Typography>
			</Stack>
			<Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
				<TextField
					type="password"
					label="Passphrase"
					value={passphrase}
					onChange={(e) => setPassphrase(e.target.value)}
					sx={{ flex: { xs: 1, sm: '0 1 260px' } }}
				/>
				<Button type="submit" variant="contained" disabled={busy || !path || !passphrase} sx={{ flexShrink: 0 }}>
					{busy ? 'Restoring…' : 'Restore backup'}
				</Button>
			</Stack>
			<ErrorAlert message={error} />
		</Stack>
	)
}
