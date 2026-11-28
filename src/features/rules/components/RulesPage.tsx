import { useCallback, useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import ListSubheader from '@mui/material/ListSubheader'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import { AccountWithBalance, Category, errorMessage, NewRule, Rule, RuleAction, RuleDirection, RuleView, TransactionView, accountsApi, categoriesApi, rulesApi } from '@/shared/api'
import { useAction } from '@/shared/hooks'
import { ErrorAlert, useConfirm, useNotify } from '@/shared/ui'
import { categoryChoices } from '@/features/categories'
import { TransactionSummary } from '@/features/transactions'
import { ruleSummary } from '../lib/rules'

type Editing = { rule: RuleView | null } | null

/** After a Rule is added or edited: the Transactions it would re-categorise, waiting for the user to confirm. */
type Pending = { rule: Rule, transactions: TransactionView[] } | null

export default function RulesPage({ currency }: { currency: string }) {
	const [rules, setRules] = useState<RuleView[] | null>(null)
	const [categories, setCategories] = useState<Category[]>([])
	const [accounts, setAccounts] = useState<AccountWithBalance[]>([])
	const [editing, setEditing] = useState<Editing>(null)
	const [pending, setPending] = useState<Pending>(null)
	const [error, setError] = useState<string | null>(null)
	const confirm = useConfirm()
	const notify = useNotify()

	const reload = useCallback(() => {
		Promise.all([rulesApi.list(), categoriesApi.list(), accountsApi.list()]).then(([r, c, a]) => {
			setRules(r)
			setCategories(c)
			setAccounts(a)
		}, (e) => setError(errorMessage(e)))
	}, [])
	useEffect(reload, [reload])

	const run = useAction(reload, setError)

	async function save(fields: NewRule) {
		const current = editing?.rule ?? null
		const ok = await run(async () => {
			const saved = current ? await rulesApi.update({ ...fields, id: current.id }) : await rulesApi.create(fields)
			const transactions = await rulesApi.recategorisePreview(saved.id)
			setPending(transactions.length > 0 ? { rule: saved, transactions } : null)
		})
		if (ok) setEditing(null)
	}

	async function confirmRecategorise() {
		if (!pending) return
		const { rule, transactions } = pending
		await run(async () => {
			const changed = await rulesApi.recategorise(rule.id, transactions.map((t) => t.id))
			setPending(null)
			notify(`${changed} Transaction${changed === 1 ? '' : 's'} re-categorised.`)
		})
	}

	async function remove(r: RuleView) {
		const ok = await confirm({
			title: 'Delete Rule?',
			message: `Delete the Rule "${ruleSummary(r)}"? Transactions keep their Category.`,
			confirmLabel: 'Delete',
			destructive: true,
		})
		if (ok) void run(() => rulesApi.delete(r.id))
	}

	const noCategories = categories.length === 0

	return (
		<Stack spacing={2}>
			<Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
				<Typography variant="body2" color="textSecondary">
					Rules give imported Transactions a Category automatically, or mark them as part of a Transfer. They are tried from the top, and the first matching
					Rule wins. A Category you set by hand is never changed by a Rule.
				</Typography>
				{editing === null && (
					<Button variant="contained" sx={{ flexShrink: 0 }} onClick={() => setEditing({ rule: null })}>
						Add Rule
					</Button>
				)}
			</Stack>
			<ErrorAlert message={error} />

			{pending && (
				<Card variant="outlined">
					<CardContent>
						<Typography variant="h6" component="h2" gutterBottom>Re-categorise existing Transactions?</Typography>
						<Typography variant="body2" color="textSecondary">
							{`The Rule "${pending.rule.match_text}" matches ${pending.transactions.length} existing Transaction${pending.transactions.length === 1 ? '' : 's'}. `}
							Transactions whose Category you set by hand are not listed and won't change.
						</Typography>
						<List>
							{pending.transactions.map((t) => (
								<ListItem key={t.id} divider sx={{ gap: 2 }}>
									<TransactionSummary t={t} currency={currency} showAccount />
								</ListItem>
							))}
						</List>
						<Stack direction="row" spacing={1} sx={{ mt: 1 }}>
							<Button variant="contained" onClick={() => void confirmRecategorise()}>
								Re-categorise
							</Button>
							<Button onClick={() => setPending(null)}>Leave them as they are</Button>
						</Stack>
					</CardContent>
				</Card>
			)}

			{editing && (
				<RuleForm
					rule={editing.rule}
					categories={categories}
					accounts={accounts}
					onSubmit={(fields) => void save(fields)}
					onCancel={() => setEditing(null)}
				/>
			)}

			{rules && rules.length === 0 && !editing && (
				<Typography color="textSecondary">
					{noCategories
						? 'No Rules yet. Add a Category to make Rules that assign it, or add a Rule that marks Transfers.'
						: 'No Rules yet. Add one, such as "description contains ESSELUNGA → Groceries".'}
				</Typography>
			)}

			{rules && rules.length > 0 && (
				<Paper variant="outlined">
					<List component="ol" disablePadding>
						{rules.map((r, index) => (
							<ListItem key={r.id} divider={index < rules.length - 1} sx={{ gap: 2 }}>
								<ListItemText
									primary={ruleSummary(r)}
									secondary={r.broken
										? (
												<Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 0.5 }}>
													<Chip component="span" size="small" color="error" label="Broken: Category deleted" />
													Not applied. Edit it to pick another Category.
												</Box>
											)
										: undefined}
								/>
								<Stack direction="row" sx={{ flexShrink: 0 }}>
									<RowAction label="Move up" disabled={index === 0} onClick={() => void run(() => rulesApi.move(r.id, index - 1))}>
										<ArrowUpwardIcon fontSize="small" />
									</RowAction>
									<RowAction
										label="Move down"
										disabled={index === rules.length - 1}
										onClick={() => void run(() => rulesApi.move(r.id, index + 1))}
									>
										<ArrowDownwardIcon fontSize="small" />
									</RowAction>
									<RowAction label="Edit" onClick={() => setEditing({ rule: r })}>
										<EditIcon fontSize="small" />
									</RowAction>
									<RowAction label="Delete" onClick={() => void remove(r)}>
										<DeleteIcon fontSize="small" />
									</RowAction>
								</Stack>
							</ListItem>
						))}
					</List>
				</Paper>
			)}
		</Stack>
	)
}

