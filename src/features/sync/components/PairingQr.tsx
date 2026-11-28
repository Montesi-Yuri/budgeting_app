import Box from '@mui/material/Box'

/** The pairing code as a QR code (an SVG made by the shell), for the phone's camera. */
export default function PairingQr({ svg }: { svg: string }) {
	return (
		<Box
			component="img"
			alt="Pairing QR code: scan it with the phone"
			src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
			// Black on white whatever the theme, so the camera reads it.
			sx={{
				display: 'block',
				width: 'min(100%, 260px)',
				aspectRatio: '1',
				my: 1.5,
				bgcolor: '#fff',
				borderRadius: 1.5,
				imageRendering: 'pixelated',
			}}
		/>
	)
}
