import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import type { TransactionView } from '@/shared/api'
import { Money } from '@/shared/ui'
import { FLOW_LABEL, transactionFlow } from '@/features/categories'

/** Date, description, Category (or Uncategorised) and amount of a Transaction, as the content of a `ListItem`. */
export default function TransactionSummary({ t, currency, showAccount }: { t: TransactionView, currency: string, showAccount?: boolean }) {
	const flow = transactionFlow(t.category_kind, t.amount_minor)
	return (
		<>
			<Typography variant="body2" color="textSecondary" sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
				{t.date}
			</Typography>
			<ListItemText
				sx={{ flex: '1 1 160px', minWidth: 0, my: 0 }}
				primary={t.description}
				secondary={(
					<>
						{t.category_name ?? 'Uncategorised'}
						{flow === 'refund' && <Chip component="span" size="small" label={FLOW_LABEL.refund} sx={{ ml: 0.75 }} />}
						{showAccount && ` · ${t.account_name}`}
						{t.note && ` · ${t.note}`}
					</>
				)}
			/>
			<Box sx={{ flexShrink: 0 }}>
				<Money minor={t.amount_minor} currency={currency} />
			</Box>
		</>
	)
}
