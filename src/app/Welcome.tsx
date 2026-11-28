import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import { RestoreBackup } from '@/features/backup'
import { CurrencyPicker } from '@/features/settings'
import { PairWithPc } from '@/features/sync'

type Props = {
	/** The phone build: pairing with the PC comes first. */
	mobile: boolean
	/** Pairing or a restore brought the Currency (and all data) over. */
	onReady: () => void
	onCurrencyChosen: (code: string) => Promise<void>
}

function Section({ children }: { children: React.ReactNode }) {
	return <Typography variant="h6" component="h2" sx={{ mt: 4, mb: 1.5 }}>{children}</Typography>
}

function Hint({ children }: { children: React.ReactNode }) {
	return <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{children}</Typography>
}

/** First launch: no Currency yet. Choose one, pair with another Device, or restore a Backup. */
export default function Welcome({ mobile, onReady, onCurrencyChosen }: Props) {
	return (
		<Container
			component="main"
			maxWidth="sm"
			// "phone" keeps the touch sizes of the parts not yet migrated (styles.css, until ticket 13).
			className={mobile ? 'phone' : undefined}
			sx={{ pt: mobile ? '6vh' : '15vh', pb: 6 }}
		>
			<Typography variant="h4" component="h1" sx={{ mb: 2 }}>Welcome</Typography>
			{mobile && (
				<>
					<Typography sx={{ mb: 1.5 }}>Pair with your PC to get all your data, including the Currency.</Typography>
					<PairWithPc mobile onJoined={onReady} />
					<Section>Or start from scratch</Section>
				</>
			)}
			<Typography sx={{ mb: 1.5 }}>Choose the Currency for all amounts. There is only one, and it is used everywhere in the app.</Typography>
			<CurrencyPicker initial="EUR" submitLabel="Continue" onSubmit={onCurrencyChosen} />
			{!mobile && (
				<>
					<Section>Or pair with another Device</Section>
					<Hint>Already using the app on another PC? Pair with it to get all your data, including the Currency.</Hint>
					<PairWithPc mobile={false} onJoined={onReady} />
				</>
			)}
			<Section>Or restore a Backup</Section>
			<Hint>On a new installation, restore a Backup first to get all your data back.</Hint>
			<RestoreBackup onRestored={onReady} />
		</Container>
	)
}
