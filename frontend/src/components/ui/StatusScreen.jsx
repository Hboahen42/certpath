import { Loader2, RotateCw } from 'lucide-react'

/**
 * Full-screen placeholder while the session or profile loads. The spinner fades in after a short
 * delay, so fast loads don't flash anything.
 */
export function LoadingScreen({ label = 'Loading CertPath' }) {
  return (
    <div role="status" className="flex min-h-[100dvh] items-center justify-center bg-canvas">
      <Loader2 size={26} aria-hidden="true" className="text-ink-faint [animation:spin_1s_linear_infinite,fade-in_200ms_ease-out_250ms_both]" />
      <span className="sr-only">{label}</span>
    </div>
  )
}

/** Error with a retry button: full screen, or `inline` inside the app layout (under the top bar). */
export function ErrorScreen({ title, message, onRetry, inline = false }) {
  return (
    <div className={`flex items-center justify-center bg-canvas px-6 ${inline ? 'h-full min-h-[20rem]' : 'min-h-[100dvh]'}`}>
      <div role="alert" className="max-w-sm text-center">
        <h1 className="text-title text-ink">{title}</h1>
        <p className="mt-2 text-body text-ink-muted">{message}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="app-button-primary mt-6">
            <RotateCw size={16} aria-hidden="true" />
            Try again
          </button>
        )}
      </div>
    </div>
  )
}
