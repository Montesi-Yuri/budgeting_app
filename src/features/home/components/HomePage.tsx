import { useCallback, useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { errorMessage, PeriodPlan, PeriodSpendable, plannedApi, SavingsProgress, spendableApi } from '@/shared/api'
import { formatMinor } from '@/shared/lib/money'
import { dayLabel, localToday, periodLabel, periodOf, shiftPeriod } from '@/shared/lib/periods'
import { useDataChanged, useWhenVisible } from '@/shared/hooks'
import { ErrorAlert, Money } from '@/shared/ui'
import { scheduleLabel } from '@/features/planned'
import { Breakdown, HomeCard, Muted } from './homeUi'

/** Re-check the date this often, so the Week and days left move at midnight. */
const CLOCK_TICK_MS = 60_000

export default function HomePage({ currency }: { currency: string }) {
	const [today, setToday] = useState(localToday)
	const current = periodOf(today)
	const [period, setPeriod] = useState(current)
	const [data, setData] = useState<PeriodSpendable | null>(null)
	const [plan, setPlan] = useState<PeriodPlan | null>(null)
	const [savings, setSavings] = useState<SavingsProgress | null>(null)
	const [error, setError] = useState<string | null>(null)

	const reload = useCallback(() => {
		Promise.all([spendableApi.spendableGet(period, today), plannedApi.periodGet(period), spendableApi.savingsProgressGet(period)]).then(
			([d, p, s]) => {
				setData(d)
				setPlan(p)
				setSavings(s)
				setError(null)
			},
			(e) => setError(errorMessage(e)),
		)
	}, [period, today])
	useEffect(reload, [reload])

	// Recalculate whenever data may have changed: on returning to the app, and
	// when a Sync batch is applied (the shell emits "data://changed").
	useWhenVisible(() => {
		setToday(localToday())
		reload()
	})
	useDataChanged(reload)
	useEffect(() => {
		const timer = window.setInterval(() => setToday(localToday()), CLOCK_TICK_MS)
		return () => window.clearInterval(timer)
	}, [])

	// When the date moves into a new Period, follow it if the user was on the current one.
	const [shownCurrent, setShownCurrent] = useState(current)
	if (shownCurrent !== current) {
		setShownCurrent(current)
		if (period === shownCurrent) setPeriod(current)
	}

	const money = (minor: number) => <Money minor={minor} currency={currency} />
	const isCurrent = period === current

	return (
		<>
			<Stack
				direction="row"
				useFlexGap
				sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 2 }}
			>
				<Typography variant="h5" component="h1">{periodLabel(period)}</Typography>
				<Stack direction="row" spacing={1}>
					<Button variant="outlined" onClick={() => setPeriod(shiftPeriod(period, -1))} aria-label="Previous Period">
						‹ Previous
					</Button>
					{!isCurrent && <Button variant="outlined" onClick={() => setPeriod(current)}>This Period</Button>}
					<Button
						variant="outlined"
						onClick={() => setPeriod(shiftPeriod(period, 1))}
						disabled={isCurrent}
						aria-label="Next Period"
					>
						Next ›
					</Button>
				</Stack>
			</Stack>
			<ErrorAlert message={error} />

			{data && data.period === period && (
				<>
					<HomeCard label="Spendable">
						<Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', columnGap: 4, rowGap: 2 }}>
							<Box sx={{ flex: '1 1 200px' }}>
								<Muted>{isCurrent ? 'Spendable this Period' : 'Spendable at the end of the Period'}</Muted>
								<Typography variant="h4" component="div" sx={{ fontWeight: 700 }}>{money(data.spendable_minor)}</Typography>
							</Box>
							{data.weekly && (
								<Box sx={{ flex: '1 1 200px' }}>
									<Muted>
										{`Weekly Spendable · ${dayLabel(data.weekly.week_first_day)} – ${dayLabel(data.weekly.week_last_day)}`}
									</Muted>
									<Typography variant="h5" component="div" sx={{ fontWeight: 700 }}>
										{money(data.weekly.amount_minor)}
									</Typography>
									<Muted>
										{`${data.weekly.days_left_in_week} of the ${data.weekly.days_left_in_period} days left in the Period`}
									</Muted>
								</Box>
							)}
						</Stack>
					</HomeCard>

					<HomeCard title="How it is calculated">
						<Breakdown
							label="How it is calculated"
							rows={[
								{ key: 'income', label: 'Income', amount: money(data.income_minor) },
								{ key: 'expenses', label: 'Expenses (Refunds included)', amount: money(data.expenses_minor) },
								{ key: 'uncategorised', label: 'Uncategorised', amount: money(data.uncategorised_minor) },
								{ key: 'expected-income', label: 'Expected Income (Planned items)', amount: money(data.expected_income_minor) },
								{
									key: 'expected-expenses',
									label: 'Expected Expenses (Planned items)',
									amount: money(data.expected_expenses_minor),
								},
								{ key: 'set-asides', label: 'Set-asides', amount: money(data.set_asides_minor) },
								...(data.covered_by_set_asides_minor !== 0
									? [{
											key: 'covered',
											label: 'Paid from Set-asides (already set aside)',
											amount: money(data.covered_by_set_asides_minor),
										}]
									: []),
								{ key: 'savings', label: 'Savings target', amount: money(-data.savings_target_minor) },
								{ key: 'spendable', label: 'Spendable', amount: money(data.spendable_minor), total: true },
							]}
						/>
						<Muted sx={{ mt: 1.5 }}>Each Period starts fresh. The Savings target is set in Settings.</Muted>
					</HomeCard>

					{savings && savings.period === period && (
						<HomeCard title="Savings">
							<Breakdown
								label="Savings"
								rows={[
									{ key: 'target', label: 'Savings target', amount: money(savings.target_minor) },
									{
										key: 'transferred',
										label: `Transferred into savings Accounts${isCurrent ? ' so far' : ''}`,
										amount: money(savings.transferred_minor),
									},
								]}
							/>
							{savings.target_minor > 0 && (
								<LinearProgress
									variant="determinate"
									value={(Math.max(0, Math.min(savings.transferred_minor, savings.target_minor)) / savings.target_minor) * 100}
									aria-label="Savings target reached"
									sx={{ mt: 1.5, height: 8, borderRadius: 1 }}
								/>
							)}
						</HomeCard>
					)}

					{plan && plan.period === period && (
						<HomeCard title="Planned this Period">
							{plan.occurrences.length === 0 && plan.set_asides.length === 0 && (
								<Muted>Nothing planned. Add Planned items to see expected Income and Expenses here.</Muted>
							)}
							{plan.occurrences.length > 0 && (
								<Breakdown
									label="Planned this Period"
									rows={plan.occurrences.map((o) => ({
										key: `${o.planned_item_id}-${o.due_date}`,
										label: (
											<>
												{`${dayLabel(o.due_date)} · ${o.description}`}
												{o.set_aside && (
													<Chip
														size="small"
														variant="outlined"
														label="covered by its Set-aside"
														sx={{ ml: 1, color: 'text.secondary' }}
													/>
												)}
											</>
										),
										amount: money(o.amount_minor),
									}))}
								/>
							)}
							{plan.set_asides.length > 0 && (
								<>
									<Typography variant="h6" component="h2" sx={{ mt: 2, mb: 1 }}>Set-asides</Typography>
									<Breakdown
										label="Set-asides"
										rows={plan.set_asides.map((a) => ({
											key: a.planned_item_id,
											label: (
												<>
													{a.description}
													{' '}
													<Typography component="span" variant="body2" color="textSecondary">
														{`${formatMinor(a.item_amount_minor, currency)} ${scheduleLabel(a.schedule).toLowerCase()}`}
													</Typography>
												</>
											),
											amount: money(a.amount_minor),
										}))}
									/>
								</>
							)}
						</HomeCard>
					)}
				</>
			)}
		</>
	)
}
