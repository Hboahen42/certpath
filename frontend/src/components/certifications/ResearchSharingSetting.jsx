import { useId, useState } from 'react'
import { Users } from 'lucide-react'
import Switch from '../ui/Switch'
import {
  SHARING_OFF_EXISTING_TEXT,
  SHARING_OFF_TEXT,
  SHARING_ON_POINTS,
  SHARING_PRIVACY_POINTS,
  SHARING_TITLE,
  sharingSummary,
} from '../../features/certifications/researchSharing'

/**
 * The shared-course-results switch in AI settings (opt-in; off until the student turns it on).
 *   sharing    from useResearchSharing(): { value, status }
 *   onChange   (enabled) => Promise<{ error }>
 */
export default function ResearchSharingSetting({ sharing, onChange }) {
  const titleId = useId()
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState(null)
  const [turnedOff, setTurnedOff] = useState(false)
  const isOn = sharing.value === true

  const toggle = async (enabled) => {
    setIsSaving(true)
    setError(null)
    const { error: saveError } = (await onChange(enabled)) ?? {}
    setIsSaving(false)
    if (saveError) {
      setError("Couldn't save that. Try again.")
      return
    }
    setTurnedOff(!enabled && isOn)
  }

  return (
    <section aria-labelledby={titleId} className="space-y-3 border-t border-line pt-5">
      <div className="flex items-start gap-3">
        <Users size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <h3 id={titleId} className="text-body font-semibold text-ink">{SHARING_TITLE}</h3>
          <p className="text-footnote text-ink-muted">
            {sharing.status === 'error' ? "This setting couldn't be loaded right now." : sharingSummary(sharing.value)}
          </p>
        </div>
        <Switch
          checked={isOn}
          onChange={toggle}
          labelledBy={titleId}
          disabled={sharing.status !== 'ready' || isSaving}
        />
      </div>

      <ul className="list-disc space-y-1 pl-5 text-footnote text-ink-soft">
        {SHARING_ON_POINTS.map(point => <li key={point}>{point}</li>)}
      </ul>
      <details className="rounded-row bg-surface-raised px-3.5 py-2.5 text-footnote text-ink-soft">
        <summary className="cursor-pointer font-medium text-ink">What&apos;s shared, and what never is</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {SHARING_PRIVACY_POINTS.map(point => <li key={point}>{point}</li>)}
        </ul>
      </details>
      {!isOn && sharing.status === 'ready' && (
        <p className="text-footnote text-ink-soft">
          {SHARING_OFF_TEXT}
          {turnedOff && ` ${SHARING_OFF_EXISTING_TEXT}`}
        </p>
      )}
      {error && <p role="alert" className="text-footnote text-danger">{error}</p>}
    </section>
  )
}
