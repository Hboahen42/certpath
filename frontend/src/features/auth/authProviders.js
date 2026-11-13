/*
 * OAuth providers CertPath supports. `id` is Supabase's provider name.
 * Which ones show comes from VITE_AUTH_PROVIDERS (comma-separated ids, e.g. "google"), so a button only
 * appears once that provider is configured in Supabase. Microsoft (`azure`) was removed for now
 * (2026-11-12); adding it back is one entry here plus its button mark and colours.
 */
export const AUTH_PROVIDERS = [
  { id: 'google', label: 'Continue with Google' },
]

/** Providers enabled by an env string, in display order. Unknown ids are ignored. */
export function parseEnabledProviders(value) {
  if (typeof value !== 'string') return []
  const wanted = new Set(
    value.split(',')
      .map(part => part.trim().toLowerCase())
      .filter(Boolean)
  )
  return AUTH_PROVIDERS.filter(provider => wanted.has(provider.id))
}

export function getProvider(id) {
  return AUTH_PROVIDERS.find(provider => provider.id === id) ?? null
}
