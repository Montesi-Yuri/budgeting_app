import { useCallback, useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import EventBusyIcon from '@mui/icons-material/EventBusy'
import { AccountWithBalance, Category, errorMessage, PlannedItem, plannedApi, accountsApi, categoriesApi } from '@/shared/api'
import { localToday } from '@/shared/lib/periods'
import { useAction } from '@/shared/hooks'
import { ErrorAlert, Money, useConfirm } from '@/shared/ui'
import { scheduleLabel } from '../lib/planned'
import PlannedItemForm from './PlannedItemForm'

type Editing = { item: PlannedItem | null } | null

/** Planned items: Income or Expenses expected on a schedule. */
export default function PlannedItemsPage({ currency }: { currency: string }) {
	const [items, setItems] = useState<PlannedItem[] | null>(null)
	const [accounts, setAccounts] = useState<AccountWithBalance[]>([])
	const [categories, setCategories] = useState<Category[]>([])
	const [editing, setEditing] = useState<Editing>(null)
	const [error, setError] = useState<string | null>(null)
	const confirm = useConfirm()

	const reload = useCallback(() => {
		Promise.all([plannedApi.list(), accountsApi.list(), categoriesApi.list()]).then(([i, a, c]) => {
			setItems(i)
			setAccounts(a)
			setCategories(c)
		}, (e) => setError(errorMessage(e)))
	}, [])
	useEffect(reload, [reload])

	const run = useAction(reload, setError)

	const today = localToday()
	const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? 'Deleted Account'
	const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? 'Deleted Category'

	async function end(item: PlannedItem) {
		const ok = await confirm({
			message: `End "${item.description}"? Today is the last day it can occur.`,
			confirmLabel: 'End',
			destructive: true,
		})
		if (ok) run(() => plannedApi.end(item.id, today))
	}

	async function remove(item: PlannedItem) {
		const ok = await confirm({
			message: `Delete "${item.description}"? To keep its past occurrences, end it instead.`,
			confirmLabel: 'Delete',
			destructive: true,
		})
		if (ok) run(() => plannedApi.delete(item.id))
	}

	const canAdd = accounts.length > 0 && categories.length > 0

	return (
		<Stack spacing={2}>
			<Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'flex-start' } }}>
				<Typography variant="body2" color="textSecondary" sx={{ flexGrow: 1 }}>
					Income or Expenses you expect on a schedule, such as salary every month or insurance once a year. Their expected
					occurrences count in Spendable. Items that occur less often than monthly are spread as Set-asides: their yearly
					total divided by 12 is set aside from every Period instead.
				</Typography>
				{editing === null && (
					<Button
						variant="contained"
						onClick={() => setEditing({ item: null })}
						disabled={!canAdd}
						sx={{ flexShrink: 0, alignSelf: { xs: 'flex-start', sm: 'auto' } }}
					>
						Add Planned item
					</Button>
				)}
			</Stack>
			<ErrorAlert message={error} />

			{editing && (
				<PlannedItemForm
					currency={currency}
					accounts={accounts}
					categories={categories}
					item={editing.item}
					onSubmit={async (fields) => {
						const ok = await run(() =>
							editing.item
								? plannedApi.update({ ...fields, id: editing.item.id, set_aside: fields.set_aside ?? false })
								: plannedApi.create(fields))
						if (ok) setEditing(null)
					}}
					onCancel={() => setEditing(null)}
				/>
			)}

			{items && items.length === 0 && !editing && (
				<Typography color="textSecondary">
					{canAdd ? 'No Planned items yet.' : 'Add an Account and a Category first, then you can plan Income and Expenses.'}
				</Typography>
			)}

			{items && items.length > 0 && (
				<Paper variant="outlined">
					<List disablePadding>
						{items.map((item, index) => {
							const ended = item.end_date !== null && item.end_date < today
							const until = item.end_date && !ended ? ` to ${item.end_date}` : ''
							return (
								<ListItem key={item.id} divider={index < items.length - 1} sx={{ gap: 1.5, flexWrap: 'wrap' }}>
									<ListItemText
										sx={{ flex: '1 1 14rem', minWidth: 0 }}
										primary={(
											<Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
												<Box component="span" sx={{ fontWeight: 500 }}>{item.description}</Box>
												{item.set_aside && <Chip label="Set-aside" size="small" variant="outlined" />}
												{ended && <Chip label={`Ended ${item.end_date}`} size="small" variant="outlined" />}
											</Stack>
										)}
										secondary={[
											scheduleLabel(item.schedule),
											categoryName(item.category_id),
											accountName(item.account_id),
											`from ${item.start_date}${until}`,
										].join(' · ')}
									/>
									<Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', ml: 'auto' }}>
										<Money minor={item.amount_minor} currency={currency} />
										<Tooltip title="Edit">
											<IconButton aria-label={`Edit ${item.description}`} onClick={() => setEditing({ item })}>
												<EditIcon fontSize="small" />
											</IconButton>
										</Tooltip>
										{!ended && (
											<Tooltip title="End">
												<IconButton aria-label={`End ${item.description}`} onClick={() => end(item)}>
													<EventBusyIcon fontSize="small" />
												</IconButton>
											</Tooltip>
										)}
										<Tooltip title="Delete">
											<IconButton aria-label={`Delete ${item.description}`} color="error" onClick={() => remove(item)}>
												<DeleteIcon fontSize="small" />
											</IconButton>
										</Tooltip>
									</Stack>
								</ListItem>
							)
						})}
					</List>
				</Paper>
			)}
		</Stack>
	)
}
