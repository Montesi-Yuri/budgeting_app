import { useCallback, useEffect, useState } from 'react'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardActions from '@mui/material/CardActions'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { Budget, BudgetPer, BudgetProgress, Category, errorMessage, budgetsApi, categoriesApi } from '@/shared/api'
import { formatMinor, parseAmount, toAmountInput } from '@/shared/lib/money'
import { useAction } from '@/shared/hooks'
import { ErrorAlert, Money, useConfirm } from '@/shared/ui'
import { categoryChoices } from '@/features/categories'
import { budgetMeter, MeterTone } from '../lib/budgets'

const today = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD in local time

const PER_LABEL: Record<BudgetPer, string> = { period: 'per Period', week: 'per Week' }

const METER_COLOR: Record<MeterTone, 'primary' | 'warning' | 'error'> = { ok: 'primary', near: 'warning', over: 'error' }

type Editing = { budget: Budget | null } | null

export default function BudgetsPage({ currency }: { currency: string }) {
	const [progress, setProgress] = useState<BudgetProgress[] | null>(null)
	const [categories, setCategories] = useState<Category[]>([])
	const [editing, setEditing] = useState<Editing>(null)
	const [error, setError] = useState<string | null>(null)
	const confirm = useConfirm()

	const reload = useCallback(() => {
		Promise.all([budgetsApi.progress(today()), categoriesApi.list()]).then(([p, c]) => {
			setProgress(p)
			setCategories(c)
		}, (e) => setError(errorMessage(e)))
	}, [])
	useEffect(reload, [reload])

	const run = useAction(reload, setError)

	const expenseOptions = categoryChoices(categories).find((g) => g.kind === 'expense')?.options ?? []
	const nameOf = (id: string) => expenseOptions.find((o) => o.id === id)?.label ?? 'Deleted Category'
	const money = (minor: number) => formatMinor(minor, currency)

	async function end(b: Budget) {
		const ok = await confirm({
			title: 'End Budget',
			message: `End the Budget for "${nameOf(b.category_id)}"? Today is the last day it applies.`,
			confirmLabel: 'End',
			destructive: true,
		})
		if (ok) run(() => budgetsApi.end(b.id, today()))
	}

	async function remove(b: Budget) {
		const ok = await confirm({
			title: 'Delete Budget',
			message: `Delete the Budget for "${nameOf(b.category_id)}"?`,
			confirmLabel: 'Delete',
			destructive: true,
		})
		if (ok) run(() => budgetsApi.delete(b.id))
	}

	return (
		<Stack spacing={2}>
			<Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
				<Typography variant="body2" color="textSecondary">
					A Budget is an optional spending limit for an expense Category, per Period or per Week. A Budget on a parent
					Category covers its children. It only warns when a Category goes over: it doesn't reserve money, and Spendable
					still covers all spending.
				</Typography>
				{editing === null && (
					<Button
						variant="contained"
						onClick={() => setEditing({ budget: null })}
						disabled={expenseOptions.length === 0}
						sx={{ flexShrink: 0 }}
					>
						Add Budget
					</Button>
				)}
			</Stack>
			<ErrorAlert message={error} />

			{editing && (
				<BudgetForm
					currency={currency}
					options={expenseOptions}
					budget={editing.budget}
					onSubmit={async (fields) => {
						const ok = await run(() =>
							editing.budget ? budgetsApi.update({ ...fields, id: editing.budget.id }) : budgetsApi.create(fields))
						if (ok) setEditing(null)
					}}
					onCancel={() => setEditing(null)}
				/>
			)}

			{progress && progress.length === 0 && !editing && (
				<Typography color="textSecondary">
					{expenseOptions.length === 0
						? 'Add an expense Category first, then you can give it a Budget.'
						: 'No Budgets yet. Add one to see how much of a Category\'s limit is left this Period or Week.'}
				</Typography>
			)}

			{progress?.map((p) => {
				const b = p.budget
				const name = nameOf(b.category_id)
				const meter = budgetMeter(p.spent_minor, b.amount_minor)
				return (
					<Card key={b.id} component="section" variant="outlined" sx={p.over ? { borderColor: 'error.main' } : undefined}>
						<CardContent sx={{ pb: 0 }}>
							<Stack spacing={1}>
								<Stack
									direction="row"
									sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 1.5, rowGap: 0.5 }}
								>
									<Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
										<Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>{name}</Typography>
										{p.state === 'broken' && <Chip size="small" color="error" label="Broken: Category deleted" />}
										{p.over && <Chip size="small" color="error" label={`Over by ${money(-p.left_minor)}`} />}
										{p.state === 'upcoming' && <Chip size="small" variant="outlined" label={`Starts ${b.valid_from}`} />}
										{p.state === 'ended' && <Chip size="small" variant="outlined" label={`Ended ${b.valid_to}`} />}
									</Stack>
									<Typography variant="body2" color="textSecondary">
										<Money minor={b.amount_minor} currency={currency} />
										{` ${PER_LABEL[b.per]}`}
									</Typography>
								</Stack>
								{p.state === 'active' && p.range && (
									<>
										<LinearProgress
											variant="determinate"
											value={meter.percent}
											color={METER_COLOR[meter.tone]}
											aria-label={`${name}: ${meter.percent}% of the Budget spent`}
											sx={{ height: 8, borderRadius: 4 }}
										/>
										<Stack direction="row" sx={{ flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 1.5 }}>
											<Typography variant="body2">
												{'Spent '}
												<Money minor={p.spent_minor} currency={currency} />
											</Typography>
											<Typography
												variant="body2"
												sx={{ fontVariantNumeric: 'tabular-nums', color: p.left_minor < 0 ? 'error.main' : undefined }}
											>
												{p.left_minor < 0 ? `${money(-p.left_minor)} over` : `${money(p.left_minor)} left`}
											</Typography>
										</Stack>
										<Typography variant="body2" color="textSecondary">
											{`${b.per === 'week' ? 'This Week' : 'This Period'}: ${p.range.from} to ${p.range.to}`}
										</Typography>
									</>
								)}
								{p.state === 'broken' && (
									<Typography variant="body2" color="textSecondary">
										This Budget is not applied. Edit it to pick another Category.
									</Typography>
								)}
							</Stack>
						</CardContent>
						<CardActions>
							<Button onClick={() => setEditing({ budget: b })}>Edit</Button>
							{p.state !== 'ended' && p.state !== 'upcoming' && <Button onClick={() => end(b)}>End</Button>}
							<Button color="error" onClick={() => remove(b)}>Delete</Button>
						</CardActions>
					</Card>
				)
			})}
		</Stack>
	)
}

