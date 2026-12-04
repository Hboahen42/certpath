import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../features/notifications/toastContext'
import { RecommendationsContext } from '../../features/certifications/recommendationsContext'
import { summarizeResearch } from '../../features/certifications/researchStatus'
import { listRecommendations, refreshRecommendations } from '../../services/aiService'

const POLL_INTERVAL_MS = 4000
const EMPTY = { userId: null, started: false, loading: false, data: null, error: null, needsConfirmation: [] }

/**
 * Keeps the student's course research for the whole signed-in app (it lives in AppLayout), so it keeps checking
 * while research runs even after leaving Certifications. Results show as each course finishes (every 4 s), and when
 * the last one is done a toast says so, with a "View" link when the student is on another page.
 * Research only starts when the Certifications page calls start(), never just because the app loaded.
 */
export default function RecommendationsProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const { showToast } = useToast()
  const { pathname } = useLocation()
  const [state, setState] = useState(EMPTY)
  const pendingRef = useRef(0)
  // Courses the student OK'd looking up this session (a big batch runs 8 at a time; the rest shouldn't ask again).
  const approvedRef = useRef(new Set())
  const pathnameRef = useRef(pathname)

  useEffect(() => {
    pathnameRef.current = pathname
  }, [pathname])

  // Called with every fresh listing: notices the moment the last pending course finished.
  const applyListing = useCallback((data) => {
    const before = pendingRef.current
    const after = data?.pending ?? 0
    pendingRef.current = after
    if (before > 0 && after === 0) {
      const { done, matchCount } = summarizeResearch(data.rows)
      const onCertifications = pathnameRef.current.startsWith('/certifications')
      showToast({
        message: 'Your certification recommendations are ready',
        detail: `Looked up ${done.length} ${done.length === 1 ? 'course' : 'courses'}: ${matchCount} ${matchCount === 1 ? 'match' : 'matches'} found.`,
        action: onCertifications ? null : { label: 'View', to: '/certifications' },
      })
    }
  }, [showToast])

  const refresh = useCallback(async (options = {}) => {
    setState(previous => ({ ...(previous.userId === userId ? previous : EMPTY), userId, started: true, loading: true }))
    const refreshed = await refreshRecommendations({ ...options, approvedCodes: [...approvedRef.current] })
    // A rate-limited refresh still lets the student see what was already researched.
    if (refreshed.error && refreshed.error.kind !== 'too_many_requests') {
      setState(previous => ({ ...previous, loading: false, error: refreshed.error }))
      return refreshed
    }
    if (refreshed.data) {
      const waiting = Array.isArray(refreshed.data.needsConfirmation) ? refreshed.data.needsConfirmation : []
      setState(previous => ({ ...previous, needsConfirmation: waiting }))
    }
    const listed = await listRecommendations()
    if (listed.data) applyListing(listed.data)
    setState(previous => ({ ...previous, loading: false, data: listed.data ?? previous.data, error: listed.error }))
    return listed
  }, [userId, applyListing])

  const start = useCallback(() => { refresh() }, [refresh])

  // The student OK'd the waiting batch: remember those courses and start looking them up.
  const approve = useCallback(() => {
    const waiting = state.userId === userId ? state.needsConfirmation : []
    waiting.forEach(code => approvedRef.current.add(code))
    return refresh({ confirmed: true })
  }, [refresh, state.userId, state.needsConfirmation, userId])

  const reset = useCallback(() => {
    pendingRef.current = 0
    approvedRef.current = new Set()
    setState(EMPTY)
  }, [])

  const isCurrent = state.userId === userId && state.started
  const pending = isCurrent ? state.data?.pending ?? 0 : 0

  useEffect(() => {
    if (!isCurrent || pending === 0) return undefined
    let active = true
    const timer = setInterval(async () => {
      const listed = await listRecommendations()
      if (!active || !listed.data) return
      applyListing(listed.data)
      setState(previous => ({ ...previous, data: listed.data, error: null }))
    }, POLL_INTERVAL_MS)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [isCurrent, pending, applyListing])

  let status = 'idle'
  if (isCurrent) {
    if (state.data) status = 'ready'
    else if (state.error) status = 'error'
    else status = 'loading'
  }

  const value = useMemo(() => ({
    rows: isCurrent ? state.data?.rows ?? [] : [],
    pending,
    status,
    error: isCurrent ? state.error : null,
    needsConfirmation: isCurrent ? state.needsConfirmation : [],
    start,
    refresh,
    approve,
    reset,
  }), [isCurrent, state.data, state.error, state.needsConfirmation, pending, status, start, refresh, approve, reset])

  return <RecommendationsContext.Provider value={value}>{children}</RecommendationsContext.Provider>
}
