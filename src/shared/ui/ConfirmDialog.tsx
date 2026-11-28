import { createContext, useCallback, useContext, useState } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'

export type ConfirmOptions = {
	message: string
	title?: string
	/** The confirm button's label; "OK" by default. */
	confirmLabel?: string
	/** Show the confirm button in the error colour (deleting, ending). */
	destructive?: boolean
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<Confirm | null>(null)

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void }

/** Hosts the one confirm dialog that `useConfirm()` opens. */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
	const [pending, setPending] = useState<Pending | null>(null)
	const [open, setOpen] = useState(false)

	const confirm = useCallback<Confirm>((options) => new Promise((resolve) => {
		setPending({ ...options, resolve })
		setOpen(true)
	}), [])

	function answer(ok: boolean) {
		pending?.resolve(ok)
		setOpen(false)
	}

	return (
		<ConfirmContext.Provider value={confirm}>
			{children}
			<Dialog
				open={open}
				onClose={() => answer(false)}
				// Keep the text while the dialog fades out.
				slotProps={{ transition: { onExited: () => setPending(null) } }}
				maxWidth="xs"
				fullWidth
			>
				{pending?.title && <DialogTitle>{pending.title}</DialogTitle>}
				<DialogContent>
					<DialogContentText>{pending?.message}</DialogContentText>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => answer(false)}>Cancel</Button>
					<Button
						onClick={() => answer(true)}
						color={pending?.destructive ? 'error' : 'primary'}
						variant="contained"
						autoFocus
					>
						{pending?.confirmLabel ?? 'OK'}
					</Button>
				</DialogActions>
			</Dialog>
		</ConfirmContext.Provider>
	)
}

/** An awaitable replacement for `window.confirm`: resolves true when the user confirms. */
export function useConfirm(): Confirm {
	const confirm = useContext(ConfirmContext)
	if (!confirm) throw new Error('useConfirm needs a ConfirmProvider')
	return confirm
}
