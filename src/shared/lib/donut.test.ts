import { describe, expect, it } from 'vitest'
import { arcPath, donutArcs } from './donut'

const slice = (label: string, value: number) => ({ label, value, color: label })

describe('donutArcs: the slices as angles, clockwise from 12 o\'clock', () => {
	it('gives each slice its share of 360 degrees, in order', () => {
		const arcs = donutArcs([slice('Income', 3_000), slice('Expenses', 1_000)])
		expect(arcs.map((a) => [a.slice.label, a.start, a.end, a.full])).toEqual([
			['Income', 0, 270, false],
			['Expenses', 270, 360, false],
		])
	})

	it('makes a lone slice a full circle', () => {
		const arcs = donutArcs([slice('Income', 0), slice('Expenses', 2_500)])
		expect(arcs.map((a) => [a.slice.label, a.start, a.end, a.full])).toEqual([['Expenses', 0, 360, true]])
	})

	it('drops slices of zero or less', () => {
		const arcs = donutArcs([slice('Income', -500), slice('Expenses', 1_000), slice('Other', 0)])
		expect(arcs.map((a) => a.slice.label)).toEqual(['Expenses'])
	})

	it('has no arcs when nothing is above zero', () => {
		expect(donutArcs([slice('Income', 0), slice('Expenses', 0)])).toEqual([])
		expect(donutArcs([slice('Income', -1), slice('Expenses', -1)])).toEqual([])
		expect(donutArcs([])).toEqual([])
	})
})

describe('arcPath: an SVG arc on a circle', () => {
	it('starts at 12 o\'clock and goes clockwise', () => {
		expect(arcPath(50, 50, 40, 0, 90)).toBe('M 50 10 A 40 40 0 0 1 90 50')
	})
	it('sets the large-arc flag past 180 degrees', () => {
		expect(arcPath(50, 50, 40, 0, 270)).toBe('M 50 10 A 40 40 0 1 1 10 50')
	})
})
