import { useCallback, useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { errorMessage, Forecast, forecastApi, ForecastPoint } from '@/shared/api'
import { localToday, periodLabel } from '@/shared/lib/periods'
import { useDataChanged, useWhenVisible } from '@/shared/hooks'
import { ErrorAlert, Money } from '@/shared/ui'
import { confidenceText, netBars } from '../lib/forecast'

function Section({ title, label, children }: { title?: string, label?: string, children: React.ReactNode }) {
	return (
		<Paper component="section" variant="outlined" aria-label={label} sx={{ p: 2, mb: 2 }}>
			{title && <Typography variant="h6" component="h2" sx={{ mb: 1 }}>{title}</Typography>}
			{children}
		</Paper>
	)
}

function Note({ children }: { children: React.ReactNode }) {
	return <Typography variant="body2" color="textSecondary" sx={{ mt: 1.5 }}>{children}</Typography>
}

/** Planned items and Everyday spending: hidden on narrow screens, as before. */
const wideOnly = { display: { xs: 'none', sm: 'table-cell' } }

export default function ForecastPage({ currency }: { currency: string }) {
	const [forecast, setForecast] = useState<Forecast | null>(null)
	const [error, setError] = useState<string | null>(null)

	const reload = useCallback(() => {
		forecastApi.get(localToday()).then(
			(f) => {
				setForecast(f)
				setError(null)
			},
			(e) => setError(errorMessage(e)),
		)
	}, [])
	useEffect(reload, [reload])

	// Recalculate on returning to the app and when a Sync applied changes.
	useWhenVisible(reload)
	useDataChanged(reload)

	const money = (minor: number) => <Money minor={minor} currency={currency} />

	if (error) return <ErrorAlert message={error} />
	if (!forecast) return <Typography color="textSecondary">Loading…</Typography>

	const lowConfidence = confidenceText(forecast.complete_periods)
	const endOfPeriodLabel = `End of ${periodLabel(forecast.end_of_period.date.slice(0, 7))}`
	const endOfYearLabel = `End of ${forecast.end_of_year.date.slice(0, 4)}`
	const bars = netBars(forecast.months.map((m) => m.net_position_minor))

	const projection = (label: string, point: ForecastPoint) => (
		<Box sx={{ flex: '1 1 180px' }}>
			<Typography variant="body2" color="textSecondary">{label}</Typography>
			<Typography variant="h5" component="div" sx={{ fontWeight: 700 }}>{money(point.net_position_minor)}</Typography>
			{forecast.main_account_name && point.main_account_minor !== null && (
				<Typography variant="body2" color="textSecondary">
					{forecast.main_account_name}
					:
					{' '}
					{money(point.main_account_minor)}
				</Typography>
			)}
		</Box>
	)

	return (
		<>
			{lowConfidence && (
				<Alert severity="warning" role="status" sx={{ mb: 2 }}>
					{lowConfidence}
					{' '}
					Everyday spending without a Budget is estimated from the history there is.
				</Alert>
			)}

			<Section label="Projected Net position">
				<Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', columnGap: 4, rowGap: 1.5 }}>
					{projection('Net position today', forecast.today)}
					{projection(endOfPeriodLabel, forecast.end_of_period)}
					{projection(endOfYearLabel, forecast.end_of_year)}
				</Stack>
			</Section>

			<Section title="Month by month">
				<Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
					Projected Net position at the end of each Period
				</Typography>
				<Table aria-label="Projected Net position at the end of each Period">
					<TableHead>
						<TableRow>
							<TableCell>Period</TableCell>
							<TableCell align="right" sx={wideOnly}>Planned items</TableCell>
							<TableCell align="right" sx={wideOnly}>Everyday spending</TableCell>
							<TableCell align="right">Net position</TableCell>
						</TableRow>
					</TableHead>
					<TableBody>
						{forecast.months.map((m, i) => (
							<TableRow key={m.period}>
								<TableCell component="th" scope="row">
									{periodLabel(m.period)}
									<LinearProgress
										variant="determinate"
										value={bars[i].percent}
										color={bars[i].negative ? 'error' : 'primary'}
										aria-hidden="true"
										sx={{ mt: 0.5, height: 8, borderRadius: 1, minWidth: 80 }}
									/>
								</TableCell>
								<TableCell align="right" sx={wideOnly}>{money(m.planned_minor)}</TableCell>
								<TableCell align="right" sx={wideOnly}>{money(-m.everyday_minor)}</TableCell>
								<TableCell align="right">{money(m.net_position_minor)}</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
				<Note>
					Planned items are counted on their due dates, a yearly one in its own month. Transfers are not projected: they
					move money between Accounts without changing the Net position.
				</Note>
			</Section>

			<Section title="Everyday spending this Period">
				{forecast.everyday.length === 0
					? (
							<Typography variant="body2" color="textSecondary">
								No everyday spending expected yet. Add Budgets, or import a few Periods of Transactions.
							</Typography>
						)
					: (
							<Table aria-label="Everyday spending this Period">
								<TableHead>
									<TableRow>
										<TableCell>Category</TableCell>
										<TableCell align="right">Per Period</TableCell>
										<TableCell align="right">Still expected</TableCell>
									</TableRow>
								</TableHead>
								<TableBody>
									{forecast.everyday.map((e) => (
										<TableRow key={e.category_id ?? 'uncategorised'}>
											<TableCell>
												{e.name}
												{' '}
												<Chip
													size="small"
													variant="outlined"
													label={e.source === 'budget' ? 'Budget' : 'average of last 3 Periods'}
													sx={{ ml: 0.5, color: 'text.secondary' }}
												/>
											</TableCell>
											<TableCell align="right">{money(-e.per_period_minor)}</TableCell>
											<TableCell align="right">{money(-e.left_this_period_minor)}</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						)}
				<Note>
					Categories with a Planned item are left out, so they aren't counted twice. In later Periods the whole amount is
					expected.
				</Note>
			</Section>
		</>
	)
}
