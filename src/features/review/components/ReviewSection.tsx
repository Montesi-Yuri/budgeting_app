import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

type SectionProps = {
	title: string
	/** A short explanation under the title. */
	hint?: React.ReactNode
	children: React.ReactNode
	/** Renders the card as a `<form>` with this submit handler. */
	onSubmit?: (e: React.FormEvent) => void
}

/** One part of the review page: a card with a title, an optional hint and its content. */
export function ReviewSection({ title, hint, children, onSubmit }: SectionProps) {
	return (
		<Card variant="outlined" component={onSubmit ? 'form' : 'div'} onSubmit={onSubmit} sx={{ mb: 2 }}>
			<CardContent>
				<Typography variant="h6" component="h2" sx={{ mb: hint ? 0.5 : 1 }}>{title}</Typography>
				{hint && <Hint>{hint}</Hint>}
				{children}
			</CardContent>
		</Card>
	)
}

/** Secondary text: explanations, "Nothing to review.", a status. */
export function Hint({ children }: { children: React.ReactNode }) {
	return <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>{children}</Typography>
}

/** The rows of a section; renders nothing when there are none. */
export function Rows({ children }: { children: React.ReactNode[] }) {
	if (children.length === 0) return null
	return <List disablePadding>{children}</List>
}

/** One item to decide on: what it is on the left, its actions on the right. */
export function ReviewRow({ children, actions }: { children: React.ReactNode, actions: React.ReactNode }) {
	return (
		<ListItem
			divider
			disableGutters
			sx={{ 'gap': 2, 'flexWrap': 'wrap', 'alignItems': 'center', '&:last-of-type': { borderBottom: 0 } }}
		>
			<Box sx={{ flex: '1 1 16rem', minWidth: 0 }}>{children}</Box>
			<Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexShrink: 0 }}>{actions}</Stack>
		</ListItem>
	)
}

/** A line of an item's description. */
export function Line({ children }: { children: React.ReactNode }) {
	return <Typography variant="body2">{children}</Typography>
}
