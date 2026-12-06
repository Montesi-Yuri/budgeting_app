import { Fragment, useState } from 'react'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import { Money } from '@/shared/ui'
import { CategoryTotalsRow, CategoryTotalsSection, CategoryTotalsTable, shareLabel } from '../lib/categoryTotals'

/** Room for the expand button, so parent and child names line up. */
const TOGGLE_WIDTH = 34

type Props = {
	table: CategoryTotalsTable
	currency: string
	/** Opens the Transactions behind a row. */
	onOpen: (row: CategoryTotalsRow) => void
}

/** The Period's Income and Expenses by Category: parents expand to their children; subtotals and Saved in bold. */
export default function CategoryTotals({ table, currency, onOpen }: Props) {
	const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
	const toggle = (key: string) =>
		setExpanded((current) => {
			const next = new Set(current)
			if (!next.delete(key)) next.add(key)
			return next
		})
	const money = (minor: number) => <Money minor={minor} currency={currency} />

	function categoryRow(row: CategoryTotalsRow, child: boolean) {
		const open = expanded.has(row.key)
		return (
			<TableRow
				key={row.key}
				hover
				tabIndex={0}
				aria-label={`Show the Transactions in ${row.label}`}
				onClick={() => onOpen(row)}
				onKeyDown={(e) => {
					if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(row)
				}}
				sx={{ 'cursor': 'pointer', '&:focus-visible': { outline: 'none', bgcolor: 'action.hover' } }}
			>
				<TableCell sx={{ pl: child ? `${TOGGLE_WIDTH + 16}px` : 0 }}>
					{!child && (
						row.children.length > 0
							? (
									<IconButton
										size="small"
										// Expanding is not opening: keep the click off the row.
										onClick={(e) => {
											e.stopPropagation()
											toggle(row.key)
										}}
										aria-expanded={open}
										aria-label={`${open ? 'Hide' : 'Show'} the Categories in ${row.label}`}
										sx={{ mr: 0.5, my: -0.5 }}
									>
										{open ? <KeyboardArrowDownIcon fontSize="small" /> : <KeyboardArrowRightIcon fontSize="small" />}
									</IconButton>
								)
							: <Box component="span" sx={{ display: 'inline-block', width: TOGGLE_WIDTH }} />
					)}
					{row.label}
				</TableCell>
				<TableCell align="right">{money(row.amountMinor)}</TableCell>
				<TableCell align="right" sx={{ pr: 0, color: 'text.secondary' }}>{shareLabel(row.share)}</TableCell>
			</TableRow>
		)
	}

	function section(s: CategoryTotalsSection) {
		const bold = { fontWeight: 700 }
		return (
			<Fragment key={s.kind}>
				{s.rows.map((row) => (
					<Fragment key={row.key}>
						{categoryRow(row, false)}
						{expanded.has(row.key) && row.children.map((c) => categoryRow(c, true))}
					</Fragment>
				))}
				<TableRow>
					<TableCell sx={{ ...bold, pl: 0 }}>{s.label}</TableCell>
					<TableCell align="right" sx={bold}>{money(s.totalMinor)}</TableCell>
					<TableCell sx={{ pr: 0 }} />
				</TableRow>
			</Fragment>
		)
	}

	return (
		<Table size="small" aria-label="Category totals">
			<TableHead>
				<TableRow>
					<TableCell sx={{ pl: 0 }}>Category</TableCell>
					<TableCell align="right">Amount</TableCell>
					<TableCell align="right" sx={{ pr: 0 }}>Share</TableCell>
				</TableRow>
			</TableHead>
			<TableBody>
				{section(table.income)}
				{section(table.expenses)}
				<TableRow>
					<TableCell sx={{ fontWeight: 700, pl: 0, borderBottom: 0 }}>Saved</TableCell>
					<TableCell align="right" sx={{ fontWeight: 700, borderBottom: 0 }}>{money(table.savedMinor)}</TableCell>
					<TableCell sx={{ pr: 0, borderBottom: 0 }} />
				</TableRow>
			</TableBody>
		</Table>
	)
}
