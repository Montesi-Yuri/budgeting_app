import { createContext, useCallback, useContext, useState } from 'react'
import Snackbar from '@mui/material/Snackbar'

type Notify = (message: string) => void

const NotifyContext = createContext<Notify | null>(null)

type Message = { id: number, text: string }

let nextId = 0

/** Shows transient success messages in one Snackbar, one message at a time, in order. */
export function NotifyProvider({ children }: { children: React.ReactNode }) {
	const [queue, setQueue] = useState<Message[]>([])
	// False while the current message closes; the next one shows once it has faded out.
	const [open, setOpen] = useState(true)
	const current = queue[0]

	const notify = useCallback<Notify>((text) => {
		setQueue((q) => [...q, { id: nextId++, text }])
	}, [])

	return (
		<NotifyContext.Provider value={notify}>
			{children}
			<Snackbar
				key={current?.id}
				open={current !== undefined && open}
				message={current?.text}
				autoHideDuration={5000}
				onClose={(_, reason) => {
					if (reason !== 'clickaway') setOpen(false)
				}}
				slotProps={{
					transition: {
						onExited: () => {
							setQueue((q) => q.slice(1))
							setOpen(true)
						},
					},
				}}
			/>
		</NotifyContext.Provider>
	)
}

/** Shows a transient success message ("Added €12 · Coffee."). Errors stay inline, in an `ErrorAlert`. */
export function useNotify(): Notify {
	const notify = useContext(NotifyContext)
	if (!notify) throw new Error('useNotify needs a NotifyProvider')
	return notify
}
