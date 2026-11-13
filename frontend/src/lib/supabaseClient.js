import { createClient } from '@supabase/supabase-js'
import { readSupabaseConfig } from './supabaseConfig'

const { url, key } = readSupabaseConfig(import.meta.env)

// PKCE: OAuth and email links come back to /auth/callback (or /update-password) with a one-time `code`
// that supabase-js exchanges for a session on page load. The code verifier lives in localStorage, so a
// link opened in a different browser can't finish signing in (AuthCallbackPage explains that).
export const supabase = createClient(url, key, {
  auth: {
    flowType: 'pkce',
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  },
})
