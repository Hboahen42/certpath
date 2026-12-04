import { createContext } from 'react'

/*
 * Course research state shared across pages (components/certifications/RecommendationsProvider.jsx).
 *   rows, pending, status: 'idle' | 'loading' | 'ready' | 'error', error
 *   start()             research new courses (the Certifications page calls it on each visit; costs nothing when
 *                       nothing is new, since the backend only looks up courses it hasn't yet)
 *   refresh({ retryFailed, redoAll })  same, on demand (e.g. after "I've taken this"); retryFailed also retries
 *                       failed courses; redoAll looks every course up again (uses the student's key)
 *   needsConfirmation   course codes waiting for the student's OK (more than 3 new courses at once)
 *   approve()           OK those: look them up (and don't ask again for them this session)
 *   reset()             forget everything (the key was removed)
 */
export const RecommendationsContext = createContext({
  rows: [],
  pending: 0,
  status: 'idle',
  error: null,
  needsConfirmation: [],
  start: () => {},
  approve: async () => ({ data: null, error: null }),
  refresh: async () => ({ data: null, error: null }),
  reset: () => {},
})
