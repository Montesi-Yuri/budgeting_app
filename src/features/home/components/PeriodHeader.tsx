import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { periodLabel, shiftPeriod } from '@/shared/lib/periods'

type Props = {
	period: string
	/** The Period today is in: Next stops there, and This Period goes back to it. */
	current: string
	onChange: (period: string) => void
}

/** A PC page's Period: its label on the left; Previous, This Period (when elsewhere) and Next on the right. */
export default function PeriodHeader({ period, current, onChange }: Props) {
	const isCurrent = period === current
	return (
		<Stack
			direction="row"
			useFlexGap
			sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 2 }}
		>
			<Typography variant="h5" component="h1">{periodLabel(period)}</Typography>
			<Stack direction="row" spacing={1}>
				<Button variant="outlined" onClick={() => onChange(shiftPeriod(period, -1))} aria-label="Previous Period">
					‹ Previous
				</Button>
				{!isCurrent && <Button variant="outlined" onClick={() => onChange(current)}>This Period</Button>}
				<Button
					variant="outlined"
					onClick={() => onChange(shiftPeriod(period, 1))}
					disabled={isCurrent}
					aria-label="Next Period"
				>
					Next ›
				</Button>
			</Stack>
		</Stack>
	)
}
