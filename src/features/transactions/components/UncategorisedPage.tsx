import { useCallback, useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import { Category, errorMessage, TransactionView, categoriesApi, transactionsApi } from '@/shared/api'
import { ErrorAlert } from '@/shared/ui'
import { CategorySelect } from '@/features/categories'
import TransactionSummary from './TransactionSummary'

/** Every Transaction without a Category, on any Account; pick a Category to assign it. */
export default function UncategorisedPage({ currency }: { currency: string }) {
	const [transactions, setTransactions] = useState<TransactionView[] | null>(null)
	const [categories, setCategories] = useState<Category[]>([])
	const [busy, setBusy] = useState<string | null>(null)
	const [error, setError] = useState<string | null>(null)

	const reload = useCallback(() => {
		transactionsApi.uncategorised().then(setTransactions, (e) => setError(errorMessage(e)))
	}, [])
	useEffect(() => {
		reload()
		categoriesApi.list().then(setCategories, (e) => setError(errorMessage(e)))
	}, [reload])

	async function assign(id: string, categoryId: string | null) {
		if (!categoryId) return
		setBusy(id)
		setError(null)
		try {
			await transactionsApi.setCategory(id, categoryId)
			reload()
		} catch (e) {
			setError(errorMessage(e))
		} finally {
			setBusy(null)
		}
	}

	return (
		<>
			<Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
				These Transactions have no Category yet. They still count towards your spending. A Category you choose here
				is never changed by a Rule.
			</Typography>
			<ErrorAlert message={error} />
			{transactions && transactions.length === 0 && <Typography color="textSecondary">Every Transaction has a Category.</Typography>}
			{transactions && transactions.length > 0 && (
				<Paper variant="outlined">
					<List disablePadding>
						{transactions.map((t, i) => (
							<ListItem key={t.id} divider={i < transactions.length - 1} sx={{ flexWrap: 'wrap', columnGap: 2, rowGap: 1 }}>
								<TransactionSummary t={t} currency={currency} showAccount />
								{/* On a narrow screen the picker wraps onto its own line under the Transaction. */}
								<Box sx={{ flex: '1 0 200px', maxWidth: { sm: 260 } }}>
									<CategorySelect
										aria-label={`Category for ${t.description}`}
										categories={categories}
										value={null}
										disabled={busy === t.id}
										onChange={(categoryId) => assign(t.id, categoryId)}
									/>
								</Box>
							</ListItem>
						))}
					</List>
				</Paper>
			)}
		</>
	)
}
