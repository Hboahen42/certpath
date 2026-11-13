import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { ROW, ROW_INPUT_START } from '../courses/formStyles'

/**
 * One labelled input row inside a GROUP (iOS grouped-list style).
 *   error   Message shown under the group by the parent; here it only sets aria-invalid/-describedby.
 *   hintId  id of hint text to describe the input when there's no error.
 * type="password" adds a show/hide toggle.
 */
export default function TextRow({
  id, label, value, onChange, type = 'text', error, hintId, inputRef, labelClassName = 'w-24', ...inputProps
}) {
  const [isRevealed, setIsRevealed] = useState(false)
  const isPassword = type === 'password'
  const describedBy = error ? `${id}-error` : hintId

  return (
    <div className={ROW}>
      <label htmlFor={id} className={`${labelClassName} shrink-0 text-body text-ink`}>{label}</label>
      <input
        ref={inputRef}
        id={id}
        type={isPassword && isRevealed ? 'text' : type}
        value={value}
        onChange={event => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={ROW_INPUT_START}
        {...inputProps}
      />
      {isPassword && (
        <button
          type="button"
          onClick={() => setIsRevealed(revealed => !revealed)}
          aria-label="Show password"
          aria-pressed={isRevealed}
          aria-controls={id}
          className="pressable -mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-fill hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {isRevealed ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      )}
    </div>
  )
}
