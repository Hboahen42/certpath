import { useEffect, useState } from 'react'

export const SCROLL_IDLE_MS = 250

/**
 * True once nothing on the page has scrolled for `delay` ms (any scroll container: the calendar, the
 * page on phones). False again on the next scroll. A mouse drag that pauses without letting go
 * (useDragToScroll marks it with data-dragging) still counts as moving. Starts false, so things shown
 * "when the student pauses" appear shortly after the page settles.
 */
export function useScrollIdle(delay = SCROLL_IDLE_MS) {
  const [isIdle, setIsIdle] = useState(false)

  useEffect(() => {
    let timer = null
    const settle = () => {
      if (document.querySelector('[data-dragging]')) {
        timer = setTimeout(settle, delay)
        return
      }
      setIsIdle(true)
    }
    const handleScroll = () => {
      setIsIdle(false)
      clearTimeout(timer)
      timer = setTimeout(settle, delay)
    }
    // Scroll events don't bubble; capturing on the document sees every scroll container.
    document.addEventListener('scroll', handleScroll, { capture: true, passive: true })
    timer = setTimeout(settle, delay)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('scroll', handleScroll, { capture: true })
    }
  }, [delay])

  return isIdle
}
