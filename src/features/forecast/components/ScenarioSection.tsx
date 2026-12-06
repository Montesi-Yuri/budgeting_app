import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import EventRepeatIcon from '@mui/icons-material/EventRepeat'
import type { AccountWithBalance, WhatIfItem } from '@/shared/api'
import { ErrorAlert, Money } from '@/shared/ui'
import { scheduleLabel } from '@/features/planned'
import {
	draftSchedule,
	draftSpread,
	Repeat,
	Scenario,
	spreadable,
	WhatIfDraft,
	whatIfDraft,
	whatIfFromDraft,
	whatIfScheduleLabel,
} from '../lib/scenario'
import { Horizon, HORIZONS, horizonText } from '../lib/forecast'

/** Editing: null = no form; `id` null = a new item. */
type Editing = { id: string | null, item: WhatIfItem | null } | null

type Props = {
	currency: string
	/** The horizon the Forecast looks ahead, picked at the top of the section. */
	horizon: Horizon
	onHorizonChange: (horizon: Horizon) => void
	today: string
	accounts: AccountWithBalance[]
	scenario: Scenario
	/**
	 * Check an item with the core and add it (`id` null) or replace it.
	 * Resolves to the core's error message, or null when it was saved.
	 */
	onSave: (id: string | null, item: WhatIfItem) => Promise<string | null>
	onSwitch: (id: string, enabled: boolean) => void
	onRemove: (id: string) => void
	/** Open the Planned item form filled in from the item `id`. */
	onMakePlanned: (id: string) => void
}

/**
 * The Scenario: What-if items the user tries out on the Forecast. They live
 * in the Forecast session (never stored) and go away when the app closes.
 */
export default function ScenarioSection({ currency, horizon, onHorizonChange, today, accounts, scenario, onSave, onSwitch, onRemove, onMakePlanned }: Props) {
	const [editing, setEditing] = useState<Editing>(null)
	const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? 'Deleted Account'
	const mainAccountId = (accounts.find((a) => a.is_main) ?? accounts[0])?.id ?? ''

	return (
		<Paper component="section" variant="outlined" aria-label="Scenario" sx={{ p: 2, mb: 2 }}>
			<Stack direction="row" useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 1.5 }}>
				<Typography variant="h6" component="h2" sx={{ flexGrow: 1 }}>Scenario</Typography>
				<Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
					<Typography variant="body2" color="textSecondary" id="forecast-horizon-label">Look ahead</Typography>
					<ToggleButtonGroup
						exclusive
						size="small"
						value={horizon}
						onChange={(_, value: Horizon | null) => value !== null && onHorizonChange(value)}
						aria-labelledby="forecast-horizon-label"
					>
						{HORIZONS.map((h) => (
							<ToggleButton key={h} value={h} aria-label={horizonText(h)} sx={{ px: 1.5 }}>{h}</ToggleButton>
						))}
					</ToggleButtonGroup>
					<Typography variant="body2" color="textSecondary">Periods</Typography>
				</Stack>
			</Stack>
			<Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 1 }}>
				<Typography variant="body2" color="textSecondary" sx={{ flexGrow: 1 }}>
					Try out Incomes and Expenses without recording them. They&apos;re gone when the app closes.
				</Typography>
				{editing === null && (
					<Button
						variant="contained"
						onClick={() => setEditing({ id: null, item: null })}
						disabled={accounts.length === 0}
						sx={{ flexShrink: 0 }}
					>
						Add What-if item
					</Button>
				)}
			</Stack>

			{editing && (
				<WhatIfItemForm
					key={editing.id ?? 'new'}
					currency={currency}
					today={today}
					accounts={accounts}
					mainAccountId={mainAccountId}
					item={editing.item}
					onSubmit={async (item) => {
						const error = await onSave(editing.id, item)
						if (error === null) setEditing(null)
						return error
					}}
					onCancel={() => setEditing(null)}
				/>
			)}

			{scenario.length === 0 && !editing && (
				<Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
					{accounts.length === 0 ? 'Add an Account first, then you can try out What-if items.' : 'No What-if items yet.'}
				</Typography>
			)}

			{scenario.length > 0 && (
				<List disablePadding aria-label="What-if items" sx={{ mt: 1 }}>
					{scenario.map(({ id, enabled, item }, index) => {
						const until = item.schedule.kind !== 'once' && item.end_date ? ` to ${item.end_date}` : ''
						const from = item.schedule.kind === 'once' ? [] : [`from ${item.start_date}${until}`]
						return (
							<ListItem key={id} divider={index < scenario.length - 1} disableGutters sx={{ gap: 1.5 }}>
								<Switch
									checked={enabled}
									onChange={(e) => onSwitch(id, e.target.checked)}
									slotProps={{ input: { 'aria-label': `Include ${item.description}` } }}
								/>
								<ListItemText
									sx={{ flex: '1 1 14rem', minWidth: 0, opacity: enabled ? 1 : 0.6 }}
									primary={(
										<Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
											<Box component="span" sx={{ fontWeight: 500 }}>{item.description}</Box>
											<Chip label={item.amount_minor > 0 ? 'Income' : 'Expense'} size="small" variant="outlined" />
											{item.set_aside && <Chip label="Set-aside" size="small" variant="outlined" />}
											{!enabled && <Chip label="Off" size="small" />}
										</Stack>
									)}
									secondary={[whatIfScheduleLabel(item, (s) => scheduleLabel(s)), accountName(item.account_id), ...from].join(' · ')}
								/>
								<Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', ml: 'auto' }}>
									<Money minor={item.amount_minor} currency={currency} />
									<Tooltip title="Edit">
										<IconButton aria-label={`Edit ${item.description}`} onClick={() => setEditing({ id, item })}>
											<EditIcon fontSize="small" />
										</IconButton>
									</Tooltip>
									<Tooltip title="Make it a Planned item">
										<IconButton aria-label={`Make ${item.description} a Planned item`} onClick={() => onMakePlanned(id)}>
											<EventRepeatIcon fontSize="small" />
										</IconButton>
									</Tooltip>
									<Tooltip title="Remove">
										<IconButton aria-label={`Remove ${item.description}`} color="error" onClick={() => onRemove(id)}>
											<DeleteIcon fontSize="small" />
										</IconButton>
									</Tooltip>
								</Stack>
							</ListItem>
						)
					})}
				</List>
			)}
		</Paper>
	)
}

