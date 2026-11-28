import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Checkbox from '@mui/material/Checkbox'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormGroup from '@mui/material/FormGroup'
import FormHelperText from '@mui/material/FormHelperText'
import FormLabel from '@mui/material/FormLabel'
import MenuItem from '@mui/material/MenuItem'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { ImportPreview, ImportProfile } from '@/shared/api'

type Props = {
	profile: ImportProfile
	/** The preview of the chosen file, for its column names. */
	preview: ImportPreview | null
	onChange: (profile: ImportProfile) => void
	onSave: () => void
	onCancel: (() => void) | null
	busy: boolean
}

const DATE_FORMATS = [
	{ format: '%d/%m/%Y', example: '31/12/2026' },
	{ format: '%d.%m.%Y', example: '31.12.2026' },
	{ format: '%d-%m-%Y', example: '31-12-2026' },
	{ format: '%Y-%m-%d', example: '2026-12-31' },
	{ format: '%m/%d/%Y', example: '12/31/2026' },
	{ format: '%d/%m/%y', example: '31/12/26' },
]

const DELIMITERS = [
	{ value: ';', label: 'Semicolon ;' },
	{ value: ',', label: 'Comma ,' },
	{ value: '\t', label: 'Tab' },
]

/** MUI's select treats '' as no value (the label covers it), so "None" gets a value of its own. */
const NO_THOUSANDS = 'none'

const THOUSANDS = [
	{ value: NO_THOUSANDS, label: 'None' },
	{ value: '.', label: 'Point .' },
	{ value: ',', label: 'Comma ,' },
	{ value: ' ', label: 'Space' },
	{ value: '\'', label: 'Apostrophe \'' },
]

/** A row of fields that wraps on narrow screens. */
function FieldRow({ children }: { children: React.ReactNode }) {
	return (
		<Stack direction="row" spacing={2} useFlexGap sx={{ 'flexWrap': 'wrap', '& > *': { flex: '1 1 180px' } }}>
			{children}
		</Stack>
	)
}

