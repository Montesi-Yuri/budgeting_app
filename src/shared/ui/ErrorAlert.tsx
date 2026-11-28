import Alert from '@mui/material/Alert'

/** An error shown inline, where it happened. Renders nothing without a message. */
export default function ErrorAlert({ message }: { message: string | null | undefined }) {
	if (!message) return null
	return <Alert severity="error" sx={{ my: 1 }}>{message}</Alert>
}