type FormProps = {
	currency: string
	today: string
	accounts: AccountWithBalance[]
	mainAccountId: string
	item: WhatIfItem | null
	/** Resolves to an error to show, or null when it was saved. */
	onSubmit: (item: WhatIfItem) => Promise<string | null>
	onCancel: () => void
}

const dateSlotProps = { inputLabel: { shrink: true } }

/** The What-if item form, in the style of the Planned item form but with Income/Expense instead of a Category. */
function WhatIfItemForm({ currency, today, accounts, mainAccountId, item, onSubmit, onCancel }: FormProps) {
	const [draft, setDraft] = useState<WhatIfDraft>(() => whatIfDraft(item, currency, { accountId: mainAccountId, today }))
	const [error, setError] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)
	const set = (change: Partial<WhatIfDraft>) => setDraft((d) => ({ ...d, ...change }))

	const schedule = draftSchedule(draft)
	const canSpread = spreadable(schedule)
	const once = draft.repeat === 'once'

	async function submit(e: React.FormEvent) {
		e.preventDefault()
		const built = whatIfFromDraft(draft, currency)
		if (!built.ok) {
			setError(built.error)
			return
		}
		setBusy(true)
		const message = await onSubmit(built.item)
		setBusy(false)
		setError(message)
	}

	const monthNames = Array.from({ length: 12 }, (_, i) =>
		new Intl.DateTimeFormat(undefined, { month: 'long' }).format(new Date(2024, i, 1)))

	return (
		<Card variant="outlined" component="form" onSubmit={submit} sx={{ mt: 1, mb: 1 }}>
			<CardContent>
				<Typography variant="h6" component="h3" sx={{ mb: 2 }}>
					{item ? 'Edit What-if item' : 'New What-if item'}
				</Typography>
				<Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
					<TextField
						label="Description"
						value={draft.description}
						onChange={(e) => set({ description: e.target.value })}
						placeholder="Car lease"
						autoFocus
					/>
					<Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
						<ToggleButtonGroup
							exclusive
							size="small"
							value={draft.kind}
							onChange={(_, kind: WhatIfDraft['kind'] | null) => kind !== null && set({ kind })}
							aria-label="Income or Expense"
						>
							<ToggleButton value="expense">Expense</ToggleButton>
							<ToggleButton value="income">Income</ToggleButton>
						</ToggleButtonGroup>
						<TextField
							label={`Amount (${currency})`}
							value={draft.amount}
							onChange={(e) => set({ amount: e.target.value })}
							placeholder="300.00"
							slotProps={{ htmlInput: { inputMode: 'decimal' } }}
							sx={{ flex: 1 }}
						/>
					</Stack>
					<TextField select label="Account" value={draft.accountId} onChange={(e) => set({ accountId: e.target.value })}>
						{item && !accounts.some((a) => a.id === item.account_id) && (
							<MenuItem value={item.account_id}>Deleted Account (pick another)</MenuItem>
						)}
						{accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
					</TextField>
					<TextField
						select
						label="Repeats"
						value={draft.repeat}
						onChange={(e) => set({ repeat: e.target.value as Repeat })}
					>
						<MenuItem value="once">Once</MenuItem>
						<MenuItem value="monthly">Monthly on a day</MenuItem>
						<MenuItem value="every_n_months">Every N months</MenuItem>
						<MenuItem value="yearly">Yearly on a date</MenuItem>
					</TextField>
				</Box>
				{!once && (
					<Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }}>
						{draft.repeat === 'every_n_months' && (
							<TextField
								type="number"
								label="Every (months)"
								value={draft.everyMonths}
								onChange={(e) => set({ everyMonths: e.target.value })}
								slotProps={{ htmlInput: { min: 2, max: 120 } }}
								sx={{ flex: 1 }}
							/>
						)}
						{draft.repeat === 'yearly' && (
							<TextField select label="Month" value={draft.month} onChange={(e) => set({ month: e.target.value })} sx={{ flex: 1 }}>
								{monthNames.map((name, i) => <MenuItem key={name} value={String(i + 1)}>{name}</MenuItem>)}
							</TextField>
						)}
						<TextField
							type="number"
							label="Day"
							value={draft.day}
							onChange={(e) => set({ day: e.target.value })}
							slotProps={{ htmlInput: { min: 1, max: 31 } }}
							sx={{ flex: 1 }}
						/>
					</Stack>
				)}
				<Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 2 }}>
					<TextField
						type="date"
						label={once ? 'On' : 'Starts on'}
						value={draft.startDate}
						onChange={(e) => set({ startDate: e.target.value })}
						slotProps={{ ...dateSlotProps, htmlInput: { min: today } }}
					/>
					{!once && (
						<TextField
							type="date"
							label="Ends on (optional)"
							value={draft.endDate}
							onChange={(e) => set({ endDate: e.target.value })}
							slotProps={dateSlotProps}
						/>
					)}
				</Box>
				{draft.repeat === 'every_n_months' && (
					<Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
						Counted from the month of the start date.
					</Typography>
				)}
				{canSpread && (
					<FormControlLabel
						sx={{ mt: 1 }}
						control={<Checkbox checked={draftSpread(draft)} onChange={(e) => set({ setAside: e.target.checked })} />}
						label="Spread as Set-asides: set aside its yearly total divided by 12 from every Period, instead of counting it in the Period it falls due"
					/>
				)}
				<ErrorAlert message={error} />
				<Stack direction="row" spacing={1} sx={{ mt: 2 }}>
					<Button type="submit" variant="contained" disabled={busy}>
						{item ? 'Save' : 'Add to Scenario'}
					</Button>
					<Button onClick={onCancel}>Cancel</Button>
				</Stack>
			</CardContent>
		</Card>
	)
}
