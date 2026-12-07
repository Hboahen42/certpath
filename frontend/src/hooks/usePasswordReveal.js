import { useState } from 'react'

/**
 * Show/hide state for a password field. The eye button appears only once something is typed (`hasValue`), and
 * emptying the field hides the password again, so the next thing typed starts out masked.
 * Returns { hasValue, isRevealed, toggle }.
 */
export function usePasswordReveal(value) {
  const [revealed, setRevealed] = useState(false)
  const hasValue = typeof value === 'string' && value.length > 0
  // Adjusting state while rendering (React's pattern for state derived from props): no extra effect or render pass.
  if (!hasValue && revealed) setRevealed(false)
  return { hasValue, isRevealed: revealed && hasValue, toggle: () => setRevealed(current => !current) }
}
