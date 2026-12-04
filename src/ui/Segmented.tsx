type Option<T extends string> = {
  value: T
  label: string
}

type SegmentedProps<T extends string> = {
  label: string
  options: Option<T>[]
  value: T | undefined
  onChange: (value: T) => void
}

/**
 * Single-choice control for a handful of options, e.g. the view of a screen.
 * The chosen segment is lifted, not painted in the accent, so it does not
 * compete with the screen's main action.
 */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl bg-surface p-1">
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={[
              'min-h-11 flex-1 rounded-lg px-2 text-sub transition-colors',
              selected ? 'bg-surface-2 font-semibold text-text' : 'text-muted',
            ].join(' ')}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
