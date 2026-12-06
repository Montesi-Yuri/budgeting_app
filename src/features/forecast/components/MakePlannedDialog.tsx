import { useEffect, useState } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import Typography from '@mui/material/Typography'
import { AccountWithBalance, Category, categoriesApi, errorMessage, NewPlannedItem, plannedApi, WhatIfItem } from '@/shared/api'
import { PlannedItemForm } from '@/features/planned'
import { plannedFromWhatIf, whatIfKind } from '../lib/scenario'

const TITLE_ID = 'make-planned-dialog-title'

type Props = {
	currency: string
	accounts: AccountWithBalance[]
	item: WhatIfItem
	/** The Planned item was created: take the What-if item out of the Scenario. */
	onSaved: () => void
	/** Closed without saving: the Scenario stays as it is. */
	onCancel: () => void
}

/**
 * "Make it a Planned item": the Planned item form filled in from a What-if
 * item, asking for the Category (of the item's kind). It is saved through
 * the normal write path (`planned_item_create`).
 */
export default function MakePlannedDialog({ currency, accounts, item, onSaved, onCancel }: Props) {
	const [categories, setCategories] = useState<Category[] | null>(null)
	const [error, setError] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)

	useEffect(() => {
		let current = true
		categoriesApi.list().then((c) => current && setCategories(c), (e) => current && setError(errorMessage(e)))
		return () => {
			current = false
		}
	}, [])

	async function save(fields: NewPlannedItem) {
		setBusy(true)
		setError(null)
		try {
			await plannedApi.create(fields)
		} catch (e) {
			setError(errorMessage(e))
			setBusy(false)
			return
		}
		onSaved()
	}

	return (
		<Dialog
			open
			// A click on the backdrop doesn't throw away what was typed; Escape and Cancel do.
			onClose={(_, reason) => {
				if (reason !== 'backdropClick') onCancel()
			}}
			fullWidth
			maxWidth="md"
			aria-labelledby={TITLE_ID}
		>
			{categories === null
				? (
						<>
							<DialogContent>
								<Typography id={TITLE_ID} color={error ? 'error' : 'textSecondary'}>{error ?? 'Loading…'}</Typography>
							</DialogContent>
							<DialogActions>
								<Button onClick={onCancel}>Cancel</Button>
							</DialogActions>
						</>
					)
				: (
						<PlannedItemForm
							currency={currency}
							accounts={accounts}
							categories={categories}
							item={null}
							initial={plannedFromWhatIf(item)}
							kind={whatIfKind(item)}
							title={`Make "${item.description}" a Planned item`}
							titleId={TITLE_ID}
							error={error}
							busy={busy}
							inDialog
							onSubmit={save}
							onCancel={onCancel}
						/>
					)}
		</Dialog>
	)
}
