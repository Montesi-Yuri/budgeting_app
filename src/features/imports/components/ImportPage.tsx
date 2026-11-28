import { useCallback, useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import { AccountWithBalance, errorMessage, ImportBatch, ImportPreview, ImportProfile, ImportSummary, accountsApi, importsApi } from '@/shared/api'
import { formatMinor } from '@/shared/lib/money'
import { ErrorAlert, Money } from '@/shared/ui'
import { guessColumns, guessDelimiter, importResultText } from '../lib/imports'
import ImportProfileForm from './ImportProfileForm'

type ChosenFile = { name: string, bytes: Uint8Array }

/**
 * Import a bank CSV into an Account. The first time, the user sets up the
 * Account's Import profile with a live preview; later Imports reuse it.
 * The file is only read here and sent to the core; it is never stored.
 */
export default function ImportPage({ currency }: { currency: string }) {
	const [accounts, setAccounts] = useState<AccountWithBalance[] | null>(null)
	const [accountId, setAccountId] = useState<string | null>(null)
	// The profile last loaded, with the Account it belongs to; `profile` is undefined while loading.
	const [loaded, setLoaded] = useState<{ accountId: string, profile: ImportProfile | null } | null>(null)
	const profile = loaded && loaded.accountId === accountId ? loaded.profile : undefined
	const [history, setHistory] = useState<ImportBatch[]>([])
	const [file, setFile] = useState<ChosenFile | null>(null)
	/** The profile being set up or edited; null = not in the setup step. */
	const [draft, setDraft] = useState<ImportProfile | null>(null)
	const [latestPreview, setPreview] = useState<ImportPreview | null>(null)
	const [summary, setSummary] = useState<ImportSummary | null>(null)
	const [error, setError] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)

	useEffect(() => {
		accountsApi.list().then((accs) => {
			setAccounts(accs)
			setAccountId((current) => current ?? accs[0]?.id ?? null)
		}, (e) => setError(errorMessage(e)))
	}, [])

	const loadAccount = useCallback(() => {
		if (!accountId) return
		importsApi.profileGet(accountId).then((p) => setLoaded({ accountId, profile: p }), (e) => setError(errorMessage(e)))
		importsApi.history(accountId).then(setHistory, (e) => setError(errorMessage(e)))
	}, [accountId])
	useEffect(loadAccount, [loadAccount])

	// The live preview: re-read the file whenever the profile in use changes.
	const inUse = draft ?? profile ?? null
	const preview = file && inUse ? latestPreview : null
	useEffect(() => {
		if (!file || !inUse) return
		let current = true
		const timer = setTimeout(() => {
			importsApi.preview(inUse, file.bytes).then((p) => current && setPreview(p), (e) => current && setError(errorMessage(e)))
		}, 150)
		return () => {
			current = false
			clearTimeout(timer)
		}
	}, [file, inUse])

	function changeAccount(id: string) {
		setAccountId(id)
		setFile(null)
		setDraft(null)
		setSummary(null)
		setError(null)
	}

	async function chooseFile(input: HTMLInputElement) {
		const chosen = input.files?.[0]
		input.value = ''
		if (!chosen || !accountId) return
		setSummary(null)
		setError(null)
		const bytes = new Uint8Array(await chosen.arrayBuffer())
		setFile({ name: chosen.name, bytes })
		if (profile === null) {
			// No Import profile yet: start the setup step with first guesses.
			try {
				let start = await importsApi.profileDraft(accountId)
				const first = await importsApi.preview(start, bytes)
				const header = first.first_lines[start.skip_rows]
				if (header !== undefined) start = { ...start, delimiter: guessDelimiter(header) }
				const second = await importsApi.preview(start, bytes)
				setDraft(guessColumns(start, second.columns))
			} catch (e) {
				setError(errorMessage(e))
			}
		}
	}

	async function saveProfile() {
		if (!draft) return
		setBusy(true)
		setError(null)
		try {
			const saved = await importsApi.profileSave(draft)
			if (accountId) setLoaded({ accountId, profile: saved })
			setDraft(null)
		} catch (e) {
			setError(errorMessage(e))
		} finally {
			setBusy(false)
		}
	}

	async function runImport() {
		if (!file || !accountId) return
		setBusy(true)
		setError(null)
		try {
			setSummary(await importsApi.run(accountId, file.name, file.bytes))
			setFile(null)
			importsApi.history(accountId).then(setHistory, (e) => setError(errorMessage(e)))
		} catch (e) {
			setError(errorMessage(e))
		} finally {
			setBusy(false)
		}
	}

	if (accounts && accounts.length === 0) {
		return <Typography color="textSecondary">Add an Account first.</Typography>
	}

	const canImport = !!file && !!profile && !draft && !!preview && !preview.problem && preview.rows_with_errors === 0 && preview.total_rows > 0

	return (
		<Stack spacing={2}>
			<ErrorAlert message={error} />
			{accounts && (
				<Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
					<TextField
						select
						label="Account"
						value={accountId ?? ''}
						onChange={(e) => changeAccount(e.target.value)}
						sx={{ minWidth: 220 }}
					>
						{accounts.map((a) => (
							<MenuItem key={a.id} value={a.id}>
								{a.name}
							</MenuItem>
						))}
					</TextField>
					<Button component="label" variant="outlined" startIcon={<UploadFileIcon />}>
						Choose bank CSV file
						{/* The one native input left: the browser's file picker needs it. The Button is its visible face. */}
						<input hidden type="file" accept=".csv,.txt,text/csv" onChange={(e) => chooseFile(e.currentTarget)} />
					</Button>
					{file && <Typography variant="body2" color="textSecondary">{file.name}</Typography>}
					<Box sx={{ flexGrow: 1 }} />
					{profile && !draft && (
						<Button onClick={() => setDraft(profile)}>Edit Import profile</Button>
					)}
				</Stack>
			)}
			{profile === null && !file && (
				<Typography color="textSecondary">This Account has no Import profile yet. Choose a CSV file to set one up.</Typography>
			)}
			{profile && !draft && (
				<Typography variant="body2" color="textSecondary">{`Using the Import profile “${profile.name}”.`}</Typography>
			)}

			{summary && <ImportResult summary={summary} currency={currency} />}

			{draft && (
				<ImportProfileForm
					profile={draft}
					preview={preview}
					onChange={setDraft}
					onSave={saveProfile}
					onCancel={profile ? () => setDraft(null) : null}
					busy={busy}
				/>
			)}

			{file && preview && <PreviewTable preview={preview} currency={currency} fileName={file.name} />}

			{canImport && (
				<Box>
					<Button variant="contained" disabled={busy} onClick={runImport}>
						{`Import ${preview!.total_rows} lines into this Account`}
					</Button>
				</Box>
			)}

			<Box>
				<Typography variant="h6" component="h2" sx={{ mt: 2 }}>Import history</Typography>
				{history.length === 0 && <Typography color="textSecondary">No Imports into this Account yet.</Typography>}
				{history.length > 0 && (
					<List>
						{history.map((b) => (
							<ListItem
								key={b.id}
								divider
								disableGutters
								secondaryAction={<Typography variant="body2">{`${b.rows_new} new · ${b.rows_skipped} skipped`}</Typography>}
							>
								<ListItemText
									primary={b.source_name}
									secondary={`${new Date(b.imported_at).toLocaleString()}${b.first_date ? ` · ${b.first_date} to ${b.last_date}` : ''}`}
								/>
							</ListItem>
						))}
					</List>
				)}
			</Box>
		</Stack>
	)
}

