import { ROW, ROW_INPUT_START } from '../courses/formStyles'
import PasswordRevealButton from '../ui/PasswordRevealButton'
import { usePasswordReveal } from '../../hooks/usePasswordReveal'

/**
 * One labelled input row inside a GROUP (iOS grouped-list style).
 *   error   Message shown under the group by the parent; here it only sets aria-invalid/-describedby.
 *   hintId  id of hint text to describe the input when there's no error.
 * type="password" adds a show/hide toggle once something is typed.
 */
export default function TextRow({
  id, label, value, onChange, type = 'text', error, hintId, inputRef, labelClassName = 'w-24', ...inputProps
}) {
  const isPassword = type === 'password'
  const { hasValue, isRevealed, toggle } = usePasswordReveal(value)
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
      {isPassword && hasValue && (
        <PasswordRevealButton isRevealed={isRevealed} onToggle={toggle} controls={id} className="-mr-2 h-9 w-9" />
      )}
    </div>
  )
}
