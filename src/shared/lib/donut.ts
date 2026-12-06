// The maths of a donut chart (pure, no I/O). Angles are in degrees, clockwise from 12 o'clock.

export type DonutSlice = { label: string, value: number, color: string }

/** A slice's arc. `full` when it is the only slice: one SVG arc can't draw a whole circle. */
export type DonutArc = { slice: DonutSlice, start: number, end: number, full: boolean }

/** The arcs of the slices above zero, in order, sharing 360 degrees by value. None when nothing is above zero. */
export function donutArcs(slices: DonutSlice[]): DonutArc[] {
	const shown = slices.filter((s) => s.value > 0)
	const total = shown.reduce((sum, s) => sum + s.value, 0)
	let start = 0
	return shown.map((slice, i) => {
		const end = i === shown.length - 1 ? 360 : start + (slice.value / total) * 360
		const arc = { slice, start, end, full: shown.length === 1 }
		start = end
		return arc
	})
}

const round = (n: number) => Math.round(n * 1000) / 1000

function point(cx: number, cy: number, r: number, degrees: number): string {
	const radians = (degrees * Math.PI) / 180
	return `${round(cx + r * Math.sin(radians))} ${round(cy - r * Math.cos(radians))}`
}

/** The SVG path of the arc from `start` to `end` degrees on the circle at (`cx`, `cy`) with radius `r`. */
export function arcPath(cx: number, cy: number, r: number, start: number, end: number): string {
	const largeArc = end - start > 180 ? 1 : 0
	return `M ${point(cx, cy, r, start)} A ${r} ${r} 0 ${largeArc} 1 ${point(cx, cy, r, end)}`
}
