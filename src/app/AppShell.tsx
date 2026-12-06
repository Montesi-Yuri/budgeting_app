import { useState } from 'react'
import MenuIcon from '@mui/icons-material/Menu'
import MenuOpenIcon from '@mui/icons-material/MenuOpen'
import AppBar from '@mui/material/AppBar'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import type { Theme } from '@mui/material/styles'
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
/** Wide enough for the icons alone: 20px padding either side of a 24px icon. */
const COLLAPSED_WIDTH = 64
const COLLAPSED_KEY = 'shell.sidebarCollapsed'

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

// Whether the PC's side drawer is collapsed is a per-Device preference: it may be missing.
function readCollapsed(): boolean {
	try {
		return localStorage.getItem(COLLAPSED_KEY) === 'true'
	} catch {
		return false
	}
}
function saveCollapsed(collapsed: boolean) {
	try {
		localStorage.setItem(COLLAPSED_KEY, String(collapsed))
	} catch {
		// Not remembered; the drawer opens expanded next time.
	}
}

/** The PC: a side drawer with every view (collapsible to icons only), the view's title in the app bar. */
function DesktopShell({ view, onNavigate, pending, pageKey, children }: Props) {
	const [collapsed, setCollapsed] = useState(readCollapsed)
	const width = collapsed ? COLLAPSED_WIDTH : DRAWER_WIDTH
	const toggle = () => {
		setCollapsed(!collapsed)
		saveCollapsed(!collapsed)
	}
	const transition = (t: Theme) => t.transitions.create(['width', 'margin'], { duration: t.transitions.duration.shorter })

	return (
		<Box sx={{ display: 'flex', minHeight: '100vh' }}>
			<AppBar position="fixed" sx={{ width: `calc(100% - ${width}px)`, ml: `${width}px`, transition }}>
				<Toolbar variant="dense">
					<Typography variant="h6" component="div" noWrap>{title(view)}</Typography>
				</Toolbar>
			</AppBar>
			<Drawer
				variant="permanent"
				sx={{ width, flexShrink: 0, transition }}
				slotProps={{ paper: { sx: { width, boxSizing: 'border-box', overflowX: 'hidden', transition } } }}
			>
				<Toolbar variant="dense" disableGutters sx={{ px: 1.5, gap: 1 }}>
					<Tooltip title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
						<IconButton
							onClick={toggle}
							aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
							aria-expanded={!collapsed}
						>
							{collapsed ? <MenuIcon /> : <MenuOpenIcon />}
						</IconButton>
					</Tooltip>
					{!collapsed && (
						<Typography variant="h6" component="div" color="primary" noWrap sx={{ fontWeight: 700 }}>Budget</Typography>
					)}
				</Toolbar>
				<Divider />
				<List component="nav" aria-label="Views">
					{VIEWS.map((v) => (
						<Tooltip key={v.view} title={collapsed ? v.label : ''} placement="right">
							<ListItemButton
								selected={view === v.view}
								aria-current={view === v.view ? 'page' : undefined}
								aria-label={collapsed ? v.label : undefined}
								onClick={() => onNavigate(v.view)}
								sx={{ px: 2.5 }}
							>
								<ListItemIcon><ViewIcon view={v.view} pending={pending} /></ListItemIcon>
								{/* Hidden, not removed, so the rows keep their height when collapsed. */}
								<ListItemText primary={v.label} aria-hidden={collapsed} sx={{ opacity: collapsed ? 0 : 1, whiteSpace: 'nowrap' }} />
							</ListItemButton>
						</Tooltip>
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
		<Box sx={{ pb: 'calc(56px + env(safe-area-inset-bottom))' }}>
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
