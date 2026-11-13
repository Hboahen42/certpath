/**
 * Reads the Supabase settings from Vite's env object and fails loudly when one is missing,
 * so a blank page comes with a message that says what to fix.
 * Only the publishable (anon) key belongs here; never the service-role key.
 */
export function readSupabaseConfig(env) {
  const url = typeof env?.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : ''
  const key = typeof env?.VITE_SUPABASE_PUBLISHABLE_KEY === 'string' ? env.VITE_SUPABASE_PUBLISHABLE_KEY.trim() : ''

  const missing = [
    !url && 'VITE_SUPABASE_URL',
    !key && 'VITE_SUPABASE_PUBLISHABLE_KEY',
  ].filter(Boolean)

  if (missing.length) {
    throw new Error(
      `Missing Supabase setting${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. ` +
      'Add them to frontend/.env.local (see frontend/.env.example) and restart `npm run dev`.'
    )
  }

  try {
    new URL(url)
  } catch {
    throw new Error(`VITE_SUPABASE_URL is not a valid URL: "${url}".`)
  }

  return { url, key }
}
