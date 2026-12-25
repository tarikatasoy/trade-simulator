import type { ComponentProps, ReactNode } from 'react'

interface NumberFieldProps extends Omit<ComponentProps<'input'>, 'type' | 'onChange'> {
  label: string
  /** Etiketin sağında gösterilen ek bilgi */
  aside?: ReactNode
  onValueChange: (value: string) => void
}

export function NumberField({ label, aside, onValueChange, ...input }: NumberFieldProps) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-xs text-text-muted">
        <span>{label}</span>
        {aside}
      </span>
      <input
        type="number"
        inputMode="decimal"
        step="any"
        min="0"
        {...input}
        onChange={(e) => onValueChange(e.target.value)}
        className="field font-mono"
      />
    </label>
  )
}
