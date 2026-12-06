import AccountBalanceIcon from '@mui/icons-material/AccountBalance'
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet'
import CategoryIcon from '@mui/icons-material/Category'
import EventRepeatIcon from '@mui/icons-material/EventRepeat'
import FileUploadIcon from '@mui/icons-material/FileUpload'
import HomeIcon from '@mui/icons-material/Home'
import LabelOffIcon from '@mui/icons-material/LabelOff'
import PieChartIcon from '@mui/icons-material/PieChart'
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck'
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong'
import RuleIcon from '@mui/icons-material/Rule'
import SettingsIcon from '@mui/icons-material/Settings'
import TrendingUpIcon from '@mui/icons-material/TrendingUp'
import type { SvgIconComponent } from '@mui/icons-material'
import type { View } from './views'

/** The navigation icon of each view. */
export const VIEW_ICONS: Record<View, SvgIconComponent> = {
	home: HomeIcon,
	spendable: AccountBalanceWalletIcon,
	forecast: TrendingUpIcon,
	review: PlaylistAddCheckIcon,
	accounts: AccountBalanceIcon,
	transactions: ReceiptLongIcon,
	uncategorised: LabelOffIcon,
	categories: CategoryIcon,
	settings: SettingsIcon,
	budgets: PieChartIcon,
	import: FileUploadIcon,
	planned: EventRepeatIcon,
	rules: RuleIcon,
}
