import { useEffect, useState } from 'react'
import { listCatalogTerms } from '../services/semesterService'

/**
 * Terms available in the SEMO catalog, fetched when `enabled` turns true (e.g. a sheet opens).
 * Returns { terms, status: 'idle' | 'loading' | 'ready' | 'error' }.
 */
export function useCatalogTerms(enabled) {
  const [result, setResult] = useState({ loaded: false, terms: [], error: null })

  useEffect(() => {
    if (!enabled || result.loaded) return undefined
    let active = true
    listCatalogTerms().then(({ data, error }) => {
      if (active) setResult({ loaded: true, terms: data ?? [], error })
    })
    return () => { active = false }
  }, [enabled, result.loaded])

  let status = 'idle'
  if (enabled) status = !result.loaded ? 'loading' : result.error ? 'error' : 'ready'
  return { terms: result.terms, status }
}
