/**
 * iOS-style on/off switch (role="switch"). Pair it with a visible label via `labelledBy` or give it
 * an `ariaLabel`.
 */
export default function Switch({ id, checked, onChange, labelledBy, ariaLabel, disabled = false }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50 ${
        checked ? 'bg-accent-fill' : 'bg-fill-strong'
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute left-0.5 h-6 w-6 rounded-full bg-thumb shadow-thumb transition-transform duration-200 ease-spring ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  )
}
