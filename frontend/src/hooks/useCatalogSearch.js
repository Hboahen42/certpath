import { useEffect, useRef, useState } from 'react'
import { MIN_QUERY_LENGTH, fetchCatalogPage } from '../services/catalogService'
import { sanitizeSearchQuery } from '../features/schedule/planErrors'

export const SEARCH_DEBOUNCE_MS = 250

/**
 * The catalog list for one term, a page at a time. With fewer than 2 characters typed it lists every course
 * in the term (loaded at once); otherwise it searches, after a short pause in typing.
 * Returns { results, isSearch, status, retry, hasMore, loadMore, isLoadingMore, loadMoreFailed }:
 *   status   'idle' (no term) | 'loading' (first page) | 'ready' | 'error'. While a new list loads, the previous
 *            results stay (the list dims) instead of flashing empty.
 *   loadMore appends the next page; safe to call repeatedly (ignored while a page loads or when there is none).
 * Responses for an older query or term are ignored (request id), so fast typing never shows stale results.
 */
export function useCatalogSearch(termCode, query) {
  const safe = sanitizeSearchQuery(query)
  const isSearch = safe.length >= MIN_QUERY_LENGTH
  const effectiveQuery = isSearch ? safe : ''
  const listKey = termCode ? `${termCode}|${effectiveQuery.toLowerCase()}` : null
  const [attempt, setAttempt] = useState(0)
  const [list, setList] = useState({
    key: null, attempt: -1, results: [], hasMore: false, error: null, isLoadingMore: false, loadMoreFailed: false,
  })
  const requestRef = useRef(0)

  useEffect(() => {
    if (!listKey) return undefined
    const requestId = ++requestRef.current
    const timer = setTimeout(async () => {
      const { data, error } = await fetchCatalogPage({ termCode, query: effectiveQuery, offset: 0 })
      if (requestId !== requestRef.current) return
      setList({
        key: listKey, attempt, results: data?.courses ?? [], hasMore: Boolean(data?.hasMore), error,
        isLoadingMore: false, loadMoreFailed: false,
      })
    }, isSearch ? SEARCH_DEBOUNCE_MS : 0)
    return () => clearTimeout(timer)
    // `termCode`, `effectiveQuery` and `isSearch` are captured by listKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey, attempt])

  const isCurrent = list.key === listKey && list.attempt === attempt
  let status = 'idle'
  if (listKey) status = !isCurrent ? 'loading' : list.error ? 'error' : 'ready'

  const loadMore = async () => {
    if (!isCurrent || !list.hasMore || list.isLoadingMore || list.error) return
    const requestId = requestRef.current
    setList(previous => ({ ...previous, isLoadingMore: true, loadMoreFailed: false }))
    const { data, error } = await fetchCatalogPage({ termCode, query: effectiveQuery, offset: list.results.length })
    // A new query or retry started meanwhile: this page belongs to the old list.
    if (requestId !== requestRef.current) return
    setList(previous => (error
      ? { ...previous, isLoadingMore: false, loadMoreFailed: true }
      : {
          ...previous,
          results: [...previous.results, ...(data?.courses ?? [])],
          hasMore: Boolean(data?.hasMore),
          isLoadingMore: false,
        }))
  }

  return {
    results: listKey ? list.results : [],
    isSearch,
    status,
    retry: () => setAttempt(count => count + 1),
    hasMore: isCurrent && list.hasMore,
    loadMore,
    isLoadingMore: isCurrent && list.isLoadingMore,
    loadMoreFailed: isCurrent && list.loadMoreFailed,
  }
}
