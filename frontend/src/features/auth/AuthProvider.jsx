import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AuthContext } from './AuthContext'
import { getSession, onAuthChange } from '../../services/authService'
import { getProfile } from '../../services/profileService'
import { getFirstName } from '../greeting/pickGreeting'
import { resetGreeting } from '../../hooks/useGreeting'
import { clearDraft } from '../onboarding/onboardingDraft'
import { getBrowserStorage } from '../greeting/greetingSession'

/*
 * Session + profile for the whole app. Must sit inside <BrowserRouter> (it routes PASSWORD_RECOVERY).
 *
 *   session        Supabase session, null when signed out, undefined while it's being read.
 *   user           session.user or null.
 *   loading        true until the first session check finishes.
 *   profile        { firstName, school, major, careerGoal, onboardedAt } or null (no row yet).
 *   profileStatus  'none' (signed out) | 'loading' | 'ready' | 'error'.
 *   firstName      Best first name for the greeting/avatar (profile, then provider metadata).
 *   refreshProfile Re-reads the profile (e.g. "Try again" after an error).
 *   applyProfile   Stores a profile the caller just saved, so guards see it without another request.
 *
 * Greeting: rotates on SIGNED_OUT here, and on explicit sign-ins in the sign-in and callback pages.
 * Never on SIGNED_IN: Supabase also fires it when a session is recovered or the tab regains focus.
 */
export default function AuthProvider({ children }) {
  const navigate = useNavigate()
  const navigateRef = useRef(navigate)
  const [session, setSession] = useState(undefined)
  // Keyed by user id so a different user (or sign-out) reads as "loading" until their row arrives.
  const [profileState, setProfileState] = useState({ userId: null, profile: null, error: null })
  const [profileRequest, setProfileRequest] = useState(0)

  useEffect(() => {
    navigateRef.current = navigate
  }, [navigate])

  useEffect(() => {
    let active = true
    getSession().then(({ data }) => {
      if (active) setSession(current => (current === undefined ? data?.session ?? null : current))
    })
    const unsubscribe = onAuthChange((event, nextSession) => {
      setSession(nextSession ?? null)
      if (event === 'SIGNED_OUT') {
        resetGreeting()
        // Leftover Get started answers must not end up on the next account that signs in here.
        clearDraft(getBrowserStorage('localStorage'))
      }
      if (event === 'PASSWORD_RECOVERY') navigateRef.current('/update-password', { replace: true })
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const user = session?.user ?? null
  const userId = user?.id ?? null

  useEffect(() => {
    if (!userId) return undefined
    let active = true
    getProfile(userId).then(({ data, error }) => {
      if (active) setProfileState({ userId, profile: data, error: error ?? null })
    })
    return () => { active = false }
  }, [userId, profileRequest])

  const refreshProfile = useCallback(() => {
    setProfileState(state => ({ ...state, userId: null }))
    setProfileRequest(count => count + 1)
  }, [])

  const applyProfile = useCallback((profile) => {
    if (userId) setProfileState({ userId, profile, error: null })
  }, [userId])

  const value = useMemo(() => {
    const isCurrent = userId !== null && profileState.userId === userId
    const profile = isCurrent ? profileState.profile : null
    let profileStatus = 'none'
    if (userId) profileStatus = !isCurrent ? 'loading' : profileState.error ? 'error' : 'ready'

    return {
      session,
      user,
      loading: session === undefined,
      profile,
      profileStatus,
      firstName: getFirstName(user, profile),
      refreshProfile,
      applyProfile,
    }
  }, [session, user, userId, profileState, refreshProfile, applyProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
