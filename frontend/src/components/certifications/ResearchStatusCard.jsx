import { useState } from 'react'
import { AlertTriangle, Loader2, Search } from 'lucide-react'
import { formatCourseCode } from '../../features/schedule/courseModel'
import { aiErrorMessage } from '../../features/certifications/aiErrors'
import { confirmationText, summarizeResearch } from '../../features/certifications/researchStatus'

/**
 * Where the AI research of the student's courses stands: "Checking N new courses" and courses that couldn't be looked
 * up (Try again, or Open AI settings when the key is the problem). Nothing when everything is done (cards show it).
 *   rows, providerName  from useRecommendations / the saved key
 *   onRetry             () => Promise<{ error }> (research failed courses again)
 *   onOpenSettings      opens AI settings
 *   needsConfirmation   course codes waiting for the student's OK (a big batch costs requests on their key)
 *   onApprove           () => Promise  looks those courses up
 *   sharing             the shared-results choice (true = on), for the cost text
 */
export default function ResearchStatusCard({
  rows, providerName, onRetry, onOpenSettings, needsConfirmation = [], onApprove, sharing = null,
}) {
  const [isRetrying, setIsRetrying] = useState(false)
  const [retryError, setRetryError] = useState(null)
  const [isApproving, setIsApproving] = useState(false)
  const { pending, failed, keyProblem } = summarizeResearch(rows)

  // Finished research shows as cards; this card is only for work in progress and failures.
  if (pending.length === 0 && failed.length === 0 && needsConfirmation.length === 0) return null

  const approve = async () => {
    setIsApproving(true)
    await onApprove()
    setIsApproving(false)
  }

  const retry = async () => {
    setIsRetrying(true)
    setRetryError(null)
    const { error } = (await onRetry()) ?? {}
    setIsRetrying(false)
    if (error) setRetryError(aiErrorMessage(error))
  }

  return (
    <section aria-label="Course research" className="space-y-3 rounded-card border border-line bg-surface p-4 shadow-sm sm:p-5">
      {needsConfirmation.length > 0 && (
        <div className="flex items-start gap-3">
          <Search size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-headline text-ink">
              Look up {needsConfirmation.length} more {needsConfirmation.length === 1 ? 'course' : 'courses'}?
            </p>
            <p className="text-footnote text-ink-muted">
              {needsConfirmation.map(code => formatCourseCode(code)).join(', ')}
            </p>
            <p className="text-footnote text-ink-soft">{confirmationText(needsConfirmation.length, providerName, sharing)}</p>
            <button type="button" onClick={approve} disabled={isApproving} className="app-button-primary disabled:opacity-60">
              {isApproving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              Look them up
            </button>
          </div>
        </div>
      )}

      {pending.length > 0 && (
        <div role="status" className="flex items-start gap-3">
          <Loader2 size={20} aria-hidden="true" className="mt-0.5 shrink-0 animate-spin text-accent" />
          <div className="min-w-0">
            <p className="text-headline text-ink">
              Checking {pending.length} new {pending.length === 1 ? 'course' : 'courses'}
            </p>
            <p className="mt-0.5 text-footnote text-ink-muted">
              {pending.map(row => formatCourseCode(row.courseCode)).join(', ')}. Looking up which certifications they
              prepare you for; this can take a minute per course. Uses your {providerName} key, and each course is
              looked up once.
            </p>
          </div>
        </div>
      )}

      {failed.length > 0 && (
        <div className="flex items-start gap-3">
          <AlertTriangle size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-danger" />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-headline text-ink">
              Couldn&apos;t look up {failed.length} {failed.length === 1 ? 'course' : 'courses'}
            </p>
            {keyProblem ? (
              <p className="text-footnote text-ink-soft">{aiErrorMessage(keyProblem)}</p>
            ) : (
              <ul className="space-y-1 text-footnote text-ink-soft">
                {failed.map(row => (
                  <li key={row.courseCode}>
                    <span className="font-medium text-ink">{formatCourseCode(row.courseCode)}</span>: {aiErrorMessage(row.errorKind)}
                  </li>
                ))}
              </ul>
            )}
            {/* Try again is offered for key problems too: e.g. the student added credit to the same key. */}
            <div className="flex flex-wrap gap-2">
              {keyProblem && (
                <button type="button" onClick={onOpenSettings} className="app-button-secondary">Open AI settings</button>
              )}
              <button type="button" onClick={retry} disabled={isRetrying} className="app-button-secondary disabled:opacity-60">
                {isRetrying && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                {keyProblem ? 'Try again with my key' : 'Try again'}
              </button>
            </div>
            {retryError && <p role="alert" className="text-footnote text-danger">{retryError}</p>}
          </div>
        </div>
      )}
    </section>
  )
}
