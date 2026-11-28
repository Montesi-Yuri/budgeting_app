import Box from '@mui/material/Box'
import { formatMinor } from '@/shared/lib/money'

/** An amount in the Currency, in red when negative. */
export default function Money({ minor, currency }: { minor: number, currency: string }) {
	return (
		<Box
			component="span"
			sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', color: minor < 0 ? 'error.main' : undefined }}
		>
			{formatMinor(minor, currency)}
		</Box>
	)
}
