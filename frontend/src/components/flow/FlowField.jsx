import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

/**
 * Large labelled text field (56px) for the flow screens. type="password" adds a show/hide button.
 *   error  Message shown under the field (and wired to aria-describedby / aria-invalid).
 *   hint   Helper text shown when there's no error.
 *   trailing  Optional element under the field on the right (e.g. "Forgot password?").
 */
export default function FlowField({
  id, label, value, onChange, type = 'text', error, hint, trailing = null, inputRef, ...inputProps
}) {
  const [isRevealed, setIsRevealed] = useState(false)
  const isPassword = type === 'password'
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-footnote font-semibold text-ink-soft">{label}</label>
      <div
        className={`flex h-14 items-center rounded-2xl border bg-surface pl-4 pr-2 transition-[border-color,box-shadow] focus-within:ring-4 ${
          error
            ? 'border-danger focus-within:ring-danger/15'
            : 'border-line-strong focus-within:border-accent focus-within:ring-accent/15'
        }`}
      >
        <input
          ref={inputRef}
          id={id}
          type={isPassword && isRevealed ? 'text' : type}
          value={value}
          onChange={event => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className="h-full min-w-0 flex-1 bg-transparent pr-2 text-[1.0625rem] text-ink outline-none placeholder:text-ink-faint"
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setIsRevealed(revealed => !revealed)}
            aria-label="Show password"
            aria-pressed={isRevealed}
            aria-controls={id}
            className="pressable flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-fill hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            {isRevealed ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
          </button>
        )}
      </div>
      {(error || hint || trailing) && (
        <div className="mt-2 flex items-start justify-between gap-3 px-1">
          {error
            ? <p id={`${id}-error`} className="text-footnote text-danger">{error}</p>
            : hint ? <p id={`${id}-hint`} className="text-footnote text-ink-muted">{hint}</p> : <span />}
          {trailing}
        </div>
      )}
    </div>
  )
}
