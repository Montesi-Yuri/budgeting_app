import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import type { SxProps, Theme } from '@mui/material/styles'

/** One of Home's cards, with an optional heading (or an `aria-label` when it has none). */
export function HomeCard({ title, label, children }: { title?: string, label?: string, children: React.ReactNode }) {
	return (
		<Card component="section" variant="outlined" aria-label={label} sx={{ mb: 2 }}>
			<CardContent>
				{title && <Typography variant="h6" component="h2" sx={{ mb: 1 }}>{title}</Typography>}
				{children}
			</CardContent>
		</Card>
	)
}

/** Small secondary text: captions, hints, empty states. */
export function Muted({ children, sx }: { children: React.ReactNode, sx?: SxProps<Theme> }) {
	return <Typography variant="body2" color="textSecondary" sx={sx}>{children}</Typography>
}

export type BreakdownRow = { key: string, label: React.ReactNode, amount: React.ReactNode, total?: boolean }

/** A two-column label/amount table; a `total` row is bold. */
export function Breakdown({ label, rows }: { label: string, rows: BreakdownRow[] }) {
	return (
		<Table aria-label={label}>
			<TableBody>
				{rows.map((r) => {
					const sx = { px: 0, fontWeight: r.total ? 700 : undefined }
					return (
						<TableRow key={r.key}>
							<TableCell sx={sx}>{r.label}</TableCell>
							<TableCell align="right" sx={sx}>{r.amount}</TableCell>
						</TableRow>
					)
				})}
			</TableBody>
		</Table>
	)
}
