import { useCallback, useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import { Account, AccountWithBalance, errorMessage, accountsApi } from '@/shared/api'
import { formatMinor } from '@/shared/lib/money'
import { ErrorAlert, Money, useConfirm } from '@/shared/ui'
import AccountForm from './AccountForm'
import { ACCOUNT_KINDS } from '../lib/accountKinds'

const kindLabel = (kind: Account['kind']) => ACCOUNT_KINDS.find((k) => k.kind === kind)?.label ?? kind

export default function AccountsPage({ currency }: { currency: string }) {
	const [accounts, setAccounts] = useState<AccountWithBalance[] | null>(null)
	const [editing, setEditing] = useState<Account | 'new' | null>(null)
	const [error, setError] = useState<string | null>(null)
	const confirm = useConfirm()

	const reload = useCallback(() => {
		accountsApi.list().then(setAccounts, (e) => setError(errorMessage(e)))
	}, [])
	useEffect(reload, [reload])

	async function remove(account: Account) {
		const ok = await confirm({ message: `Delete the Account "${account.name}"?`, confirmLabel: 'Delete', destructive: true })
		if (!ok) return
		try {
			await accountsApi.delete(account.id)
			reload()
		} catch (e) {
			setError(errorMessage(e))
		}
	}

	const netPosition = accounts?.reduce((sum, a) => sum + a.balance_minor, 0) ?? 0

	return (
		<>
			{editing === null && (
				<Stack direction="row" sx={{ justifyContent: 'flex-end', mb: 2 }}>
					<Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing('new')}>
						Add Account
					</Button>
				</Stack>
			)}
			<ErrorAlert message={error} />

			{editing !== null && (
				<AccountForm
					currency={currency}
					account={editing === 'new' ? null : editing}
					onDone={() => {
						setEditing(null)
						reload()
					}}
					onCancel={() => setEditing(null)}
				/>
			)}

			{accounts && accounts.length === 0 && editing === null && (
				<Typography color="textSecondary">
					No Accounts yet. Add your current account, savings accounts and credit cards.
				</Typography>
			)}

			{accounts && accounts.length > 0 && (
				<>
					<Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', mb: 1 }}>
						<Typography variant="h6" component="p">Net position</Typography>
						<Typography variant="h6" component="span">
							<Money minor={netPosition} currency={currency} />
						</Typography>
					</Stack>
					<Card variant="outlined">
						<List disablePadding>
							{accounts.map((a, i) => (
								<ListItem key={a.id} divider={i < accounts.length - 1} sx={{ gap: 1 }}>
									<ListItemText
										primary={(
											<Stack direction="row" spacing={1} component="span" sx={{ alignItems: 'center' }}>
												<span>{a.name}</span>
												{a.is_main && <Chip label="Main" color="primary" size="small" variant="outlined" />}
											</Stack>
										)}
										secondary={(
											<>
												{`${kindLabel(a.kind)} · Opening balance ${formatMinor(a.opening_minor, currency)} on `}
												{/* Keep the date in one piece when the line wraps on the phone. */}
												<Box component="span" sx={{ whiteSpace: 'nowrap' }}>{a.opening_date}</Box>
											</>
										)}
									/>
									<Box sx={{ fontWeight: 500 }}>
										<Money minor={a.balance_minor} currency={currency} />
									</Box>
									<Stack direction="row" sx={{ flexShrink: 0 }}>
										<Tooltip title="Edit">
											<IconButton aria-label={`Edit ${a.name}`} onClick={() => setEditing(a)}>
												<EditIcon fontSize="small" />
											</IconButton>
										</Tooltip>
										<Tooltip title="Delete">
											<IconButton aria-label={`Delete ${a.name}`} onClick={() => remove(a)}>
												<DeleteIcon fontSize="small" />
											</IconButton>
										</Tooltip>
									</Stack>
								</ListItem>
							))}
						</List>
					</Card>
				</>
			)}
		</>
	)
}
