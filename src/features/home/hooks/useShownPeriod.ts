import { useEffect, useState } from 'react'
import { localToday, periodOf } from '@/shared/lib/periods'
import { useWhenVisible } from '@/shared/hooks'

/** Re-check the date this often, so the Week, days left and current Period move at midnight. */
const CLOCK_TICK_MS = 60_000

/**
 * The Period a PC page shows, starting on the current one. Keeps today's date fresh (on a clock tick and on
 * returning to the app), and follows into the new Period at midnight if the user was on the current one.
 */
export function useShownPeriod() {
	const [today, setToday] = useState(localToday)
	const current = periodOf(today)
	const [period, setPeriod] = useState(current)

	useWhenVisible(() => setToday(localToday()))
	useEffect(() => {
		const timer = window.setInterval(() => setToday(localToday()), CLOCK_TICK_MS)
		return () => window.clearInterval(timer)
	}, [])

	// When the date moves into a new Period, follow it if the user was on the current one.
	const [shownCurrent, setShownCurrent] = useState(current)
	if (shownCurrent !== current) {
		setShownCurrent(current)
		if (period === shownCurrent) setPeriod(current)
	}

	return { today, current, period, setPeriod, isCurrent: period === current }
}
