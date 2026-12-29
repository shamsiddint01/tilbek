import * as m from 'motion/react-m'
import { useId } from 'react'

interface SegmentedProps {
  label: string
  options: { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}

/** A filter with a few choices, all in sight. The marker slides to the chosen one. */
export function Segmented({ label, onChange, options, value }: SegmentedProps) {
  const id = useId()
  return (
    <div aria-label={label} className="segmented" role="group">
      {options.map((option) => (
        <button
          aria-pressed={option.value === value}
          key={option.value}
          onClick={() => onChange(option.value)}
          type="button"
        >
          {option.value === value && (
            <m.span
              className="segmented__marker"
              layoutId={id}
              transition={{ damping: 34, stiffness: 460, type: 'spring' }}
            />
          )}
          <span className="segmented__label">{option.label}</span>
        </button>
      ))}
    </div>
  )
}