function ImportResult({ summary, currency }: { summary: ImportSummary, currency: string }) {
	const m = summary.balance_mismatch
	return (
		<Card variant="outlined">
			<CardContent>
				<Typography variant="h6" component="h2">{`Imported ${summary.batch.source_name}`}</Typography>
				<Typography>{importResultText(summary.batch.rows_new, summary.batch.rows_skipped)}</Typography>
				{m && (
					<Alert severity="warning" sx={{ mt: 1 }}>
						{`The balance doesn't match from line ${m.line} (${m.date}, ${m.description}): the file says ${formatMinor(m.file_balance_minor, currency)}, the app calculates ${formatMinor(m.calculated_balance_minor, currency)}. Check the Opening balance and for Transactions missing or entered twice.`}
					</Alert>
				)}
			</CardContent>
		</Card>
	)
}

function PreviewTable({ preview, currency, fileName }: { preview: ImportPreview, currency: string, fileName: string }) {
	const title = <Typography variant="h6" component="h2" sx={{ mb: 1 }}>{`Preview of ${fileName}`}</Typography>
	if (preview.problem) {
		return (
			<Card variant="outlined">
				<CardContent>
					{title}
					<Alert severity="error" sx={{ mb: 1 }}>{preview.problem}</Alert>
					<Typography variant="body2" color="textSecondary">The first lines of the file:</Typography>
					<Typography component="pre" variant="body2" sx={{ fontFamily: 'monospace', overflowX: 'auto', m: 0, mt: 1 }}>
						{preview.first_lines.map((l, i) => `${i + 1}: ${l}`).join('\n')}
					</Typography>
				</CardContent>
			</Card>
		)
	}
	return (
		<Card variant="outlined">
			<CardContent>
				{title}
				<Typography variant="body2" color="textSecondary">
					{`The first ${preview.rows.length} of ${preview.total_rows} lines, as they would be imported.`}
					{preview.rows_with_errors > 0 && ` ${preview.rows_with_errors} lines can't be read; fix the profile before importing.`}
				</Typography>
				<TableContainer>
					<Table>
						<TableHead>
							<TableRow>
								<TableCell>Line</TableCell>
								<TableCell>Date</TableCell>
								<TableCell>Description</TableCell>
								<TableCell align="right">Balance</TableCell>
								<TableCell align="right">Amount</TableCell>
							</TableRow>
						</TableHead>
						<TableBody>
							{preview.rows.map((r) => (
								<TableRow key={r.line}>
									<TableCell sx={{ color: 'text.secondary' }}>{r.line}</TableCell>
									<TableCell sx={{ whiteSpace: 'nowrap' }}>{r.date ?? '?'}</TableCell>
									<TableCell>
										{r.description}
										{r.error && <Typography variant="body2" color="error">{r.error}</Typography>}
									</TableCell>
									<TableCell align="right" sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>
										{r.balance_after_minor !== null ? formatMinor(r.balance_after_minor, currency) : ''}
									</TableCell>
									<TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
										{r.amount_minor !== null
											? <Money minor={r.amount_minor} currency={currency} />
											: <Typography component="span" color="textSecondary">?</Typography>}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</TableContainer>
			</CardContent>
		</Card>
	)
}
