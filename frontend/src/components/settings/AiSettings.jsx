import { Loader2 } from 'lucide-react'
import AiSettingsPanel from './AiSettingsPanel'
import { useAiKey } from '../../hooks/useAiKey'
import { useRecommendations } from '../../hooks/useRecommendations'
import { useResearchSharing } from '../../hooks/useResearchSharing'
import { aiErrorMessage } from '../../features/certifications/aiErrors'

/**
 * Settings > AI assistant: the student's own Claude or ChatGPT key and the shared-results opt-in.
 * Recommendations are app-wide (RecommendationsProvider), so changes here pick research up again:
 *   a replaced key retries courses that failed with the old one (e.g. out of credit); finished ones are kept.
 *   turning sharing on fills in courses other students already looked up, for free.
 */
export default function AiSettings() {
  const ai = useAiKey()
  const { refresh } = useRecommendations()
  const sharing = useResearchSharing()

  const saveKey = async (provider, apiKey) => {
    const hadKey = ai.hasKey
    const result = await ai.save(provider, apiKey)
    if (!result?.error && hadKey) refresh({ retryFailed: true })
    return result
  }

  const changeSharing = async (enabled) => {
    const result = await sharing.set(enabled)
    if (!result.error && enabled && ai.hasKey) refresh()
    return result
  }

  if (ai.status === 'loading') {
    return (
      <p className="flex items-center gap-2 text-body text-ink-muted">
        <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Checking your AI settings…
      </p>
    )
  }

  if (ai.status === 'error') {
    return (
      <div role="alert" className="rounded-row border border-danger/20 bg-danger-soft p-3 text-footnote text-danger">
        We couldn&apos;t check your AI settings. {aiErrorMessage(ai.error)} We haven&apos;t made any changes.{' '}
        <button type="button" onClick={ai.reload} className="font-semibold underline">Try again</button>
      </div>
    )
  }

  return (
    <AiSettingsPanel
      keyStatus={ai.keyStatus}
      onSave={saveKey}
      onRemove={ai.remove}
      sharing={sharing}
      onSharingChange={changeSharing}
    />
  )
}
