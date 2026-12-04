import { useCallback, useEffect, useState } from 'react'
import { useAuth } from './useAuth'
import { getResearchSharing, setResearchSharing } from '../services/profileService'

/**
 * The student's shared-research choice (features/certifications/researchSharing.js explains it).
 *   value   true (on) | false (off) | null (not chosen yet: off)
 *   status  'loading' | 'ready' | 'error'
 *   set(enabled) => Promise<{ error }>  saves the choice
 */
export function useResearchSharing() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [result, setResult] = useState({ userId: null, value: null, error: null })

  useEffect(() => {
    if (!userId) return undefined
    let active = true
    getResearchSharing(userId).then(({ data, error }) => {
      if (active) setResult({ userId, value: data, error })
    })
    return () => { active = false }
  }, [userId])

  const set = useCallback(async (enabled) => {
    if (!userId) return { error: { kind: 'unauthorized' } }
    const { data, error } = await setResearchSharing(userId, enabled)
    if (!error) setResult({ userId, value: data, error: null })
    return { error }
  }, [userId])

  let status = 'loading'
  if (result.userId === userId && userId) status = result.error ? 'error' : 'ready'
  return { value: status === 'ready' ? result.value : null, status, set }
}
