import { ChevronLeft } from 'lucide-react'

/**
 * Full-screen step layout for Get started, onboarding, sign-in and password screens (iOS onboarding
 * style): a header with Back + a thin progress bar, a big left-aligned question, the content, and the
 * main button pinned to the bottom on phones (inline under the content from `sm` up).
 *
 *   onBack        Back button handler; omit to hide it (the space is kept so the layout doesn't jump).
 *   progress      { current, total } or null for no bar.
 *   headerAction  Optional element at the top right (e.g. "Skip").
 *   title, subtitle, titleRef (focused when the step changes, for screen readers)
 *   footer        Buttons/links pinned at the bottom.
 */
export default function FlowScreen({
  onBack, backLabel = 'Back', progress = null, headerAction = null, title, subtitle, titleRef, titleId = 'flow-title', icon = null, children, footer,
}) {
  const percent = progress ? Math.round((progress.current / progress.total) * 100) : 0

  return (
    <div className="flex min-h-[100dvh] flex-col bg-canvas">
      <header className="mx-auto flex w-full max-w-[460px] items-center gap-4 px-5 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:pt-10">
        <div className="w-10 shrink-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              className="pressable flex h-10 w-10 items-center justify-center rounded-full bg-fill text-ink hover:bg-fill-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ChevronLeft size={22} strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex-1">
          {progress && (
            <div
              role="progressbar"
              aria-label="Progress"
              aria-valuemin={1}
              aria-valuemax={progress.total}
              aria-valuenow={progress.current}
              aria-valuetext={`Step ${progress.current} of ${progress.total}`}
              className="h-1.5 overflow-hidden rounded-full bg-fill-strong"
            >
              <div className="h-full rounded-full bg-ink transition-[width] duration-500 ease-spring" style={{ width: `${percent}%` }} />
            </div>
          )}
        </div>
        <div className="flex w-10 shrink-0 justify-end">{headerAction}</div>
      </header>

      <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col px-5 pb-6 pt-8 sm:flex-none sm:pt-12">
        {icon && <div className="mb-6">{icon}</div>}
        <h1
          id={titleId}
          ref={titleRef}
          tabIndex={titleRef ? -1 : undefined}
          className="text-[2rem] font-bold leading-[1.1] tracking-[-0.025em] text-ink outline-none sm:text-[2.25rem]"
        >
          {title}
        </h1>
        {subtitle && <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-muted">{subtitle}</p>}
        <div className="mt-8">{children}</div>
      </main>

      {footer && (
        <footer className="sticky bottom-0 mx-auto w-full max-w-[460px] bg-gradient-to-t from-canvas from-70% to-transparent px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6 sm:static sm:bg-none sm:pt-2">
          {footer}
        </footer>
      )}
    </div>
  )
}
