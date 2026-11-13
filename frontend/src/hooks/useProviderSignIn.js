import { useEffect, useMemo, useState } from 'react'
import { parseEnabledProviders } from '../features/auth/authProviders'
import { mapAuthError } from '../features/auth/authErrors'
import { saveReturnTo } from '../features/auth/returnTo'
import { getBrowserStorage } from '../features/greeting/greetingSession'
import { signInWithProvider } from '../services/authService'

const REDIRECT_TIMEOUT_MS = 10000

/**
 * Google sign-in for the sign-in screen and the account step of Get started.
 * Returns { providers, pendingId, error, start(id) }. `returnTo` is where to land afterwards; it's kept in
 * sessionStorage because the page is left for the provider and comes back on /auth/callback.
 */
export function useProviderSignIn(returnTo) {
  const providers = useMemo(() => parseEnabledProviders(import.meta.env.VITE_AUTH_PROVIDERS), [])
  const [pendingId, setPendingId] = useState(null)
  const [error, setError] = useState(null)

  // Coming back with the browser's Back button restores the page from bfcache, spinner and all.
  useEffect(() => {
    const handlePageShow = (event) => { if (event.persisted) setPendingId(null) }
    window.addEventListener('pageshow', handlePageShow)
    return () => window.removeEventListener('pageshow', handlePageShow)
  }, [])

  // If the redirect never happens (offline, blocked), don't leave the buttons disabled forever.
  useEffect(() => {
    if (!pendingId) return undefined
    const timer = setTimeout(() => {
      setPendingId(null)
      setError("Couldn't reach the sign-in page. Check your connection and try again.")
    }, REDIRECT_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [pendingId])

  const start = async (providerId) => {
    setError(null)
    setPendingId(providerId)
    saveReturnTo(getBrowserStorage('sessionStorage'), returnTo)
    const { error: signInError } = await signInWithProvider(providerId)
    // On success the browser is already navigating to the provider; keep the spinner.
    if (signInError) {
      setPendingId(null)
      setError(mapAuthError(signInError))
    }
  }

  return { providers, pendingId, error, start }
}
