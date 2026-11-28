import { useEffect, useState } from 'react'
import { listen } from '@tauri-apps/api/event'
import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CircularProgress from '@mui/material/CircularProgress'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import LinkOffIcon from '@mui/icons-material/LinkOff'
import SyncIcon from '@mui/icons-material/Sync'
import { errorMessage, JoinResult, PairingInfo, Peer, SyncProgress, SyncReport, SyncStatus, syncApi } from '@/shared/api'
import { ErrorAlert, useConfirm, useNotify } from '@/shared/ui'
import { isUnreachable } from '../lib/pairing'
import { expiresIn, needsFirewallExplanation, progressText, syncSummary } from '../lib/sync'
import PairWithPc from './PairWithPc'
import PairingQr from './PairingQr'

const when = (unix: number | null) => (unix ? new Date(unix * 1000).toLocaleString() : 'never')

function Subheading({ children }: { children: React.ReactNode }) {
	return <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 500, mt: 2.5, mb: 1 }}>{children}</Typography>
}

function Hint({ children }: { children: React.ReactNode }) {
	return <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>{children}</Typography>
}

/** Sync on/off, Pairing and the paired Devices (Settings page). On the phone, joining scans the PC's QR code. */
export default function SyncSettings({ mobile = false }: { mobile?: boolean }) {
	const notify = useNotify()
	const confirm = useConfirm()
	const [status, setStatus] = useState<SyncStatus | null>(null)
	const [port, setPort] = useState('')
	const [peers, setPeers] = useState<Peer[]>([])
	const [pairing, setPairing] = useState<PairingInfo | null>(null)
	const [now, setNow] = useState(Date.now())
	const [rescan, setRescan] = useState(false)
	const [explainFirewall, setExplainFirewall] = useState(false)
	const [busy, setBusy] = useState<string | null>(null)
	const [progress, setProgress] = useState<SyncProgress | null>(null)
	const [error, setError] = useState<string | null>(null)

	const loadPeers = () => syncApi.peers().then(setPeers, (e) => setError(errorMessage(e)))

	useEffect(() => {
		syncApi.status().then((s) => {
			setStatus(s)
			setPort(String(s.port))
		}, (e) => setError(errorMessage(e)))
		void loadPeers()
		const unlisten = [
			listen<SyncProgress>('sync://progress', (e) => setProgress(e.payload)),
			listen<Peer>('sync://paired', (e) => {
				setPairing(null)
				notify(`Paired with ${e.payload.name}. Running the first Sync…`)
				void loadPeers()
			}),
			listen<SyncReport>('sync://finished', (e) => {
				setProgress(null)
				notify(syncSummary(e.payload))
				void loadPeers()
			}),
			listen<string>('sync://failed', (e) => {
				setProgress(null)
				setError(e.payload)
			}),
		]
		return () => unlisten.forEach((p) => void p.then((off) => off()))
	}, [notify])

	useEffect(() => {
		if (!pairing) return
		const timer = setInterval(() => setNow(Date.now()), 1000)
		return () => clearInterval(timer)
	}, [pairing])

	async function run<T>(label: string, action: () => Promise<T>): Promise<T | undefined> {
		setBusy(label)
		setError(null)
		setRescan(false)
		try {
			return await action()
		} catch (e) {
			setError(errorMessage(e))
			setRescan(isUnreachable(e))
		} finally {
			setBusy(null)
			setProgress(null)
		}
	}

	/** `firewall`: the answer to the firewall explanation, shown first the first time Sync is turned on. */
	async function setServer(enabled: boolean, firewall?: boolean) {
		const portNumber = Number(port)
		if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
			setError('Choose a port between 1 and 65535.')
			return
		}
		if (firewall === undefined && status && needsFirewallExplanation(status, enabled)) {
			setExplainFirewall(true)
			return
		}
		const next = await run('server', () => syncApi.serverSet(enabled, portNumber, firewall))
		if (next) {
			setStatus(next)
			setExplainFirewall(false)
		}
		if (!enabled) setPairing(null)
	}

	async function startPairing() {
		const info = await run('pairing', syncApi.pairingStart)
		if (info) {
			setNow(Date.now())
			setPairing(info)
		}
	}

	async function cancelPairing() {
		setPairing(null)
		await syncApi.pairingCancel()
	}

	function joined(joined: JoinResult) {
		setError(null)
		setRescan(false)
		notify(`Paired with ${joined.peer.name}. ${syncSummary(joined.report)}`)
		void loadPeers()
	}

	async function syncNow(peer: Peer) {
		const report = await run(`sync:${peer.device_id}`, () => syncApi.now(peer.device_id))
		if (report) {
			notify(`${peer.name}: ${syncSummary(report)}`)
			void loadPeers()
		}
	}

	async function unpair(peer: Peer) {
		const ok = await confirm({
			title: `Unpair ${peer.name}?`,
			message: 'It can\'t sync with this Device until you pair them again.',
			confirmLabel: 'Unpair',
			destructive: true,
		})
		if (!ok) return
		await run('unpair', () => syncApi.removePeer(peer.device_id))
		void loadPeers()
	}

	const left = pairing ? expiresIn(pairing.expires_at, now) : null

	return (
		<Card variant="outlined">
			<CardContent>
				<Typography variant="h6" component="h2" gutterBottom>Sync</Typography>
				<Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
					Sync exchanges changes directly with your other Devices on the same network, encrypted. Nothing goes
					through the internet.
				</Typography>
				{status && (
					<Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 1 }}>
						<FormControlLabel
							control={(
								<Switch
									checked={status.enabled}
									disabled={busy !== null}
									onChange={(e) => void setServer(e.target.checked)}
								/>
							)}
							label="Allow Sync: let paired Devices connect to this one"
						/>
						<TextField
							label="Port"
							value={port}
							disabled={status.enabled || busy !== null}
							onChange={(e) => setPort(e.target.value)}
							slotProps={{ htmlInput: { inputMode: 'numeric' } }}
							sx={{ width: 110 }}
						/>
					</Stack>
				)}
				{explainFirewall && (
					<Alert severity="info" sx={{ my: 1.5 }}>
						<AlertTitle>Windows Firewall</AlertTitle>
						Your phone connects to this PC to Sync, and Windows Firewall blocks incoming connections unless a rule
						allows them. The app can add a rule that lets other Devices reach this app on
						{' '}
						<b>private networks only</b>
						{' '}
						(like your home Wi-Fi), never on public networks such as a café. It covers the Sync port and the network
						announcement your phone uses to find this PC. Windows will ask for your permission.
						<Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1.5 }}>
							<Button variant="contained" disabled={busy !== null} onClick={() => void setServer(true, true)}>
								Add the rule and turn on Sync
							</Button>
							<Button variant="outlined" disabled={busy !== null} onClick={() => void setServer(true, false)}>
								Turn on without it
							</Button>
							<Button disabled={busy !== null} onClick={() => setExplainFirewall(false)}>
								Cancel
							</Button>
						</Stack>
					</Alert>
				)}
				{status?.enabled && !status.listening && (
					<ErrorAlert message={`Sync is on but the app couldn't listen on port ${status.port}. Try another port.`} />
				)}
				{status?.listening && (
					<Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
						Listening on
						{' '}
						{status.addrs.join(', ')}
						{' '}
						port
						{' '}
						{status.port}
						.
						{status.announced && ' Announced on the local network, so your phone finds this PC even after its address changes.'}
						{status.firewall === 'allowed' && ' Windows Firewall allows Sync on private networks.'}
					</Typography>
				)}
				{status?.listening && status.firewall === 'missing' && (
					<Alert severity="warning" sx={{ my: 1 }}>
						Windows Firewall has no rule for Sync, so your phone may not reach this PC. If Windows asked to allow the
						app, allowing it on private networks also works.
						<Box sx={{ mt: 1 }}>
							<Button variant="outlined" color="inherit" disabled={busy !== null} onClick={() => void setServer(true, true)}>
								Add firewall rule (private networks only)
							</Button>
						</Box>
					</Alert>
				)}

				<Subheading>Pair new device</Subheading>
				{!pairing
					? (
							<Button variant="outlined" disabled={!status?.listening || busy !== null} onClick={() => void startPairing()}>
								Pair new device
							</Button>
						)
					: left
						? (
								<Box>
									<Typography variant="body2">
										On the phone, choose
										{' '}
										<b>Pair with PC</b>
										{' '}
										and scan this QR code. On another PC, paste the code below in Settings → Sync. It works once,
										and expires at
										{' '}
										{new Date(pairing.expires_at * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
										{' '}
										(in
										{' '}
										{left}
										).
									</Typography>
									<PairingQr svg={pairing.qr_svg} />
									<TextField
										label="Pairing code"
										multiline
										minRows={3}
										fullWidth
										value={pairing.payload}
										onFocus={(e) => e.target.select()}
										slotProps={{
											htmlInput: { readOnly: true },
											input: { sx: { fontFamily: 'monospace', fontSize: '0.8rem', wordBreak: 'break-all' } },
										}}
									/>
									<Stack direction="row" spacing={1} sx={{ mt: 1 }}>
										<Button variant="contained" onClick={() => void navigator.clipboard.writeText(pairing.payload)}>Copy</Button>
										<Button onClick={() => void cancelPairing()}>Cancel</Button>
									</Stack>
								</Box>
							)
						: (
								<Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
									<Typography variant="body2">The pairing code has expired.</Typography>
									<Button variant="outlined" onClick={() => void startPairing()}>Make a new one</Button>
								</Stack>
							)}
				{!status?.listening && !pairing && (
					<Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>Turn on Allow Sync to pair a new Device.</Typography>
				)}

				<Subheading>{mobile ? 'Pair with PC' : 'Join another Device'}</Subheading>
				{!mobile && <Hint>Paste the pairing code shown by "Pair new device" on the other Device.</Hint>}
				<PairWithPc mobile={mobile} onJoined={joined} />

				<Subheading>Paired Devices</Subheading>
				{peers.length === 0
					? (
							<Typography variant="body2" color="textSecondary">No paired Devices yet.</Typography>
						)
					: (
							<List disablePadding>
								{peers.map((peer, i) => (
									<ListItem
										key={peer.device_id}
										disableGutters
										divider={i < peers.length - 1}
										secondaryAction={(
											<Stack direction="row" spacing={0.5}>
												<Tooltip title={peer.last_addr ? 'Sync now' : 'This Device connects to you: start the Sync on it.'}>
													{/* A span, so the tooltip still shows while the button is disabled. */}
													<span>
														<IconButton
															aria-label={`Sync now with ${peer.name}`}
															disabled={!peer.last_addr || busy !== null}
															onClick={() => void syncNow(peer)}
														>
															{busy === `sync:${peer.device_id}` ? <CircularProgress size={20} /> : <SyncIcon />}
														</IconButton>
													</span>
												</Tooltip>
												<Tooltip title="Unpair">
													<span>
														<IconButton
															aria-label={`Unpair ${peer.name}`}
															disabled={busy !== null}
															onClick={() => void unpair(peer)}
														>
															<LinkOffIcon />
														</IconButton>
													</span>
												</Tooltip>
											</Stack>
										)}
										sx={{ pr: 12 }}
									>
										<ListItemText
											primary={peer.name}
											secondary={`last Sync ${when(peer.last_sync_at)}${peer.last_addr ? ` · ${peer.last_addr}` : ' · connects to this Device'}`}
										/>
									</ListItem>
								))}
							</List>
						)}

				{progress && <Typography variant="body2" sx={{ mt: 1.5 }}>{progressText(progress)}</Typography>}
				<ErrorAlert message={error} />
				{rescan && (
					<PairWithPc mobile={mobile} onJoined={joined} scanLabel="Rescan the PC's QR code (keeps the Pairing)" />
				)}
			</CardContent>
		</Card>
	)
}
