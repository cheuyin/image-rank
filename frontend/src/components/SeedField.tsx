/** Seed number input with validation error + capability helper text. */

import { Field } from './ui/field'
import { NumberInputField, NumberInputRoot } from './ui/number-input'

interface Props {
  value: string
  disabled: boolean
  error: string | null
  helperText: string
  onChange: (value: string) => void
}

export default function SeedField({ value, disabled, error, helperText, onChange }: Props) {
  return (
    <Field label="Seed" invalid={!!error} errorText={error ?? undefined} helperText={helperText}>
      <NumberInputRoot
        value={value}
        disabled={disabled}
        min={0}
        max={999999}
        step={1}
        onValueChange={(e) => onChange(e.value)}
      >
        <NumberInputField placeholder="42" aria-label="Seed" />
      </NumberInputRoot>
    </Field>
  )
}
