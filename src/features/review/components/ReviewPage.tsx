import { useEffect, useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { errorMessage, ManualMatchView, ReviewList, TransactionView, TransferView, accountsApi, manualMatchesApi, reviewApi, transactionsApi, transfersApi } from '@/shared/api'
import { formatMinor } from '@/shared/lib/money'
import { localToday } from '@/shared/lib/periods'
import { ErrorAlert, Money } from '@/shared/ui'
import { linkCandidates, matchRows, sideText } from '../lib/review'
import PlannedReview from './PlannedReview'
import { Hint, Line, ReviewRow, ReviewSection, Rows } from './ReviewSection'

const ORIGIN_LABEL: Record<TransferView['origin'], string> = {
	rule: 'by a Rule',
	match: 'suggested',
	user: 'linked by hand',
}

type ReviewData = { review: ReviewList, transfers: TransferView[], transactions: TransactionView[] }

async function fetchReviewData(): Promise<ReviewData> {
	const [review, transfers, accounts] = await Promise.all([reviewApi.list(localToday()), transfersApi.list(), accountsApi.list()])
	const lists = await Promise.all(accounts.map((a) => transactionsApi.list(a.id)))
	return { review, transfers, transactions: lists.flat().sort((a, b) => b.date.localeCompare(a.date)) }
}

/** The review list (Suggestions to confirm or reject) and the Transfers. */
export default function ReviewPage({ currency, onChanged }: { currency: string, onChanged: () => void }) {
	const [review, setReview] = useState<ReviewList | null>(null)
	const [transfers, setTransfers] = useState<TransferView[]>([])
	const [transactions, setTransactions] = useState<TransactionView[]>([])
	const [error, setError] = useState<string | null>(null)

	function show(data: ReviewData) {
		setReview(data.review)
		setTransfers(data.transfers)
		setTransactions(data.transactions)
		setError(null)
	}
	async function load() {
		try {
			show(await fetchReviewData())
		} catch (e) {
			setError(errorMessage(e))
		}
	}
	useEffect(() => {
		fetchReviewData().then(show, (e) => setError(errorMessage(e)))
	}, [])

	async function run(action: () => Promise<unknown>) {
		try {
			await action()
			onChanged()
			await load()
		} catch (e) {
			setError(errorMessage(e))
		}
	}

	const suggestions = review?.items.filter((i) => i.kind === 'transfer_suggestion') ?? []
	const missing = review?.items.filter((i) => i.kind === 'transfer_missing_side') ?? []
	const matches = review?.items.flatMap((i) => (i.kind === 'manual_match_suggestion' ? [i.manual_match] : [])) ?? []

	return (
		<>
			<Typography color="textSecondary" sx={{ mb: 2 }}>
				Suggestions are links the app proposes. Until you decide, they count as confirmed. A rejected pair is never
				suggested again.
			</Typography>
			<ErrorAlert message={error} />

			<ReviewSection title="Suggested Transfers">
				{review && suggestions.length === 0 && <Hint>Nothing to review.</Hint>}
				<Rows>
					{suggestions.map(({ transfer }) => (
						<ReviewRow
							key={transfer.id}
							actions={(
								<>
									<Button variant="contained" onClick={() => run(() => transfersApi.confirm(transfer.id))}>Confirm</Button>
									<Button variant="outlined" onClick={() => run(() => transfersApi.reject(transfer.id))}>Reject</Button>
								</>
							)}
						>
							<TransferSides transfer={transfer} currency={currency} />
						</ReviewRow>
					))}
				</Rows>
			</ReviewSection>

			{matches.length > 0 && (
				<ReviewSection
					title="Entered by hand, then imported"
					hint="These imported Transactions look like ones you entered by hand. Until you decide, only the imported one counts. Confirm merges them: the imported date and amount win, and your Category and note are kept."
				>
					<Rows>
						{matches.map((m) => (
							<ReviewRow
								key={m.id}
								actions={(
									<>
										<Button variant="contained" onClick={() => run(() => manualMatchesApi.confirm(m.id))}>Merge</Button>
										<Button variant="outlined" onClick={() => run(() => manualMatchesApi.reject(m.id))}>Keep both</Button>
									</>
								)}
							>
								<MatchComparison match={m} currency={currency} />
							</ReviewRow>
						))}
					</Rows>
				</ReviewSection>
			)}

			{missing.length > 0 && (
				<ReviewSection
					title="Other side not imported yet"
					hint="These Transfers have only one side, and their Period has ended. They still count as Transfers. Import the other Account to complete them."
				>
					<Rows>
						{missing.map(({ transfer }) => (
							<ReviewRow
								key={transfer.id}
								actions={<Button variant="outlined" onClick={() => run(() => transfersApi.reject(transfer.id))}>Unlink</Button>}
							>
								<TransferSides transfer={transfer} currency={currency} />
							</ReviewRow>
						))}
					</Rows>
				</ReviewSection>
			)}

			<PlannedReview currency={currency} review={review} transactions={transactions} run={run} />

			<LinkForm currency={currency} transactions={transactions} transfers={transfers} onLink={(a, b) => run(() => transfersApi.link(a, b))} />

			<ReviewSection title="Transfers">
				{transfers.length === 0 && <Hint>No Transfers yet.</Hint>}
				<Rows>
					{transfers.map((t) => (
						<ReviewRow
							key={t.id}
							actions={(
								<>
									<Typography variant="body2" color="textSecondary">
										{t.status === 'suggested' ? 'to review' : ORIGIN_LABEL[t.origin]}
									</Typography>
									<Button variant="outlined" onClick={() => run(() => transfersApi.reject(t.id))}>Unlink</Button>
								</>
							)}
						>
							<TransferSides transfer={t} currency={currency} />
						</ReviewRow>
					))}
				</Rows>
			</ReviewSection>
		</>
	)
}

function MatchComparison({ match, currency }: { match: ManualMatchView, currency: string }) {
	const rows = matchRows(match.manual_txn, match.imported_txn, (minor) => formatMinor(minor, currency))
	return (
		<Box sx={{ overflowX: 'auto' }}>
			<Typography variant="subtitle2" component="div">{match.imported_txn.account_name}</Typography>
			<Table aria-label={`${match.imported_txn.account_name}: entered by hand and imported`}>
				<TableHead>
					<TableRow>
						<TableCell />
						<TableCell>Entered by hand</TableCell>
						<TableCell>Imported</TableCell>
						<TableCell>After merging</TableCell>
					</TableRow>
				</TableHead>
				<TableBody>
					{rows.map((r) => (
						<TableRow key={r.label} sx={{ '&:last-child td, &:last-child th': { borderBottom: 0 } }}>
							<TableCell component="th" scope="row" sx={{ fontWeight: 'medium' }}>{r.label}</TableCell>
							<TableCell>{r.manual}</TableCell>
							<TableCell>{r.imported}</TableCell>
							<TableCell>{r.merged}</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</Box>
	)
}

function TransferSides({ transfer, currency }: { transfer: TransferView, currency: string }) {
	const amount = transfer.out_txn ? -transfer.out_txn.amount_minor : (transfer.in_txn?.amount_minor ?? 0)
	return (
		<Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
			<Box sx={{ flex: 1, minWidth: 0 }}>
				<Line>{`From: ${sideText(transfer.out_txn)}`}</Line>
				<Line>{`To: ${sideText(transfer.in_txn)}`}</Line>
			</Box>
			<Money minor={amount} currency={currency} />
		</Stack>
	)
}

type LinkProps = {
	currency: string
	transactions: TransactionView[]
	transfers: TransferView[]
	onLink: (a: string, b: string) => void
}

function LinkForm({ currency, transactions, transfers, onLink }: LinkProps) {
	const [firstId, setFirstId] = useState('')
	const [secondId, setSecondId] = useState('')
	const first = transactions.find((t) => t.id === firstId) ?? null
	// Any Transaction not yet in a Transfer with both sides can start a link.
	const linkable = useMemo(() => {
		const paired = new Set(
			transfers.filter((t) => t.out_txn_id && t.in_txn_id).flatMap((t) => [t.out_txn_id, t.in_txn_id]),
		)
		return transactions.filter((t) => !paired.has(t.id))
	}, [transactions, transfers])
	const candidates = first ? linkCandidates(first, transactions, transfers) : []
	const label = (t: TransactionView) => `${sideText(t)} · ${formatMinor(t.amount_minor, currency)}`

	function submit(e: React.FormEvent) {
		e.preventDefault()
		if (!firstId || !secondId) return
		onLink(firstId, secondId)
		setFirstId('')
		setSecondId('')
	}

	return (
		<ReviewSection title="Link a Transfer by hand" onSubmit={submit}>
			<Stack spacing={2} sx={{ alignItems: 'flex-start', pt: 1 }}>
				<TextField
					select
					fullWidth
					label="Transaction"
					value={first ? firstId : ''}
					onChange={(e) => {
						setFirstId(e.target.value)
						setSecondId('')
					}}
				>
					{linkable.length === 0 && <MenuItem value="" disabled>No Transactions</MenuItem>}
					{linkable.map((t) => <MenuItem key={t.id} value={t.id}>{label(t)}</MenuItem>)}
				</TextField>
				<TextField
					select
					fullWidth
					label="Its other side (another Account, the opposite direction)"
					value={secondId}
					onChange={(e) => setSecondId(e.target.value)}
					disabled={!first}
				>
					{candidates.length === 0 && <MenuItem value="" disabled>No matching Transactions</MenuItem>}
					{candidates.map((t) => <MenuItem key={t.id} value={t.id}>{label(t)}</MenuItem>)}
				</TextField>
				<Button type="submit" variant="contained" disabled={!firstId || !secondId}>Link as Transfer</Button>
			</Stack>
		</ReviewSection>
	)
}
