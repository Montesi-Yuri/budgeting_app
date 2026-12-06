import { useEffect, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Container from '@mui/material/Container'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { errorMessage, reviewApi, settingsApi } from '@/shared/api'
import { localToday } from '@/shared/lib/periods'
import { useDataChanged } from '@/shared/hooks'
import { ConfirmProvider, NotifyProvider } from '@/shared/ui'
import { ReviewPage } from '@/features/review'
import { AccountsPage } from '@/features/accounts'
import { BudgetsPage } from '@/features/budgets'
import { CategoriesPage } from '@/features/categories'
import { SettingsPage } from '@/features/settings'
import { ForecastPage } from '@/features/forecast'
import { ImportPage } from '@/features/imports'
import { HomePage, PhoneHome, SpendablePage } from '@/features/home'
import { PlannedItemsPage } from '@/features/planned'
import { RulesPage } from '@/features/rules'
import { showInAllAccounts, TransactionsPage, UncategorisedPage } from '@/features/transactions'
import AppShell from './AppShell'
import { createAppTheme } from './theme'
import { View, viewsToRefresh } from './views'
import Welcome from './Welcome'

export default function App() {
	// undefined = loading, null = not chosen yet (first launch)
	const [currency, setCurrency] = useState<string | null | undefined>(undefined)
	const [view, setView] = useState<View>('home')
	const [error, setError] = useState<string | null>(null)
	// The phone build gets the phone layout, touch-sized controls and the QR scanner. undefined = not known yet.
	const [mobile, setMobile] = useState<boolean | undefined>(undefined)
	const theme = useMemo(() => createAppTheme(mobile ?? false), [mobile])

	// Bumped when a Sync changed what a view shows, so the view refetches.
	const [refreshed, setRefreshed] = useState<Partial<Record<View, number>>>({})

	// The "to review" badge: refreshed on every navigation, after a Sync and
	// after a decision on the review page.
	const [pending, setPending] = useState(0)
	const loadPending = () => reviewApi.list(localToday()).then((r) => setPending(r.pending_count), () => {})
	useEffect(() => {
		if (currency) void loadPending()
	}, [currency, view])

	const loadCurrency = () => settingsApi.currencyGet().then(setCurrency, (e) => setError(errorMessage(e)))
	useEffect(() => {
		void loadCurrency()
		settingsApi.appInfo().then((info) => setMobile(info.mobile), () => setMobile(false))
	}, [])

	useDataChanged(({ entities }) => {
		if (entities.includes('setting')) settingsApi.currencyGet().then(setCurrency, () => {})
		void loadPending()
		setRefreshed((r) => {
			const next = { ...r }
			for (const v of viewsToRefresh(entities)) next[v] = (next[v] ?? 0) + 1
			return next
		})
	})

	async function chooseCurrency(code: string) {
		await settingsApi.currencySet(code)
		setCurrency(code)
	}

	return (
		<ThemeProvider theme={theme}>
			<CssBaseline />
			<NotifyProvider>
				<ConfirmProvider>{content()}</ConfirmProvider>
			</NotifyProvider>
		</ThemeProvider>
	)

	function content() {
		if (error) {
			return (
				<Container component="main" sx={{ py: 3 }}>
					<Alert severity="error">{error}</Alert>
				</Container>
			)
		}
		if (currency === undefined || mobile === undefined) {
			return (
				<Container component="main" sx={{ py: 3 }}>
					<Typography color="textSecondary">Loading…</Typography>
				</Container>
			)
		}

		if (currency === null) return <Welcome mobile={mobile} onReady={() => void loadCurrency()} onCurrencyChosen={chooseCurrency} />

		return (
			<AppShell mobile={mobile} view={view} onNavigate={setView} pending={pending} pageKey={`${view}-${refreshed[view] ?? 0}`}>
				{view === 'home' && (mobile
					? <PhoneHome currency={currency} />
					: (
							<HomePage
								currency={currency}
								onOpenUncategorised={() => setView('uncategorised')}
								onOpenTransactions={(filter) => {
									showInAllAccounts(filter)
									setView('transactions')
								}}
							/>
						))}
				{view === 'spendable' && <SpendablePage currency={currency} />}
				{view === 'forecast' && <ForecastPage currency={currency} />}
				{view === 'review' && <ReviewPage currency={currency} onChanged={() => void loadPending()} />}
				{view === 'accounts' && <AccountsPage currency={currency} />}
				{view === 'transactions' && <TransactionsPage currency={currency} />}
				{view === 'uncategorised' && <UncategorisedPage currency={currency} />}
				{view === 'categories' && <CategoriesPage />}
				{view === 'settings' && <SettingsPage currency={currency} onCurrencyChange={chooseCurrency} onRestored={() => void loadCurrency()} />}
				{view === 'budgets' && <BudgetsPage currency={currency} />}
				{view === 'import' && <ImportPage currency={currency} />}
				{view === 'planned' && <PlannedItemsPage currency={currency} />}
				{view === 'rules' && <RulesPage currency={currency} />}
			</AppShell>
		)
	}
}
