import { useCallback, useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import { Category, CategoryKind, errorMessage, categoriesApi } from '@/shared/api'
import { useAction } from '@/shared/hooks'
import { ErrorAlert, useConfirm } from '@/shared/ui'
import { KIND_LABEL, siblingPlace } from '../lib/categories'

type Adding = { parent: Category | null } | null

export default function CategoriesPage() {
	const [categories, setCategories] = useState<Category[] | null>(null)
	const [adding, setAdding] = useState<Adding>(null)
	const [renaming, setRenaming] = useState<string | null>(null)
	const [error, setError] = useState<string | null>(null)
	const confirm = useConfirm()

	const reload = useCallback(() => {
		categoriesApi.list().then(setCategories, (e) => setError(errorMessage(e)))
	}, [])
	useEffect(reload, [reload])

	const run = useAction(reload, setError)

	async function remove(c: Category) {
		const hasChildren = categories?.some((x) => x.parent_id === c.id)
		const message = hasChildren
			? `Delete the Category "${c.name}" and its children? Their Transactions become Uncategorised.`
			: `Delete the Category "${c.name}"? Its Transactions become Uncategorised.`
		if (await confirm({ message, confirmLabel: 'Delete', destructive: true })) run(() => categoriesApi.delete(c.id))
	}

	return (
		<Stack spacing={2}>
			<Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start' }}>
				<Typography variant="body2" color="textSecondary" sx={{ flex: 1 }}>
					A Transaction in an income Category is Income; in an expense Category it is an Expense, and a positive
					amount there is a Refund. Categories have two levels: a parent and its children.
				</Typography>
				{adding === null && (
					<Button variant="contained" onClick={() => setAdding({ parent: null })} sx={{ flexShrink: 0 }}>
						Add Category
					</Button>
				)}
			</Stack>
			<ErrorAlert message={error} />

			{adding && (
				<NewCategoryForm
					parent={adding.parent}
					onSubmit={async (name, kind) => {
						const ok = await run(() =>
							categoriesApi.create({ name, kind, parent_id: adding.parent?.id ?? null }))
						if (ok) setAdding(null)
					}}
					onCancel={() => setAdding(null)}
				/>
			)}

			{categories && categories.length === 0 && !adding && (
				<Typography color="textSecondary">
					No Categories yet. Add expense Categories such as Groceries and income ones such as Salary.
				</Typography>
			)}

			{categories && categories.length > 0 && (
				<Paper variant="outlined">
					<List disablePadding>
						{categories.map((c, i) => {
							const { index, count } = siblingPlace(categories, c.id)
							return (
								<ListItem key={c.id} divider={i < categories.length - 1} sx={{ pl: c.parent_id ? 6 : 2, columnGap: 1, flexWrap: 'wrap' }}>
									{renaming === c.id
										? (
												<RenameForm
													initial={c.name}
													onSubmit={async (name) => {
														if (await run(() => categoriesApi.rename(c.id, name))) setRenaming(null)
													}}
													onCancel={() => setRenaming(null)}
												/>
											)
										: (
												<Stack direction="row" spacing={1} sx={{ flex: '1 1 160px', minWidth: 0, alignItems: 'center' }}>
													<Typography noWrap>{c.name}</Typography>
													{!c.parent_id && (
														<Chip
															label={KIND_LABEL[c.kind]}
															size="small"
															variant={c.kind === 'income' ? 'filled' : 'outlined'}
														/>
													)}
												</Stack>
											)}
									{/* On a narrow screen the actions wrap below the name. */}
									<Stack direction="row" sx={{ flexShrink: 0, ml: 'auto' }}>
										<RowAction
											label="Move up"
											disabled={index <= 0}
											onClick={() => run(() => categoriesApi.move(c.id, index - 1))}
										>
											<ArrowUpwardIcon fontSize="small" />
										</RowAction>
										<RowAction
											label="Move down"
											disabled={index >= count - 1}
											onClick={() => run(() => categoriesApi.move(c.id, index + 1))}
										>
											<ArrowDownwardIcon fontSize="small" />
										</RowAction>
										{!c.parent_id && (
											<RowAction label="Add child" onClick={() => setAdding({ parent: c })}>
												<AddIcon fontSize="small" />
											</RowAction>
										)}
										<RowAction label="Rename" onClick={() => setRenaming(c.id)}>
											<EditIcon fontSize="small" />
										</RowAction>
										<RowAction label="Delete" onClick={() => remove(c)}>
											<DeleteIcon fontSize="small" />
										</RowAction>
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

/** An icon button for a row, named by its tooltip and `aria-label`. */
function RowAction({
	label,
	disabled,
	onClick,
	children,
}: {
	label: string
	disabled?: boolean
	onClick: () => void
	children: React.ReactNode
}) {
	return (
		<Tooltip title={label}>
			{/* The span keeps the tooltip working while the button is disabled. */}
			<Box component="span">
				<IconButton aria-label={label} disabled={disabled} onClick={onClick}>
					{children}
				</IconButton>
			</Box>
		</Tooltip>
	)
}

function NewCategoryForm({
	parent,
	onSubmit,
	onCancel,
}: {
	parent: Category | null
	onSubmit: (name: string, kind: CategoryKind) => Promise<void>
	onCancel: () => void
}) {
	const [name, setName] = useState('')
	const [kind, setKind] = useState<CategoryKind>(parent?.kind ?? 'expense')
	return (
		<Paper
			variant="outlined"
			component="form"
			sx={{ p: 2 }}
			onSubmit={(e: React.FormEvent) => {
				e.preventDefault()
				onSubmit(name, kind)
			}}
		>
			<Stack spacing={2}>
				<Typography variant="h6" component="h2">
					{parent ? `New child of ${parent.name}` : 'New Category'}
				</Typography>
				<TextField
					label="Name"
					value={name}
					onChange={(e) => setName(e.target.value)}
					placeholder="e.g. Groceries"
					autoFocus
				/>
				{parent
					? (
							<Typography variant="body2" color="textSecondary">
								{`A child has the same kind as its parent: ${KIND_LABEL[parent.kind].toLowerCase()}.`}
							</Typography>
						)
					: (
							<TextField select label="Kind" value={kind} onChange={(e) => setKind(e.target.value as CategoryKind)}>
								<MenuItem value="expense">Expense</MenuItem>
								<MenuItem value="income">Income</MenuItem>
							</TextField>
						)}
				<Stack direction="row" spacing={1}>
					<Button type="submit" variant="contained">
						Add Category
					</Button>
					<Button onClick={onCancel}>Cancel</Button>
				</Stack>
			</Stack>
		</Paper>
	)
}

function RenameForm({
	initial,
	onSubmit,
	onCancel,
}: {
	initial: string
	onSubmit: (name: string) => Promise<void>
	onCancel: () => void
}) {
	const [name, setName] = useState(initial)
	return (
		<Box
			component="form"
			sx={{ flex: '1 1 160px', minWidth: 0, display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}
			onSubmit={(e: React.FormEvent) => {
				e.preventDefault()
				onSubmit(name)
			}}
		>
			<TextField
				value={name}
				onChange={(e) => setName(e.target.value)}
				autoFocus
				slotProps={{ htmlInput: { 'aria-label': 'Category name' } }}
				sx={{ flex: '1 1 140px' }}
			/>
			<Button type="submit" variant="contained">
				Save
			</Button>
			<Button onClick={onCancel}>Cancel</Button>
		</Box>
	)
}
