/*
 * The AI providers a student can bring a key for. `id` matches the backend ('anthropic' | 'openai').
 * keyHelpUrl points at the provider's own console; CertPath never promises free credit.
 */
export const AI_PROVIDERS = [
  { id: 'anthropic', name: 'Claude', maker: 'Anthropic', keyHelpUrl: 'https://platform.claude.com/', console: 'Anthropic Console' },
  { id: 'openai', name: 'ChatGPT', maker: 'OpenAI', keyHelpUrl: 'https://platform.openai.com/', console: 'OpenAI platform' },
]

export const DEFAULT_PROVIDER = AI_PROVIDERS[0].id

/** The provider's details, or null for an unknown id. */
export function getAiProvider(id) {
  return AI_PROVIDERS.find(provider => provider.id === id) ?? null
}

/** "Claude" / "ChatGPT"; a neutral fallback for anything unknown. */
export function aiProviderName(id) {
  return getAiProvider(id)?.name ?? 'AI'
}

/** "Dec 2, 2026" from an ISO timestamp; null when missing or invalid. */
export function formatCheckedDate(isoTimestamp) {
  if (typeof isoTimestamp !== 'string') return null
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
