import { useEffect, useState } from 'react'
import { open, save } from '@tauri-apps/plugin-dialog'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { BackupSchedule, errorMessage, backupApi } from '@/shared/api'
import { ErrorAlert, useNotify } from '@/shared/ui'
import { backupFileName } from '../lib/backup'
import RestoreBackup from './RestoreBackup'

const FILTERS = [{ name: 'Backup', extensions: ['age'] }]

function Subheading({ children }: { children: React.ReactNode }) {
	return <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 500, mt: 2.5, mb: 1 }}>{children}</Typography>
}

function PassphraseField({ value, onChange }: { value: string, onChange: (value: string) => void }) {
	return (
		<TextField
			type="password"
			label="Passphrase"
			value={value}
			onChange={(e) => onChange(e.target.value)}
			sx={{ flex: { xs: 1, sm: '0 1 260px' } }}
		/>
	)
}

/** "Export backup": enter a passphrase, choose where to save, write one encrypted file. */
function ExportBackup() {
	const notify = useNotify()
	const [passphrase, setPassphrase] = useState('')
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string | null>(null)

	async function exportBackup(e: React.FormEvent) {
		e.preventDefault()
		setError(null)
		const path = await save({ defaultPath: backupFileName(new Date()), filters: FILTERS })
		if (!path) return
		setBusy(true)
		try {
			await backupApi.export(path, passphrase)
			notify(`Backup saved to ${path}.`)
			setPassphrase('')
		} catch (err) {
			setError(errorMessage(err))
		} finally {
			setBusy(false)
		}
	}

	return (
		<Box component="form" onSubmit={exportBackup}>
			<Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
				<PassphraseField value={passphrase} onChange={setPassphrase} />
				<Button type="submit" variant="contained" disabled={busy || !passphrase} sx={{ flexShrink: 0 }}>
					{busy ? 'Exporting…' : 'Export backup…'}
				</Button>
			</Stack>
			<ErrorAlert message={error} />
		</Box>
	)
}

/** The weekly automatic Backup, shown only on the PC. */
function WeeklyBackup() {
	const [schedule, setSchedule] = useState<BackupSchedule | null>(null)
	const [folder, setFolder] = useState<string | null>(null)
	const [passphrase, setPassphrase] = useState('')
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string | null>(null)

	useEffect(() => {
		backupApi.scheduleGet().then(setSchedule, (e) => setError(errorMessage(e)))
	}, [])

	async function choose() {
		const picked = await open({ directory: true, multiple: false })
		if (typeof picked === 'string') setFolder(picked)
	}

	async function apply(newFolder: string | null) {
		setBusy(true)
		setError(null)
		try {
			setSchedule(await backupApi.scheduleSet(newFolder, newFolder ? passphrase : null))
			setFolder(null)
			setPassphrase('')
		} catch (err) {
			setError(errorMessage(err))
		} finally {
			setBusy(false)
		}
	}

	if (error && !schedule) return <ErrorAlert message={error} />
	if (!schedule?.available) return null
	return (
		<>
			<Subheading>Weekly Backup</Subheading>
			<Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
				Once a week this PC writes a Backup to a folder you choose (it can be a OneDrive folder) and keeps the last 8.
				The passphrase is kept in the Windows credential store, so it isn't asked again. The folder is a setting of
				this Device only.
			</Typography>
			{schedule.folder
				? (
						<Typography variant="body2" sx={{ mb: 1.5, wordBreak: 'break-all' }}>
							Folder
							{' '}
							<Box component="code" sx={{ fontFamily: 'monospace' }}>{schedule.folder}</Box>
							{schedule.latest && (
								<Typography component="span" variant="body2" color="textSecondary">
									{' '}
									· latest
									{' '}
									{schedule.latest}
								</Typography>
							)}
						</Typography>
					)
				: (
						<Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>Off.</Typography>
					)}
			<ErrorAlert message={schedule.last_error} />
			<Stack
				component="form"
				spacing={1.5}
				onSubmit={(e) => {
					e.preventDefault()
					if (folder) void apply(folder)
				}}
			>
				<Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
					<Button variant="outlined" onClick={() => void choose()} sx={{ flexShrink: 0 }}>
						Choose folder…
					</Button>
					<Typography variant="body2" color="textSecondary" sx={{ wordBreak: 'break-all' }}>{folder ?? ''}</Typography>
				</Stack>
				<Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
					<PassphraseField value={passphrase} onChange={setPassphrase} />
					<Button type="submit" variant="contained" disabled={busy || !folder || !passphrase}>
						{schedule.folder ? 'Change' : 'Turn on'}
					</Button>
					{schedule.folder && (
						<Button variant="outlined" color="error" disabled={busy} onClick={() => void apply(null)}>
							Turn off
						</Button>
					)}
				</Stack>
			</Stack>
			<ErrorAlert message={error} />
		</>
	)
}

/** Settings → Backup: export, restore and the weekly automatic Backup. */
export default function BackupSettings({ onRestored }: { onRestored?: () => void }) {
	return (
		<Card variant="outlined">
			<CardContent>
				<Typography variant="h6" component="h2" gutterBottom>Backup</Typography>
				<Typography variant="body2" color="textSecondary">
					A Backup is a file with all your data, encrypted with a passphrase. Without the passphrase it can't be
					restored. Restoring adds only the changes this Device doesn't have yet. Paired Devices are not in a Backup:
					after restoring on a new installation, pair them again.
				</Typography>
				<Subheading>Export</Subheading>
				<ExportBackup />
				<Subheading>Restore</Subheading>
				<RestoreBackup onRestored={onRestored} />
				<WeeklyBackup />
			</CardContent>
		</Card>
	)
}