/** An icon button for one row, labelled by its tooltip and `aria-label`. */
function RowAction({ label, disabled, onClick, children }: { label: string, disabled?: boolean, onClick: () => void, children: React.ReactNode }) {
	const button = (
		<IconButton aria-label={label} disabled={disabled} onClick={onClick}>
			{children}
		</IconButton>
	)
	// A disabled button fires no events, so the tooltip needs a wrapper (and is pointless anyway).
	return disabled ? button : <Tooltip title={label}>{button}</Tooltip>
}

type FormProps = {
	rule: RuleView | null
	categories: Category[]
	accounts: AccountWithBalance[]
	onSubmit: (fields: NewRule) => void
	onCancel: () => void
}

function RuleForm({ rule, categories, accounts, onSubmit, onCancel }: FormProps) {
	const known = rule !== null && !rule.broken && categories.some((c) => c.id === rule.category_id)
	const [matchText, setMatchText] = useState(rule?.match_text ?? '')
	const [accountId, setAccountId] = useState(rule?.account_id ?? '')
	const [direction, setDirection] = useState<RuleDirection | ''>(rule?.direction ?? '')
	const [categoryId, setCategoryId] = useState(known && rule.category_id ? rule.category_id : '')
	const [action, setAction] = useState<RuleAction>(rule?.action ?? 'categorise')

	function submit(e: React.FormEvent) {
		e.preventDefault()
		onSubmit({
			match_text: matchText,
			account_id: accountId || null,
			direction: direction || null,
			action,
			category_id: action === 'categorise' ? categoryId || null : null,
		})
	}

	// Select needs its options as direct children, so the groups are flattened into subheaders and items.
	const categoryItems = categoryChoices(categories).flatMap((group) => [
		<ListSubheader key={`kind-${group.kind}`}>{group.label}</ListSubheader>,
		...group.options.map((o) => (
			<MenuItem key={o.id} value={o.id}>
				{o.label}
			</MenuItem>
		)),
	])

	return (
		<Card variant="outlined" component="form" onSubmit={submit}>
			<CardContent>
				<Typography variant="h6" component="h2" sx={{ mb: 2 }}>{rule ? 'Edit Rule' : 'New Rule'}</Typography>
				<Stack spacing={2}>
					<TextField
						label="Description contains"
						helperText="Upper or lower case doesn't matter."
						value={matchText}
						onChange={(e) => setMatchText(e.target.value)}
						placeholder="ESSELUNGA"
						autoFocus
						fullWidth
					/>
					<Stack direction="row" spacing={2} useFlexGap sx={{ 'flexWrap': 'wrap', '& > *': { flex: '1 1 180px' } }}>
						<TextField
							select
							label="Account"
							value={accountId}
							onChange={(e) => setAccountId(e.target.value)}
							slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
						>
							<MenuItem value="">Any Account</MenuItem>
							{accounts.map((a) => (
								<MenuItem key={a.id} value={a.id}>
									{a.name}
								</MenuItem>
							))}
						</TextField>
						<TextField
							select
							label="Direction"
							value={direction}
							onChange={(e) => setDirection(e.target.value as RuleDirection | '')}
							slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
						>
							<MenuItem value="">Money in or out</MenuItem>
							<MenuItem value="out">Money out only</MenuItem>
							<MenuItem value="in">Money in only</MenuItem>
						</TextField>
						<TextField select label="Then" value={action} onChange={(e) => setAction(e.target.value as RuleAction)}>
							<MenuItem value="categorise">Assign a Category</MenuItem>
							<MenuItem value="transfer">Mark as Transfer</MenuItem>
						</TextField>
						{action === 'categorise' && (
							<TextField
								select
								label="Category"
								value={categoryId}
								onChange={(e) => setCategoryId(e.target.value)}
								slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
							>
								<MenuItem value="" disabled>
									{rule && !known ? 'Deleted Category (pick another)' : 'Choose a Category'}
								</MenuItem>
								{categoryItems}
							</TextField>
						)}
					</Stack>
					{action === 'transfer' && (
						<Typography variant="body2" color="textSecondary">
							Matching Transactions become a confirmed Transfer when they are imported, with only one side until the other
							Account is imported. They are never counted as Income or Expenses.
						</Typography>
					)}
					<Stack direction="row" spacing={1}>
						<Button type="submit" variant="contained">
							{rule ? 'Save' : 'Add Rule'}
						</Button>
						<Button onClick={onCancel}>
							Cancel
						</Button>
					</Stack>
				</Stack>
			</CardContent>
		</Card>
	)
}
