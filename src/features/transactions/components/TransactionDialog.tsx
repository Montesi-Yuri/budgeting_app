import Dialog from '@mui/material/Dialog'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import TransactionForm from './TransactionForm'

const TITLE_ID = 'transaction-dialog-title'

/** Add or edit a Transaction in a modal dialog (full screen on a narrow screen); Escape or Cancel closes it. */
export default function TransactionDialog(props: React.ComponentProps<typeof TransactionForm>) {
	const theme = useTheme()
	const narrow = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true })
	return (
		<Dialog
			open
			// Like the old native dialog, a click on the backdrop doesn't throw away what was typed.
			onClose={(_, reason) => {
				if (reason !== 'backdropClick') props.onCancel()
			}}
			fullScreen={narrow}
			fullWidth
			maxWidth="sm"
			aria-labelledby={TITLE_ID}
		>
			<TransactionForm {...props} titleId={TITLE_ID} />
		</Dialog>
	)
}
