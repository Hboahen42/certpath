import { useEffect, useState } from 'react'

const MINUTE = 60_000

/**
 * The current time, updated at the start of every minute and whenever the tab becomes visible again
 * (browsers throttle timers in background tabs, so the clock could otherwise be stale on return).
 * Use one instance per page and pass `now` down, so everything on screen agrees on the time.
 */
export function useNow() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    let intervalId
    const tick = () => setNow(new Date())
    const timeoutId = setTimeout(() => {
      tick()
      intervalId = setInterval(tick, MINUTE)
    }, MINUTE - (Date.now() % MINUTE))

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      clearTimeout(timeoutId)
      clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  return now
}
