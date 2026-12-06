import { useCallback, useEffect, useState } from 'react'
import Link from '@mui/material/Link'
import { categoriesApi, Category, errorMessage, PeriodSummary, summaryApi } from '@/shared/api'
import { formatMinor } from '@/shared/lib/money'
import { periodLabel } from '@/shared/lib/periods'
import { useDataChanged, useWhenVisible } from '@/shared/hooks'
import { ErrorAlert } from '@/shared/ui'
import type { TransactionFilter } from '@/features/transactions'
import { useShownPeriod } from '../hooks/useShownPeriod'
import { categoryTotalsTable, transactionsFilter, uncategorisedNote } from '../lib/categoryTotals'
import CategoryTotals from './CategoryTotals'
import { HomeCard, Muted } from './homeUi'
import IncomeExpenses from './IncomeExpenses'
import PeriodHeader from './PeriodHeader'

type Props = {
	currency: string
	/** Opens the Uncategorised view. */
	onOpenUncategorised: () => void
	/** Opens the Transactions page on All Accounts with `filter`. */
	onOpenTransactions: (filter: TransactionFilter) => void
}

/** The PC's Home: where the money went in a Period, from its actual Transactions on all Accounts. */
export default function HomePage({ currency, onOpenUncategorised, onOpenTransactions }: Props) {
	const { current, period, setPeriod } = useShownPeriod()
	const [summary, setSummary] = useState<PeriodSummary | null>(null)
	const [categories, setCategories] = useState<Category[]>([])
	const [error, setError] = useState<string | null>(null)

	const reload = useCallback(() => {
		Promise.all([summaryApi.periodSummaryGet(period), categoriesApi.list()]).then(
			([s, c]) => {
				setSummary(s)
				setCategories(c)
				setError(null)
			},
			(e) => setError(errorMessage(e)),
		)
	}, [period])
	useEffect(reload, [reload])
	// Recalculate on returning to the app and when a Sync batch is applied.
	useWhenVisible(reload)
	useDataChanged(reload)

	const shown = summary && summary.period === period ? summary : null
	const note = shown && uncategorisedNote(shown.uncategorised_count, formatMinor(shown.uncategorised_minor, currency))
	const empty = shown && shown.income_minor === 0 && shown.expenses_minor === 0 && shown.categories.length === 0

	return (
		<>
			<PeriodHeader period={period} current={current} onChange={setPeriod} />
			<ErrorAlert message={error} />
			{shown && !empty && (
				<HomeCard title="Income and Expenses">
					<IncomeExpenses summary={shown} currency={currency} />
				</HomeCard>
			)}
			{shown && (
				<HomeCard title="Category totals">
					{empty
						? <Muted>{`No Income or Expenses in ${periodLabel(period)}`}</Muted>
						: (
								<CategoryTotals
									table={categoryTotalsTable(shown.categories, categories)}
									currency={currency}
									onOpen={(row) => onOpenTransactions(transactionsFilter(row, period))}
								/>
							)}
					{note && (
						<Muted sx={{ mt: 1.5 }}>
							{`${note}. `}
							<Link component="button" variant="body2" onClick={onOpenUncategorised} sx={{ verticalAlign: 'baseline' }}>
								Categorise them
							</Link>
						</Muted>
					)}
				</HomeCard>
			)}
		</>
	)
}