/** The setup step of an Import profile: the file's layout, column by column. */
export default function ImportProfileForm({ profile, preview, onChange, onSave, onCancel, busy }: Props) {
	const columns = preview?.columns ?? []
	const set = <K extends keyof ImportProfile>(key: K, value: ImportProfile[K]) => onChange({ ...profile, [key]: value })
	const knownFormat = DATE_FORMATS.some((f) => f.format === profile.date_format)

	function toggleDescription(column: string, on: boolean) {
		const rest = profile.description_columns.filter((c) => c !== column)
		set('description_columns', on ? [...rest, column] : rest)
	}

	return (
		<Card variant="outlined">
			<CardContent
				component="form"
				onSubmit={(e: React.FormEvent) => {
					e.preventDefault()
					onSave()
				}}
			>
				<Stack spacing={2}>
					<Box>
						<Typography variant="h6" component="h2">Import profile</Typography>
						<Typography variant="body2" color="textSecondary">
							Describe this bank's CSV layout once. Later Imports into this Account use it again, and you can edit it at any time.
						</Typography>
					</Box>
					<TextField
						label="Name"
						value={profile.name}
						placeholder="e.g. Bank current account CSV"
						onChange={(e) => set('name', e.target.value)}
					/>

					<FieldRow>
						<TextField
							select
							label="Encoding"
							value={profile.encoding}
							onChange={(e) => set('encoding', e.target.value as ImportProfile['encoding'])}
						>
							<MenuItem value="utf-8">UTF-8</MenuItem>
							<MenuItem value="windows-1252">Windows-1252</MenuItem>
						</TextField>
						<TextField select label="Separator" value={profile.delimiter} onChange={(e) => set('delimiter', e.target.value)}>
							{DELIMITERS.map((d) => (
								<MenuItem key={d.label} value={d.value}>
									{d.label}
								</MenuItem>
							))}
						</TextField>
						<TextField
							type="number"
							label="Lines before the header"
							value={profile.skip_rows}
							slotProps={{ htmlInput: { min: 0 } }}
							onChange={(e) => set('skip_rows', Math.max(0, Number(e.target.value) || 0))}
						/>
					</FieldRow>

					<FieldRow>
						<ColumnField label="Date column" columns={columns} value={profile.date_column} onChange={(v) => set('date_column', v ?? '')} />
						<TextField
							select
							label="Date format"
							value={knownFormat ? profile.date_format : 'custom'}
							onChange={(e) => set('date_format', e.target.value === 'custom' ? '' : e.target.value)}
						>
							{DATE_FORMATS.map((f) => (
								<MenuItem key={f.format} value={f.format}>
									{f.example}
								</MenuItem>
							))}
							<MenuItem value="custom">Other…</MenuItem>
						</TextField>
						{!knownFormat && (
							<TextField
								label="Format"
								helperText="%d day, %m month, %Y year"
								value={profile.date_format}
								onChange={(e) => set('date_format', e.target.value)}
							/>
						)}
					</FieldRow>

					<FormControl>
						<FormLabel id="import-amounts">Amounts</FormLabel>
						<RadioGroup
							aria-labelledby="import-amounts"
							value={profile.amount_mode}
							onChange={(e) => set('amount_mode', e.target.value as ImportProfile['amount_mode'])}
						>
							<FormControlLabel value="signed" control={<Radio />} label="One column, negative = money out" />
							<FormControlLabel value="split" control={<Radio />} label="Separate debit and credit columns" />
						</RadioGroup>
					</FormControl>
					<FieldRow>
						{profile.amount_mode === 'signed'
							? (
									<ColumnField label="Amount column" columns={columns} value={profile.amount_column} onChange={(v) => set('amount_column', v)} />
								)
							: (
									<>
										<ColumnField label="Debit column (money out)" columns={columns} value={profile.debit_column} onChange={(v) => set('debit_column', v)} />
										<ColumnField label="Credit column (money in)" columns={columns} value={profile.credit_column} onChange={(v) => set('credit_column', v)} />
									</>
								)}
						<TextField
							select
							label="Decimal separator"
							value={profile.decimal_sep}
							onChange={(e) => set('decimal_sep', e.target.value as ',' | '.')}
						>
							<MenuItem value=",">Comma 1,50</MenuItem>
							<MenuItem value=".">Point 1.50</MenuItem>
						</TextField>
						<TextField
							select
							label="Thousands separator"
							value={profile.thousands_sep ?? NO_THOUSANDS}
							onChange={(e) => set('thousands_sep', e.target.value === NO_THOUSANDS ? null : e.target.value)}
						>
							{THOUSANDS.map((t) => (
								<MenuItem key={t.label} value={t.value}>
									{t.label}
								</MenuItem>
							))}
						</TextField>
					</FieldRow>

					<FormControl component="fieldset">
						<FormLabel component="legend">Description columns (joined in the order you tick them)</FormLabel>
						{columns.length === 0 && <FormHelperText sx={{ mx: 0 }}>Choose a file to see its columns.</FormHelperText>}
						<FormGroup row>
							{columns.map((c) => (
								<FormControlLabel
									key={c}
									label={c}
									control={(
										<Checkbox
											checked={profile.description_columns.includes(c)}
											onChange={(e) => toggleDescription(c, e.target.checked)}
										/>
									)}
								/>
							))}
						</FormGroup>
						{profile.description_columns.length > 1 && (
							<FormHelperText sx={{ mx: 0 }}>{`Joined as: ${profile.description_columns.join(' + ')}`}</FormHelperText>
						)}
					</FormControl>

					<ColumnField
						label="Balance column (optional, used to check the balance)"
						columns={columns}
						value={profile.balance_column}
						optional
						onChange={(v) => set('balance_column', v)}
					/>

					<Stack direction="row" spacing={1}>
						<Button type="submit" variant="contained" disabled={busy}>
							Save Import profile
						</Button>
						{onCancel && (
							<Button onClick={onCancel}>
								Cancel
							</Button>
						)}
					</Stack>
				</Stack>
			</CardContent>
		</Card>
	)
}

function ColumnField({
	label,
	columns,
	value,
	optional,
	onChange,
}: {
	label: string
	columns: string[]
	value: string | null
	optional?: boolean
	onChange: (value: string | null) => void
}) {
	if (columns.length === 0) {
		return <TextField label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)} />
	}
	const options = value && !columns.includes(value) ? [value, ...columns] : columns
	return (
		<TextField
			select
			label={label}
			value={value ?? ''}
			onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}
			slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
		>
			<MenuItem value="">
				<Typography component="span" color="textSecondary">{optional ? 'None' : 'Choose…'}</Typography>
			</MenuItem>
			{options.map((c) => (
				<MenuItem key={c} value={c}>
					{c}
				</MenuItem>
			))}
		</TextField>
	)
}
