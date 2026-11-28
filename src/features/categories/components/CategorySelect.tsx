import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import ListSubheader from '@mui/material/ListSubheader'
import TextField from '@mui/material/TextField'
import type { Category } from '@/shared/api'
import { categoryChoices } from '../lib/categories'

type Props = {
	'categories': Category[]
	'value': string | null
	'onChange': (categoryId: string | null) => void
	'disabled'?: boolean
	'aria-label'?: string
}

type Option = { id: string | null, label: string, group: string }

/** Uncategorised comes first, outside the kind groups. */
const UNCATEGORISED: Option = { id: null, label: 'Uncategorised', group: '' }

/**
 * A Category picker grouped by kind; "Uncategorised" is an explicit choice (`null`).
 * With an `aria-label` it has no visible label (a table row); without one it is labelled "Category" (a form).
 */
export default function CategorySelect({ categories, value, onChange, disabled, ...rest }: Props) {
	const ariaLabel = rest['aria-label']
	const options: Option[] = [
		UNCATEGORISED,
		...categoryChoices(categories).flatMap((group) =>
			group.options.map((o) => ({ id: o.id, label: o.label, group: group.label }))),
	]
	// A Category deleted (e.g. on another Device) is not offered: show Uncategorised.
	const selected = options.find((o) => o.id === value) ?? UNCATEGORISED
	return (
		<Autocomplete
			options={options}
			value={selected}
			onChange={(_, option) => onChange(option.id)}
			groupBy={(o) => o.group}
			renderGroup={(params) => (
				<Box component="li" key={params.key}>
					{params.group && <ListSubheader component="div" sx={{ backgroundImage: 'var(--Paper-overlay)' }}>{params.group}</ListSubheader>}
					<Box component="ul" sx={{ p: 0 }}>{params.children}</Box>
				</Box>
			)}
			isOptionEqualToValue={(o, v) => o.id === v.id}
			disableClearable
			autoHighlight
			disabled={disabled}
			fullWidth
			sx={{ minWidth: 180 }}
			renderInput={(params) => (
				<TextField
					{...params}
					label={ariaLabel ? undefined : 'Category'}
					slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, 'aria-label': ariaLabel } }}
				/>
			)}
		/>
	)
}
