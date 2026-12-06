import { useShownPeriod } from '../hooks/useShownPeriod'
import PeriodHeader from './PeriodHeader'

/** The PC's Home: a summary of where the money went in a Period. */
export default function HomePage() {
	const { current, period, setPeriod } = useShownPeriod()
	return <PeriodHeader period={period} current={current} onChange={setPeriod} />
}
