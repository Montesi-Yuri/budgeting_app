import { useCallback, useEffect, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Divider from '@mui/material/Divider'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import { useTheme } from '@mui/material/styles'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { AccountWithBalance, accountsApi, errorMessage, Forecast, forecastApi, ScenarioForecast, WhatIfItem } from '@/shared/api'
import { formatMinor } from '@/shared/lib/money'
import { localToday } from '@/shared/lib/periods'
import { useDataChanged, useWhenVisible } from '@/shared/hooks'
import { Donut, ErrorAlert, Money } from '@/shared/ui'
import { confidenceText, pointLabels, scenarioResults } from '../lib/forecast'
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
			horizon={horizon}
			onHorizonChange={(h) => updateForecastSession({ horizon: h })}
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
				<Box sx={{ mt: 2 }}>{scenarioSection}</Box>
				{makePlannedDialog}
			</>
		)
	}
	if (!forecast) return <Typography color="textSecondary">Loading…</Typography>

	const lowConfidence = confidenceText(forecast.complete_periods)
	const labels = pointLabels(forecast)

	const netPositionAt = (label: string, minor: number) => (
		<Box sx={{ flex: '1 1 160px' }} aria-label={label} role="group">
			<Typography variant="body2" color="textSecondary">{label}</Typography>
			<Typography variant="h5" component="div" sx={{ fontWeight: 700 }}>{money(minor)}</Typography>
		</Box>
	)

	return (
		<>
			{lowConfidence && <Alert severity="warning" role="status" sx={{ mb: 2 }}>{lowConfidence}</Alert>}

			{scenarioSection}
			{makePlannedDialog}

			<Section title="Net position" label="Net position">
				<Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', columnGap: 4, rowGap: 1.5 }}>
					{netPositionAt('Today', forecast.today.net_position_minor)}
					{netPositionAt(labels.endOfPeriod, forecast.end_of_period.net_position_minor)}
					{netPositionAt(labels.endOfYear, forecast.end_of_year.net_position_minor)}
				</Stack>
				<Typography variant="body2" color="textSecondary" sx={{ mt: 1.5 }}>
					Only what is expected after today counts. Transfers aren&apos;t projected.
				</Typography>
			</Section>

			{/* Null with no switched-on What-if item: then there is nothing to compare. */}
			{forecast.scenario && <Results forecast={forecast} scenario={forecast.scenario} currency={currency} />}
		</>
	)
}

/** The Scenario's effect from today to the end of the horizon: a donut, a breakdown and a monthly table. */
function Results({ forecast, scenario, currency }: { forecast: Forecast, scenario: ScenarioForecast, currency: string }) {
	const { palette } = useTheme()
	const results = scenarioResults(forecast, scenario)
	const money = (minor: number) => <Money minor={minor} currency={currency} />
	const { income_minor: income, expenses_minor: expenses, expected_saved_minor: savedWith } = results.withScenario
	const slices = [
		{ label: 'Income', value: income, color: palette.success.main },
		// Expenses are negative: the slice is their size.
		{ label: 'Expenses', value: -expenses, color: palette.error.main },
	]
	const donutLabel = [
		`Income ${formatMinor(income, currency)}`,
		`Expenses ${formatMinor(expenses, currency)}`,
		`Expected saved ${formatMinor(savedWith, currency)}`,
	].join(', ')

	const row = (label: React.ReactNode, amount: React.ReactNode, bold = false, dot?: string) => (
		<Stack direction="row" spacing={3} sx={{ justifyContent: 'space-between', alignItems: 'baseline', fontWeight: bold ? 700 : undefined }}>
			<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
				{dot && <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: dot, flexShrink: 0 }} />}
				<Box component="span" sx={{ whiteSpace: 'nowrap' }}>{label}</Box>
			</Stack>
			<Box component="span" sx={{ whiteSpace: 'nowrap' }}>{amount}</Box>
		</Stack>
	)

	return (
		<Section title="With the Scenario" label="With the Scenario">
			<Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>{results.caption}</Typography>
			<Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 5, mb: 3 }}>
				<Donut slices={slices} label={donutLabel}>
					<Typography variant="body2" color="textSecondary">Expected saved</Typography>
					<Typography variant="h6" component="div" sx={{ fontWeight: 700 }}>{money(savedWith)}</Typography>
				</Donut>
				<Stack spacing={1.25} aria-label="Breakdown" role="group" sx={{ flex: '0 1 440px', minWidth: 300 }}>
					{row('Income', money(income), false, palette.success.main)}
					{row('Expenses', money(expenses), false, palette.error.main)}
					<Divider />
					{row('Expected saved without the Scenario', money(results.expected_saved_minor))}
					{row('What-if items', <Difference minor={results.what_if_minor} currency={currency} />)}
					{row('Expected saved with the Scenario', money(savedWith), true)}
					<Divider />
					{row(
						'Spendable this Period',
						<>
							{money(results.spendable.without_minor)}
							{' → '}
							{money(results.spendable.with_minor)}
							{' '}
							(
							<Difference minor={results.spendable.change_minor} currency={currency} />
							)
						</>,
					)}
				</Stack>
			</Stack>
			<Table size="small" aria-label="Expected saved each Period" sx={{ '& .MuiTableCell-root': { px: 1.25 } }}>
				<TableHead sx={{ '& th': { whiteSpace: 'nowrap' } }}>
					<TableRow>
						<TableCell>Period</TableCell>
						<TableCell align="right">Expected saved</TableCell>
						<TableCell align="right">What-if items</TableCell>
						<TableCell align="right">Expected saved with Scenario</TableCell>
						<TableCell align="right">Net position with Scenario</TableCell>
					</TableRow>
				</TableHead>
				<TableBody>
					{results.rows.map((r) => (
						<TableRow key={r.period}>
							<TableCell component="th" scope="row" sx={{ whiteSpace: 'nowrap' }}>{r.label}</TableCell>
							<TableCell align="right">{money(r.expected_saved_minor)}</TableCell>
							<TableCell align="right"><Difference minor={r.what_if_minor} currency={currency} /></TableCell>
							<TableCell align="right">{money(r.expected_saved_with_minor)}</TableCell>
							<TableCell align="right" sx={{ fontWeight: 600 }}>{money(r.net_with_minor)}</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</Section>
	)
}
