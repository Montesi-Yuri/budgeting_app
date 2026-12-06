import { useCallback, useEffect, useMemo, useState } from 'react'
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
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { AccountWithBalance, accountsApi, errorMessage, Forecast, forecastApi, ForecastPoint, WhatIfItem } from '@/shared/api'
import { localToday, periodLabel } from '@/shared/lib/periods'
import { useDataChanged, useWhenVisible } from '@/shared/hooks'
import { ErrorAlert, Money } from '@/shared/ui'
import { confidenceText, Horizon, HORIZONS, horizonText, netBars, pointLabels } from '../lib/forecast'
import { formatDifference, whatIfRequest } from '../lib/scenario'
import {
	addWhatIfItem,
	removeWhatIfItem,
	replaceWhatIfItem,
	switchWhatIfItem,
	updateForecastSession,
	useForecastSession,
} from '../lib/session'
import MakePlannedDialog from './MakePlannedDialog'
import ScenarioSection from './ScenarioSection'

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

/** A signed difference, red when negative. */
function Difference({ minor, currency }: { minor: number, currency: string }) {
	return (
		<Box
			component="span"
			sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', color: minor < 0 ? 'error.main' : 'text.secondary' }}
		>
			{formatDifference(minor, currency)}
		</Box>
	)
}

