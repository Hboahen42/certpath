import { useState } from 'react'
import { Loader2, Users } from 'lucide-react'
import {
  SHARING_OFF_TEXT,
  SHARING_ON_POINTS,
  SHARING_PRIVACY_POINTS,
} from '../../features/certifications/researchSharing'

/**
 * Asked once on Certifications until the student chooses (sharing.value === null). Either choice can be changed
 * later in AI settings.
 *   onChoose   (enabled) => Promise<{ error }>
 */
export default function SharingChoiceCard({ onChoose }) {
  const [saving, setSaving] = useState(null) // true | false while saving that choice
  const [error, setError] = useState(null)

  const choose = async (enabled) => {
    setSaving(enabled)
    setError(null)
    const { error: saveError } = (await onChoose(enabled)) ?? {}
    setSaving(null)
    if (saveError) setError("Couldn't save your choice. Try again.")
  }

  return (
    <section aria-labelledby="sharing-choice-title" className="space-y-3 rounded-card border border-accent/30 bg-accent-soft p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <Users size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
        <div className="min-w-0 flex-1 space-y-2">
          <h2 id="sharing-choice-title" className="text-headline text-ink">Share course research to help avoid repeat AI searches?</h2>
          <ul className="list-disc space-y-1 pl-5 text-footnote text-ink-soft">
            {SHARING_ON_POINTS.map(point => <li key={point}>{point}</li>)}
          </ul>
          <details className="text-footnote text-ink-soft">
            <summary className="cursor-pointer font-medium text-ink">What&apos;s shared, and what never is</summary>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {SHARING_PRIVACY_POINTS.map(point => <li key={point}>{point}</li>)}
            </ul>
          </details>
          <p className="text-footnote text-ink-soft">
            <span className="font-medium text-ink">If you keep it off:</span> {SHARING_OFF_TEXT} You can change this any
            time in AI settings.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" onClick={() => choose(true)} disabled={saving !== null} className="app-button-primary disabled:opacity-60">
              {saving === true && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              Share my course research
            </button>
            <button type="button" onClick={() => choose(false)} disabled={saving !== null} className="app-button-secondary disabled:opacity-60">
              {saving === false && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              Keep my research private
            </button>
          </div>
          {error && <p role="alert" className="text-footnote text-danger">{error}</p>}
        </div>
      </div>
    </section>
  )
}
