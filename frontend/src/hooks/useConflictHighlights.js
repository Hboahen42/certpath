import { useCallback, useState } from 'react'
import { readConflictHighlights, writeConflictHighlights } from '../features/schedule/calendarPreferences'
import { getBrowserStorage } from '../features/greeting/greetingSession'

/**
 * Whether the red conflict styling is shown on the calendar, remembered per browser. Owned by the Schedule
 * page because two places use it: the calendar's toggle chip and the greeting (no "Uh oh" line about a
 * conflict the student chose to hide). Returns [isShown, toggle].
 */
export function useConflictHighlights() {
  const [isShown, setIsShown] = useState(() => readConflictHighlights(getBrowserStorage('localStorage')))
  const toggle = useCallback(() => {
    setIsShown((previous) => {
      writeConflictHighlights(getBrowserStorage('localStorage'), !previous)
      return !previous
    })
  }, [])
  return [isShown, toggle]
}