export default function ForecastPage({ currency }: { currency: string }) {
	const [forecast, setForecast] = useState<Forecast | null>(null)
	const [accounts, setAccounts] = useState<AccountWithBalance[]>([])
	const [error, setError] = useState<string | null>(null)
	// The What-if item being made a Planned item (its Scenario id), if any.
	const [converting, setConverting] = useState<string | null>(null)
	// Bumped to recalculate when the stored data changed but the request didn't.
	const [version, setVersion] = useState(0)
	// Kept outside the page, so they survive moving between pages until the app closes.
	const { horizon, scenario } = useForecastSession()
	// Only the enabled items are sent; editing or adding a switched-off item
	// doesn't change the request, so it doesn't recalculate.
	const requestJson = JSON.stringify(whatIfRequest(scenario))
	const whatIf = useMemo(() => JSON.parse(requestJson) as WhatIfItem[], [requestJson])

	const reload = useCallback(() => {
		let current = true
		forecastApi.get(localToday(), horizon, whatIf).then(
			(f) => {
				if (!current) return
				setForecast(f)
				setError(null)
			},
			(e) => current && setError(errorMessage(e)),
		)
		accountsApi.list().then((a) => current && setAccounts(a), (e) => current && setError(errorMessage(e)))
		// A reply for a horizon or Scenario the user has already changed is dropped.
		return () => {
			current = false
		}
	}, [horizon, whatIf])
	useEffect(reload, [reload, version])

	/** Check a What-if item with the core (on its own) before it goes into the Scenario. */
	const saveWhatIf = useCallback(async (id: string | null, item: WhatIfItem): Promise<string | null> => {
		try {
			await forecastApi.get(localToday(), horizon, [item])
		} catch (e) {
			return errorMessage(e)
		}
		if (id === null) addWhatIfItem(item)
		else replaceWhatIfItem(id, item)
		return null
	}, [horizon])

	// Recalculate on returning to the app and when a Sync applied changes.
	useWhenVisible(reload)
	useDataChanged(reload)

	const money = (minor: number) => <Money minor={minor} currency={currency} />

	const scenarioSection = (
		<ScenarioSection
			currency={currency}
			today={localToday()}
			accounts={accounts}
			scenario={scenario}
			onSave={saveWhatIf}
			onSwitch={switchWhatIfItem}
			onRemove={removeWhatIfItem}
			onMakePlanned={setConverting}
		/>
	)

	const convertingItem = scenario.find((s) => s.id === converting)
	// Saved as a Planned item: it leaves the Scenario so it isn't counted
	// twice, and the Forecast recalculates with the new Planned item (also
	// when the What-if item was switched off, so the request is unchanged).
	const makePlannedDialog = convertingItem && (
		<MakePlannedDialog
			currency={currency}
			accounts={accounts}
			item={convertingItem.item}
			onSaved={() => {
				removeWhatIfItem(convertingItem.id)
				setConverting(null)
				setVersion((v) => v + 1)
			}}
			onCancel={() => setConverting(null)}
		/>
	)

	// The Scenario stays reachable when it is what the core rejected (e.g. an
	// item's Account was deleted by a Sync), so the user can fix it.
	if (error) {
		return (
			<>
				<ErrorAlert message={error} />
				{scenario.length > 0 && <Box sx={{ mt: 2 }}>{scenarioSection}</Box>}
				{makePlannedDialog}
			</>
		)
	}
	if (!forecast) return <Typography color="textSecondary">Loading…</Typography>

	const lowConfidence = confidenceText(forecast.complete_periods)
	const labels = pointLabels(forecast)
	const bars = netBars(forecast.months.map((m) => m.net_position_minor))
	// Null with no enabled What-if items: the page is the Forecast alone.
	const withScenario = forecast.scenario

	const projection = (label: string, point: ForecastPoint, withPoint?: ForecastPoint) => (
		<Box sx={{ flex: '1 1 180px' }} aria-label={label} role="group">
			<Typography variant="body2" color="textSecondary">{label}</Typography>
			<Typography variant="h5" component="div" sx={{ fontWeight: 700 }}>{money(point.net_position_minor)}</Typography>
			{withPoint && (
				<>
					<Typography variant="body2" component="div">
						With Scenario:
						{' '}
						<Box component="span" sx={{ fontWeight: 600 }}>{money(withPoint.net_position_minor)}</Box>
					</Typography>
					<Typography variant="body2" component="div">
						Difference:
						{' '}
						<Difference minor={withPoint.net_position_minor - point.net_position_minor} currency={currency} />
					</Typography>
				</>
			)}
			{forecast.main_account_name && point.main_account_minor !== null && (
				<Typography variant="body2" color="textSecondary">
					{forecast.main_account_name}
					:
					{' '}
					{money(point.main_account_minor)}
					{withPoint && withPoint.main_account_minor !== null && withPoint.main_account_minor !== point.main_account_minor && (
						<>
							{' → '}
							{money(withPoint.main_account_minor)}
						</>
					)}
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
				<Stack direction="row" useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
					<Typography variant="body2" color="textSecondary" id="forecast-horizon-label">Look ahead</Typography>
					<ToggleButtonGroup
						exclusive
						size="small"
						value={horizon}
						onChange={(_, value: Horizon | null) => value !== null && updateForecastSession({ horizon: value })}
						aria-labelledby="forecast-horizon-label"
					>
						{HORIZONS.map((h) => (
							<ToggleButton key={h} value={h} aria-label={horizonText(h)}>{h}</ToggleButton>
						))}
					</ToggleButtonGroup>
					<Typography variant="body2" color="textSecondary">Periods</Typography>
				</Stack>
				<Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', columnGap: 4, rowGap: 1.5 }}>
					{projection('Net position today', forecast.today, withScenario?.today)}
					{projection(labels.endOfPeriod, forecast.end_of_period, withScenario?.end_of_period)}
					{projection(labels.endOfYear, forecast.end_of_year, withScenario?.end_of_year)}
					{projection(labels.endOfHorizon, forecast.end_of_horizon, withScenario?.end_of_horizon)}
				</Stack>
				{withScenario && (
					<Typography variant="body2" sx={{ mt: 2 }} aria-label="Spendable this Period">
						Spendable this Period:
						{' '}
						{money(withScenario.spendable_minor)}
						{', with the Scenario: '}
						<Box component="span" sx={{ fontWeight: 600 }}>{money(withScenario.spendable_with_scenario_minor)}</Box>
						{' '}
						(
						<Difference minor={withScenario.spendable_with_scenario_minor - withScenario.spendable_minor} currency={currency} />
						)
					</Typography>
				)}
			</Section>

			{scenarioSection}
			{makePlannedDialog}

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
							{withScenario && (
								<>
									<TableCell align="right">What-if items</TableCell>
									<TableCell align="right">Spendable change</TableCell>
									<TableCell align="right">Net position with Scenario</TableCell>
								</>
							)}
						</TableRow>
					</TableHead>
					<TableBody>
						{forecast.months.map((m, i) => (
							<TableRow key={m.period}>
								<TableCell component="th" scope="row" sx={{ whiteSpace: 'nowrap' }}>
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
								{withScenario && (
									<>
										<TableCell align="right">{money(withScenario.months[i].what_if_minor)}</TableCell>
										<TableCell align="right">
											<Difference minor={withScenario.months[i].spendable_change_minor} currency={currency} />
										</TableCell>
										<TableCell align="right" sx={{ fontWeight: 600 }}>{money(withScenario.months[i].net_position_minor)}</TableCell>
									</>
								)}
							</TableRow>
						))}
					</TableBody>
				</Table>
				<Note>
					Planned items are counted on their due dates, a yearly one in its own month. Transfers are not projected: they
					move money between Accounts without changing the Net position.
					{withScenario && (
						<>
							{' '}
							What-if items are counted on their due dates too, even when spread as Set-asides; the Spendable change is
							what they do to each Period&apos;s Spendable (their Set-asides instead, when spread).
						</>
					)}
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
