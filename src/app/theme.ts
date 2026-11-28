import { createTheme, type Components, type Theme } from '@mui/material/styles'

/** Compact defaults for the PC, where the pages are dense with data. The phone keeps MUI's touch sizes. */
const COMPACT: Components<Theme> = {
	MuiTextField: { defaultProps: { size: 'small' } },
	MuiFormControl: { defaultProps: { size: 'small' } },
	MuiAutocomplete: { defaultProps: { size: 'small' } },
	MuiButton: { defaultProps: { size: 'small' } },
	MuiIconButton: { defaultProps: { size: 'small' } },
	MuiToggleButtonGroup: { defaultProps: { size: 'small' } },
	MuiChip: { defaultProps: { size: 'small' } },
	MuiTable: { defaultProps: { size: 'small' } },
	MuiList: { defaultProps: { dense: true } },
	MuiMenuItem: { defaultProps: { dense: true } },
}

/** The phone: Snackbars sit above the bottom navigation (56px) instead of covering it. */
const PHONE: Components<Theme> = {
	MuiSnackbar: { styleOverrides: { root: { bottom: 'calc(56px + 8px + env(safe-area-inset-bottom))' } } },
}

/** The stock Material look; light or dark follows the system (ADR 0004). */
export function createAppTheme(mobile: boolean) {
	return createTheme({
		cssVariables: true,
		colorSchemes: { light: true, dark: true },
		typography: { fontFamily: 'system-ui, "Segoe UI", Roboto, sans-serif' },
		components: mobile ? PHONE : COMPACT,
	})
}
