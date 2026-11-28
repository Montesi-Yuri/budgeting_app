import { useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { AppInfo, settingsApi } from '@/shared/api'
import { BackupSettings } from '@/features/backup'
import CurrencyPicker from './CurrencyPicker'
import SavingsTargetForm from './SavingsTargetForm'
import { SyncSettings } from '@/features/sync'

type Props = {
	currency: string
	onCurrencyChange: (code: string) => Promise<void>
	/** After a Backup is restored, data shown elsewhere may have changed. */
	onRestored?: () => void
}

export default function SettingsPage({ currency, onCurrencyChange, onRestored }: Props) {
	// undefined until `appInfo()` answers; null when it failed (then this is the PC).
	const [info, setInfo] = useState<AppInfo | null | undefined>(undefined)
	const [saved, setSaved] = useState(false)
	useEffect(() => {
		settingsApi.appInfo().then(setInfo, () => setInfo(null))
	}, [])

	return (
		<Stack spacing={2}>
			<Card variant="outlined">
				<CardContent>
					<Typography variant="h6" component="h2" gutterBottom>Currency</Typography>
					<Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
						Every amount is shown in this Currency. Changing it does not convert amounts that are already entered.
					</Typography>
					<CurrencyPicker
						key={currency}
						initial={currency}
						submitLabel="Save"
						onSubmit={async (code) => {
							await onCurrencyChange(code)
							setSaved(true)
						}}
					/>
					{saved && <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>Saved.</Typography>}
				</CardContent>
			</Card>
			<SavingsTargetForm currency={currency} />
			<BackupSettings onRestored={onRestored} />
			{/* Only once the layout is known: PairWithPc picks scanning or pasting when it mounts. */}
			{info !== undefined && <SyncSettings mobile={info?.mobile ?? false} />}
			{info && (
				<Card variant="outlined">
					<CardContent>
						<Typography variant="h6" component="h2" gutterBottom>This Device</Typography>
						<Typography variant="body2" color="textSecondary" sx={{ wordBreak: 'break-all' }}>
							Device id
							{' '}
							<Box component="code" sx={{ fontFamily: 'monospace' }}>{info.device_id}</Box>
							{' '}
							· schema
							{' '}
							{info.schema_version}
						</Typography>
					</CardContent>
				</Card>
			)}
		</Stack>
	)
}
