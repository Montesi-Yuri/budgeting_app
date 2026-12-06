import Box from '@mui/material/Box'
import { arcPath, donutArcs, DonutSlice } from '@/shared/lib/donut'

const CENTRE = 50
const RADIUS = 40
const THICKNESS = 12

type Props = {
	slices: DonutSlice[]
	/** Read by screen readers: the numbers the chart shows. */
	label: string
	/** Shown in the hole. */
	children?: React.ReactNode
	size?: number
}

/** A donut chart drawn in SVG: slices of zero or less are left out, so it may be a bare ring. */
export default function Donut({ slices, label, children, size = 200 }: Props) {
	const ring = { fill: 'none', strokeWidth: THICKNESS }
	return (
		<Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
			<svg role="img" aria-label={label} viewBox="0 0 100 100" width={size} height={size}>
				<Box component="circle" cx={CENTRE} cy={CENTRE} r={RADIUS} {...ring} sx={{ stroke: (t) => t.palette.divider }} />
				{donutArcs(slices).map((arc) =>
					arc.full
						? <circle key={arc.slice.label} cx={CENTRE} cy={CENTRE} r={RADIUS} {...ring} stroke={arc.slice.color} />
						: <path key={arc.slice.label} d={arcPath(CENTRE, CENTRE, RADIUS, arc.start, arc.end)} {...ring} stroke={arc.slice.color} />)}
			</svg>
			<Box
				aria-hidden
				sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}
			>
				{children}
			</Box>
		</Box>
	)
}
