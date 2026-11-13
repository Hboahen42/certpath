import { Loader2 } from 'lucide-react'

// Google's official "G" mark, drawn to spec. The brand logo is required on this button.
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

const MARKS = { google: GoogleMark }

/**
 * "Continue with Google" (one button per enabled provider) and an "or" divider under it.
 *   providers     From parseEnabledProviders(); empty renders nothing (no divider either).
 *   pendingId     Provider being redirected to: it shows a spinner and the buttons are disabled.
 *   dividerLabel  Text in the divider, e.g. "or sign in with email".
 */
export default function ProviderButtons({ providers, onSelect, pendingId = null, disabled = false, dividerLabel = 'or' }) {
  if (!providers.length) return null

  return (
    <div>
      <div className="space-y-3">
        {providers.map(({ id, label }) => {
          const Mark = MARKS[id]
          const isPending = pendingId === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              disabled={disabled || pendingId !== null}
              aria-busy={isPending}
              data-provider={id}
              className={`brand-button brand-button-${id}`}
            >
              {isPending ? <Loader2 size={20} aria-hidden="true" className="animate-spin" /> : Mark && <Mark />}
              <span>{label}</span>
            </button>
          )
        })}
      </div>
      <div className="my-7 flex items-center gap-4 text-footnote text-ink-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line-strong" />
        {dividerLabel}
        <span className="h-px flex-1 bg-line-strong" />
      </div>
    </div>
  )
}
