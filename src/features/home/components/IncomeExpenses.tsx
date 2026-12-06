import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useTheme } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import type { PeriodSummary } from '@/shared/api'
import { formatMinor } from '@/shared/lib/money'
import { Donut, Money } from '@/shared/ui'
import { Muted } from './homeUi'

type Props = { summary: PeriodSummary, currency: string }

/** Income against Expenses as a donut, with Saved in the middle and a legend beside it. */
export default function IncomeExpenses({ summary, currency }: Props) {
	const { palette } = useTheme()
	const money = (minor: number) => <Money minor={minor} currency={currency} />
	const rows = [
		{ label: 'Income', minor: summary.income_minor, size: summary.income_minor, color: palette.success.main },
		// Spending is negative: the slice is its size. Expenses in credit (Refunds larger) get no slice.
		{ label: 'Expenses', minor: summary.expenses_minor, size: -summary.expenses_minor, color: palette.error.main },
	]
	const label = [...rows, { label: 'Saved', minor: summary.saved_minor }]
		.map((r) => `${r.label} ${formatMinor(r.minor, currency)}`)
		.join(', ')

	return (
		<Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
			<Donut slices={rows.map((r) => ({ label: r.label, value: r.size, color: r.color }))} label={label}>
				<Muted>Saved</Muted>
				<Typography variant="h6" component="div" sx={{ fontWeight: 700 }}>{money(summary.saved_minor)}</Typography>
			</Donut>
			<Stack spacing={1.5} component="ul" aria-label="Legend" sx={{ m: 0, p: 0, listStyle: 'none' }}>
				{rows.map((r) => (
					<Stack key={r.label} component="li" direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
						<Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: r.color, flexShrink: 0 }} />
						<Box>
							<Muted>{r.label}</Muted>
							<Typography variant="h6" component="div">{money(r.minor)}</Typography>
						</Box>
					</Stack>
				))}
			</Stack>
		</Stack>
	)
}
