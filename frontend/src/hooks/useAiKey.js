import { useCallback, useEffect, useState } from 'react'
import { useAuth } from './useAuth'
import { getKeyStatus, removeKey, saveKey } from '../services/aiService'

const NO_KEY = { provider: null, keyHint: null, verifiedAt: null }

/**
 * The signed-in student's saved AI key, as the backend describes it (never the key itself).
 * Returns { keyStatus: { provider, keyHint, verifiedAt }, hasKey, status: 'loading' | 'ready' | 'error', error,
 * reload, save(provider, apiKey), remove() }. save/remove resolve to { data, error } and update keyStatus on success.
 * Results are keyed by user + reload count, so a different user (or a reload) reads as loading.
 */
export function useAiKey() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [reloads, setReloads] = useState(0)
  const [result, setResult] = useState({ key: null, keyStatus: NO_KEY, error: null })
  const key = userId ? `${userId}:${reloads}` : null

  useEffect(() => {
    if (!key) return undefined
    let active = true
    getKeyStatus().then(({ data, error }) => {
      if (active) setResult({ key, keyStatus: data ?? NO_KEY, error })
    })
    return () => { active = false }
  }, [key])

  const save = useCallback(async (provider, apiKey) => {
    const response = await saveKey(provider, apiKey)
    if (response.data) setResult(previous => ({ ...previous, keyStatus: response.data, error: null }))
    return response
  }, [])

  const remove = useCallback(async () => {
    const response = await removeKey()
    if (!response.error) setResult(previous => ({ ...previous, keyStatus: NO_KEY, error: null }))
    return response
  }, [])

  const isCurrent = key !== null && result.key === key
  const keyStatus = isCurrent ? result.keyStatus : NO_KEY
  return {
    keyStatus,
    hasKey: Boolean(keyStatus.provider),
    status: !isCurrent ? 'loading' : result.error ? 'error' : 'ready',
    error: isCurrent ? result.error : null,
    reload: () => setReloads(count => count + 1),
    save,
    remove,
  }
}
