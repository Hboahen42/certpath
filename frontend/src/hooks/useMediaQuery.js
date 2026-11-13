import { useEffect, useState } from 'react'

/** Whether a CSS media query (e.g. '(min-width: 1024px)') matches, updated when the window changes. */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)

  useEffect(() => {
    const list = window.matchMedia(query)
    const handleChange = (event) => setMatches(event.matches)
    list.addEventListener('change', handleChange)
    return () => list.removeEventListener('change', handleChange)
  }, [query])

  return matches
}
