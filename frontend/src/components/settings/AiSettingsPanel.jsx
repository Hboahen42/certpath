import { useId, useState } from 'react'
import { CheckCircle2, Loader2, Lock } from 'lucide-react'
import ConfirmSheet from '../ui/ConfirmSheet'
import ResearchSharingSetting from '../certifications/ResearchSharingSetting'
import FormAlert from '../auth/FormAlert'
import { AI_PROVIDERS, DEFAULT_PROVIDER, aiProviderName, formatCheckedDate, getAiProvider } from '../../features/certifications/aiProviders'
import { aiErrorMessage } from '../../features/certifications/aiErrors'

/**
 * AI assistant settings (Settings page): pick Claude or ChatGPT and save your own API key. The backend tests the key,
 * encrypts it and keeps it with your account; afterwards only "Saved key ending in ••7Q2x" is shown (the key never
 * comes back). A typed key lives only in this component's state, so leaving the page drops it.
 *   keyStatus  { provider, keyHint, verifiedAt } from useAiKey (provider null = no key)
 *   onSave     (provider, apiKey) => Promise<{ error }>
 *   onRemove   () => Promise<{ error }>
 *   sharing, onSharingChange   the shared-course-results opt-in (ResearchSharingSetting); omitted = not shown
 */
export default function AiSettingsPanel({ keyStatus, onSave, onRemove, sharing, onSharingChange }) {
  const saved = keyStatus?.provider ? keyStatus : null
  const [provider, setProvider] = useState(saved?.provider ?? DEFAULT_PROVIDER)
  const [apiKey, setApiKey] = useState('')
  const [isReplacing, setIsReplacing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isRemoving, setIsRemoving] = useState(false)
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false)
  const [error, setError] = useState(null)
  const [savedMessage, setSavedMessage] = useState(null)
  const helpId = useId()

  const chosen = getAiProvider(provider)
  const showsSavedKey = Boolean(saved && saved.provider === provider && !isReplacing)
  const checkedOn = formatCheckedDate(saved?.verifiedAt)

  const pickProvider = (id) => {
    setProvider(id)
    setApiKey('')
    setError(null)
    setSavedMessage(null)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const trimmed = apiKey.trim()
    if (isSaving || !trimmed) return
    setIsSaving(true)
    setError(null)
    setSavedMessage(null)
    const { error: saveError } = (await onSave(provider, trimmed)) ?? {}
    setIsSaving(false)
    if (saveError) {
      setError(aiErrorMessage(saveError))
      return
    }
    setApiKey('')
    setIsReplacing(false)
    setSavedMessage(`Your ${aiProviderName(provider)} key works and is saved.`)
  }

  const handleRemove = async () => {
    setIsConfirmingRemove(false)
    setIsRemoving(true)
    setError(null)
    setSavedMessage(null)
    const { error: removeError } = (await onRemove()) ?? {}
    setIsRemoving(false)
    if (removeError) setError(aiErrorMessage(removeError))
  }

  return (
    <div>
      <p id="ai-settings-intro" className="mb-4 text-body text-ink-muted">
        Choose Claude or ChatGPT for certification suggestions and chat. Use your own API key; your AI provider bills
        you for requests.
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        <fieldset className="space-y-2.5">
          <legend className="app-label">Provider</legend>
          {AI_PROVIDERS.map(option => {
            const isChosen = option.id === provider
            const isSaved = saved?.provider === option.id
            return (
              <label
                key={option.id}
                className={`flex cursor-pointer items-center gap-3.5 rounded-row border px-4 py-3 transition-colors ${
                  isChosen ? 'border-accent bg-accent-soft' : 'border-line-strong hover:bg-fill'
                }`}
              >
                <input
                  type="radio"
                  name="ai-provider"
                  value={option.id}
                  checked={isChosen}
                  onChange={() => pickProvider(option.id)}
                  className="h-4.5 w-4.5 accent-accent"
                />
                <span className="flex-1">
                  <span className="block text-body font-semibold text-ink">{option.name}</span>
                  <span className="block text-footnote text-ink-muted">by {option.maker}</span>
                </span>
                {isSaved
                  ? <span className="rounded-full bg-success-soft px-2.5 py-1 text-caption font-semibold text-success">Connected</span>
                  : <span className="text-caption text-ink-muted">Not connected</span>}
              </label>
            )
          })}
        </fieldset>

        {showsSavedKey ? (
          <div className="space-y-2">
            <p className="app-label">{chosen?.name} API key</p>
            <div className="flex items-center gap-2 rounded-row border border-line bg-surface-raised py-1.5 pl-4 pr-1.5">
              <span className="flex-1 text-body text-ink">Saved key ending in ••{saved.keyHint}</span>
              <button type="button" onClick={() => setIsReplacing(true)} className="app-button-secondary px-3.5 py-1.5 text-footnote">
                Replace
              </button>
            </div>
            {checkedOn && (
              <p className="flex items-center gap-1.5 text-footnote text-success">
                <CheckCircle2 size={15} aria-hidden="true" /> Key worked when checked on {checkedOn}.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <label htmlFor="ai-api-key" className="app-label">{chosen?.name} API key</label>
            <input
              id="ai-api-key"
              type="password"
              value={apiKey}
              onChange={event => setApiKey(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="none"
              aria-describedby={helpId}
              placeholder="Paste your key"
              className="app-field"
            />
            <p id={helpId} className="text-footnote text-ink-muted">
              How do I get a key?{' '}
              <a href={chosen?.keyHelpUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline-offset-2 hover:underline">
                Open the {chosen?.console}
              </a>
              . Your provider may require billing before the key will work.
              {saved && saved.provider !== provider && ` Saving replaces your ${aiProviderName(saved.provider)} key.`}
            </p>
          </div>
        )}

        <div className="flex gap-3 rounded-row bg-surface-raised p-3.5">
          <Lock size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-soft" />
          <p className="text-footnote text-ink-soft">
            We encrypt your key and save it to your CertPath account so you can use it across devices. We don&apos;t show
            or log it, or use it for other students. Your requests may include course codes, titles, and the questions
            you type; your name and email aren&apos;t sent to the AI provider.
          </p>
        </div>

        <FormAlert>{error}</FormAlert>
        <FormAlert tone="success">{savedMessage}</FormAlert>

        {/* Its switch is type="button", so it never submits the key form. */}
        {sharing && onSharingChange && <ResearchSharingSetting sharing={sharing} onChange={onSharingChange} />}

        <div className="flex gap-2 border-t border-line pt-4">
          {saved && (
            <button
              type="button"
              onClick={() => setIsConfirmingRemove(true)}
              disabled={isRemoving || isSaving}
              className="pressable rounded-full bg-danger-soft px-4 py-2.5 text-sm font-semibold text-danger hover:bg-danger/15 disabled:opacity-60"
            >
              {isRemoving ? 'Removing…' : 'Remove key'}
            </button>
          )}
          {!showsSavedKey && (
            <button type="submit" disabled={isSaving || !apiKey.trim()} className="app-button-primary flex-1 disabled:opacity-60">
              {isSaving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
              {isSaving ? 'Checking key…' : 'Save key'}
            </button>
          )}
        </div>
      </form>

      <ConfirmSheet
        isOpen={isConfirmingRemove}
        title={`Remove your ${aiProviderName(saved?.provider)} key?`}
        message="Your key will be deleted. Recommendations and chat won't work until you add another one."
        confirmLabel="Remove key"
        onCancel={() => setIsConfirmingRemove(false)}
        onConfirm={handleRemove}
      />
    </div>
  )
}
