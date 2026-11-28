import AppBar from '@mui/material/AppBar'
import Badge from '@mui/material/Badge'
import BottomNavigation from '@mui/material/BottomNavigation'
import BottomNavigationAction from '@mui/material/BottomNavigationAction'
import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Divider from '@mui/material/Divider'
import Drawer from '@mui/material/Drawer'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Paper from '@mui/material/Paper'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import { badgeText } from '@/features/review'
import { VIEW_ICONS } from './viewIcons'
import { PHONE_VIEWS, View, VIEWS } from './views'

const DRAWER_WIDTH = 220

type Props = {
	mobile: boolean
	view: View
	onNavigate: (view: View) => void
	/** How many items are waiting on the review page, for the badge. */
	pending: number
	/** Changes when the view must remount (after a Sync changed its data). */
	pageKey: string
	children: React.ReactNode
}

/** The icon of a view; "To review" carries the pending count. */
function ViewIcon({ view, pending }: { view: View, pending: number }) {
	const Icon = VIEW_ICONS[view]
	if (view !== 'review') return <Icon />
	return (
		<Badge
			badgeContent={badgeText(pending)}
			color="primary"
			slotProps={{ badge: { 'aria-label': `${pending} to review` } }}
		>
			<Icon />
		</Badge>
	)
}

function title(view: View): string {
	return VIEWS.find((v) => v.view === view)?.label ?? ''
}

/** The PC: a permanent side drawer with every view, the view's title in the app bar. */
function DesktopShell({ view, onNavigate, pending, pageKey, children }: Props) {
	return (
		<Box sx={{ display: 'flex', minHeight: '100vh' }}>
			<AppBar position="fixed" sx={{ width: `calc(100% - ${DRAWER_WIDTH}px)`, ml: `${DRAWER_WIDTH}px` }}>
				<Toolbar variant="dense">
					<Typography variant="h6" component="div" noWrap>{title(view)}</Typography>
				</Toolbar>
			</AppBar>
			<Drawer
				variant="permanent"
				sx={{ width: DRAWER_WIDTH, flexShrink: 0 }}
				slotProps={{ paper: { sx: { width: DRAWER_WIDTH, boxSizing: 'border-box' } } }}
			>
				<Toolbar variant="dense">
					<Typography variant="h6" component="div" color="primary" sx={{ fontWeight: 700 }}>Budget</Typography>
				</Toolbar>
				<Divider />
				<List component="nav" aria-label="Views">
					{VIEWS.map((v) => (
						<ListItemButton
							key={v.view}
							selected={view === v.view}
							aria-current={view === v.view ? 'page' : undefined}
							onClick={() => onNavigate(v.view)}
						>
							<ListItemIcon><ViewIcon view={v.view} pending={pending} /></ListItemIcon>
							<ListItemText primary={v.label} />
						</ListItemButton>
					))}
				</List>
			</Drawer>
			<Box sx={{ flexGrow: 1, minWidth: 0 }}>
				<Toolbar variant="dense" />
				<Container component="main" maxWidth="md" key={pageKey} sx={{ pt: 2.5, pb: 6 }}>
					{children}
				</Container>
			</Box>
		</Box>
	)
}

/** The phone: the view's title on top, the phone's views in a bottom navigation bar. */
function PhoneShell({ view, onNavigate, pending, pageKey, children }: Props) {
	return (
		// "phone" keeps the touch sizes of the views not yet migrated (styles.css, until ticket 13).
		<Box className="phone" sx={{ pb: 'calc(56px + env(safe-area-inset-bottom))' }}>
			<AppBar position="sticky">
				<Toolbar variant="dense">
					<Typography variant="h6" component="div" noWrap>{title(view)}</Typography>
				</Toolbar>
			</AppBar>
			<Container component="main" key={pageKey} sx={{ pt: 1.5, pb: 3 }}>
				{children}
			</Container>
			<Paper
				elevation={3}
				sx={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: (t) => t.zIndex.appBar, pb: 'env(safe-area-inset-bottom)' }}
			>
				<BottomNavigation component="nav" aria-label="Views" showLabels value={view} onChange={(_, next: View) => onNavigate(next)}>
					{VIEWS.filter((v) => PHONE_VIEWS.includes(v.view)).map((v) => (
						<BottomNavigationAction
							key={v.view}
							value={v.view}
							label={v.label}
							icon={<ViewIcon view={v.view} pending={pending} />}
							// Five actions must fit a narrow phone: drop MUI's 80px minimum.
							sx={{ minWidth: 0, px: 0.5 }}
						/>
					))}
				</BottomNavigation>
			</Paper>
		</Box>
	)
}

/** The app's frame around the current view: a side drawer on the PC, a bottom navigation bar on the phone. */
export default function AppShell(props: Props) {
	return props.mobile ? <PhoneShell {...props} /> : <DesktopShell {...props} />
}
