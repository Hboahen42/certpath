import { Eye, EyeOff } from 'lucide-react'

/**
 * The eye button inside a password field (see hooks/usePasswordReveal). The label stays "Show password" and
 * aria-pressed says whether it is on, which is how screen readers announce a toggle button.
 *   controls  id of the input it reveals
 */
export default function PasswordRevealButton({ isRevealed, onToggle, controls, size = 18, className = '' }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label="Show password"
      aria-pressed={isRevealed}
      aria-controls={controls}
      className={`pressable flex shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-fill hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${className}`}
    >
      {isRevealed ? <EyeOff size={size} aria-hidden="true" /> : <Eye size={size} aria-hidden="true" />}
    </button>
  )
}