type FormProps = {
	currency: string
	options: { id: string, label: string }[]
	budget: Budget | null
	onSubmit: (fields: { category_id: string, per: BudgetPer, amount_minor: number, valid_from: string }) => void
	onCancel: () => void
}

function BudgetForm({ currency, options, budget, onSubmit, onCancel }: FormProps) {
	const known = budget !== null && options.some((o) => o.id === budget.category_id)
	const [categoryId, setCategoryId] = useState(known ? budget.category_id : (options[0]?.id ?? ''))
	const [per, setPer] = useState<BudgetPer>(budget?.per ?? 'period')
	const [amount, setAmount] = useState(budget ? toAmountInput(budget.amount_minor, currency) : '')
	const [validFrom, setValidFrom] = useState(budget?.valid_from ?? today())
	const [error, setError] = useState<string | null>(null)

	function submit(e: React.FormEvent) {
		e.preventDefault()
		const parsed = parseAmount(amount, currency)
		if (!parsed.ok) {
			setError(`Amount: ${parsed.error}`)
			return
		}
		setError(null)
		onSubmit({ category_id: categoryId, per, amount_minor: parsed.minor, valid_from: validFrom })
	}

	return (
		<Card component="form" variant="outlined" onSubmit={submit}>
			<CardContent>
				<Typography variant="h6" component="h2" sx={{ mb: 2 }}>{budget ? 'Edit Budget' : 'New Budget'}</Typography>
				<Stack spacing={2}>
					<TextField
						select
						label="Expense Category"
						value={categoryId}
						onChange={(e) => setCategoryId(e.target.value)}
						fullWidth
					>
						{!known && budget && <MenuItem value={budget.category_id}>Deleted Category (pick another)</MenuItem>}
						{options.map((o) => (
							<MenuItem key={o.id} value={o.id}>{o.label}</MenuItem>
						))}
					</TextField>
					<Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
						<TextField
							label={`Amount (${currency})`}
							value={amount}
							onChange={(e) => setAmount(e.target.value)}
							placeholder="400.00"
							autoFocus
							slotProps={{ htmlInput: { inputMode: 'decimal' } }}
							sx={{ flex: 1 }}
						/>
						<TextField
							select
							label="Per"
							value={per}
							onChange={(e) => setPer(e.target.value as BudgetPer)}
							sx={{ flex: 1 }}
						>
							<MenuItem value="period">Period (calendar month)</MenuItem>
							<MenuItem value="week">Week (Monday to Sunday)</MenuItem>
						</TextField>
						<TextField
							type="date"
							label="Starts applying on"
							value={validFrom}
							onChange={(e) => setValidFrom(e.target.value)}
							slotProps={{ inputLabel: { shrink: true } }}
							sx={{ flex: 1 }}
						/>
					</Stack>
				</Stack>
				<ErrorAlert message={error} />
			</CardContent>
			<CardActions sx={{ px: 2, pb: 2 }}>
				<Button type="submit" variant="contained">{budget ? 'Save' : 'Add Budget'}</Button>
				<Button onClick={onCancel}>Cancel</Button>
			</CardActions>
		</Card>
	)
}
