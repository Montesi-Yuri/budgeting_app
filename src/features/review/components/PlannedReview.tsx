import { useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { errorMessage, Fulfilment, fulfilmentApi, Occurrence, plannedApi, ReviewList, TransactionView } from '@/shared/api'
import { formatMinor } from '@/shared/lib/money'
import { localToday, periodOf } from '@/shared/lib/periods'
import { ErrorAlert, Money } from '@/shared/ui'
import { fulfilmentCandidates, linkableOccurrences } from '../lib/fulfilment'
import { sideText } from '../lib/review'
import { Hint, Line, ReviewRow, ReviewSection, Rows } from './ReviewSection'

type Props = {
	currency: string
	review: ReviewList | null
	transactions: TransactionView[]
	/** Run a change, then refresh the review list. */
	run: (action: () => Promise<unknown>) => void
}

/** The Planned item parts of the review list: fulfilments and occurrences still expected. */
export default function PlannedReview({ currency, review, transactions, run }: Props) {
	const [fulfilments, setFulfilments] = useState<Fulfilment[]>([])
	const [thisPeriod, setThisPeriod] = useState<Occurrence[]>([])
	const [error, setError] = useState<string | null>(null)

	// Reloaded whenever the review list is (after every decision).
	useEffect(() => {
		Promise.all([fulfilmentApi.list(), plannedApi.periodGet(periodOf(localToday()))]).then(
			([f, plan]) => {
				setFulfilments(f)
				setThisPeriod(plan.occurrences)
				setError(null)
			},
			(e) => setError(errorMessage(e)),
		)
	}, [review])

	const suggestions = review?.items.flatMap((i) => (i.kind === 'fulfilment_suggestion' ? [i.fulfilment] : [])) ?? []
	const overdue = review?.items.flatMap((i) => (i.kind === 'still_expected' ? [i.occurrence] : [])) ?? []

	return (
		<>
			<ErrorAlert message={error} />
			<ReviewSection
				title="Planned items that arrived"
				hint="The actual amount replaces the planned one. Until you decide, a Suggestion counts as fulfilled."
			>
				{review && suggestions.length === 0 && <Hint>Nothing to review.</Hint>}
				<Rows>
					{suggestions.map((f) => (
						<ReviewRow
							key={f.id}
							actions={(
								<>
									<Button variant="contained" onClick={() => run(() => fulfilmentApi.confirm(f.id))}>Confirm</Button>
									<Button variant="outlined" onClick={() => run(() => fulfilmentApi.unlink(f.id))}>Reject</Button>
								</>
							)}
						>
							<FulfilmentText fulfilment={f} currency={currency} />
						</ReviewRow>
					))}
				</Rows>
			</ReviewSection>

			{overdue.length > 0 && (
				<ReviewSection
					title="Still expected: skipped or arrives later?"
					hint="Their Period has ended and nothing has arrived for them yet."
				>
					<Rows>
						{overdue.map((o) => (
							<StillExpected key={o.id} occurrence={o} currency={currency} run={run} />
						))}
					</Rows>
				</ReviewSection>
			)}

			<LinkForm
				currency={currency}
				occurrences={linkableOccurrences(thisPeriod, overdue)}
				transactions={transactions}
				fulfilments={fulfilments}
				onLink={(o, txnId) => run(() => fulfilmentApi.link(o.planned_item_id, o.scheduled_date, txnId))}
			/>

			{fulfilments.length > 0 && (
				<ReviewSection title="Fulfilled Planned items">
					<Rows>
						{fulfilments.map((f) => (
							<ReviewRow
								key={f.id}
								actions={(
									<>
										<Typography variant="body2" color="textSecondary">
											{f.status === 'suggested' ? 'to review' : 'confirmed'}
										</Typography>
										<Button variant="outlined" onClick={() => run(() => fulfilmentApi.unlink(f.id))}>Unlink</Button>
									</>
								)}
							>
								<FulfilmentText fulfilment={f} currency={currency} />
							</ReviewRow>
						))}
					</Rows>
				</ReviewSection>
			)}
		</>
	)
}

function FulfilmentText({ fulfilment, currency }: { fulfilment: Fulfilment, currency: string }) {
	return (
		<Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
			<Box sx={{ flex: 1, minWidth: 0 }}>
				<Line>
					{`${fulfilment.description}, due ${fulfilment.due_date}: planned ${formatMinor(fulfilment.planned_amount_minor, currency)}`}
				</Line>
				<Line>{`Arrived: ${sideText(fulfilment.transaction)}`}</Line>
			</Box>
			<Money minor={fulfilment.transaction.amount_minor} currency={currency} />
		</Stack>
	)
}

function StillExpected({ occurrence, currency, run }: { occurrence: Occurrence, currency: string } & Pick<Props, 'run'>) {
	const [newDate, setNewDate] = useState(localToday())
	const moved = occurrence.due_date !== occurrence.scheduled_date
	return (
		<ReviewRow
			actions={(
				<>
					<Button variant="outlined" onClick={() => run(() => fulfilmentApi.skip(occurrence.planned_item_id, occurrence.scheduled_date))}>
						Skipped
					</Button>
					<TextField
						type="date"
						label="New expected date"
						value={newDate}
						onChange={(e) => setNewDate(e.target.value)}
						slotProps={{ inputLabel: { shrink: true } }}
					/>
					<Button
						variant="outlined"
						disabled={!newDate}
						onClick={() =>
							run(() => fulfilmentApi.arrivesLater(occurrence.planned_item_id, occurrence.scheduled_date, newDate))}
					>
						Arrives later
					</Button>
				</>
			)}
		>
			<Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
				<Box sx={{ flex: 1, minWidth: 0 }}>
					<Line>
						{`${occurrence.description}, expected ${occurrence.due_date}`}
						{moved && ` (moved from ${occurrence.scheduled_date})`}
					</Line>
				</Box>
				<Money minor={occurrence.amount_minor} currency={currency} />
			</Stack>
		</ReviewRow>
	)
}

type LinkProps = {
	currency: string
	occurrences: Occurrence[]
	transactions: TransactionView[]
	fulfilments: Fulfilment[]
	onLink: (occurrence: Occurrence, txnId: string) => void
}

function LinkForm({ currency, occurrences, transactions, fulfilments, onLink }: LinkProps) {
	const [occurrenceId, setOccurrenceId] = useState('')
	const [txnId, setTxnId] = useState('')
	const chosen = occurrences.find((o) => o.id === occurrenceId) ?? null
	const candidates = chosen ? fulfilmentCandidates(chosen, transactions, fulfilments) : []

	function submit(e: React.FormEvent) {
		e.preventDefault()
		if (!chosen || !txnId) return
		onLink(chosen, txnId)
		setOccurrenceId('')
		setTxnId('')
	}

	return (
		<ReviewSection title="Link to a Planned item by hand" onSubmit={submit}>
			<Stack spacing={2} sx={{ alignItems: 'flex-start', pt: 1 }}>
				<TextField
					select
					fullWidth
					label="Expected occurrence"
					value={chosen ? occurrenceId : ''}
					onChange={(e) => {
						setOccurrenceId(e.target.value)
						setTxnId('')
					}}
				>
					{occurrences.length === 0 && <MenuItem value="" disabled>No occurrences expected</MenuItem>}
					{occurrences.map((o) => (
						<MenuItem key={o.id} value={o.id}>
							{`${o.description} · ${o.due_date} · ${formatMinor(o.amount_minor, currency)}`}
						</MenuItem>
					))}
				</TextField>
				<TextField
					select
					fullWidth
					label="The Transaction that fulfils it (same Account and direction)"
					value={txnId}
					onChange={(e) => setTxnId(e.target.value)}
					disabled={!chosen}
				>
					{candidates.length === 0 && <MenuItem value="" disabled>No matching Transactions</MenuItem>}
					{candidates.map((t) => (
						<MenuItem key={t.id} value={t.id}>
							{`${sideText(t)} · ${formatMinor(t.amount_minor, currency)}`}
						</MenuItem>
					))}
				</TextField>
				<Button type="submit" variant="contained" disabled={!chosen || !txnId}>Link</Button>
			</Stack>
		</ReviewSection>
	)
}
