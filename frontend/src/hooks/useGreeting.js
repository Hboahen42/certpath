import { useEffect, useMemo, useState } from 'react'
import { detectContexts, fillTemplate, pickLiveGreeting } from '../features/greeting/pickGreeting'
import {
  clearPinnedGreeting,
  markFirstLogin,
  getBrowserStorage,
  rememberPinnedLine,
  resolvePinnedLine,
  seedFromId,
} from '../features/greeting/greetingSession'

/**
 * Forget this session's greeting so the next Schedule page visit picks a new one.
 * Called by the sign-in page, the OAuth/email callback page and AuthProvider (on SIGNED_OUT).
 */
export function resetGreeting() {
  clearPinnedGreeting(getBrowserStorage('sessionStorage'))
}

/** After onboarding: the next Schedule visit opens with the first-login line ("Welcome aboard, {name}"). */
export function startFirstLoginGreeting() {
  markFirstLogin({ session: getBrowserStorage('sessionStorage'), local: getBrowserStorage('localStorage') })
}

/**
 * The Schedule page greeting: { id, headline, subtitle }.
 *
 *   firstName  Student's first name, or null (nameless variants are used).
 *   courses    The selected semester's courses (meetings shape).
 *   now        Current Date from useNow().
 *   ignoreConflicts  True when the student hid conflict highlights: no conflict line, the session's
 *              normal greeting shows instead.
 *
 * The session's greeting is chosen once, when the hook mounts, from the situation at that moment
 * (time of day, weekday, empty semester, first visit). Mount it after courses have loaded, or the
 * pick will think the semester is empty. "Class starting soon" and "schedule conflict" are checked on
 * every render and temporarily replace the pinned greeting while they're true.
 */
export function useGreeting({ firstName = null, courses = [], now, ignoreConflicts = false }) {
  const [pinnedLine] = useState(() => resolvePinnedLine({
    courses,
    now,
    session: getBrowserStorage('sessionStorage'),
    local: getBrowserStorage('localStorage'),
  }))

  useEffect(() => {
    rememberPinnedLine(pinnedLine, {
      session: getBrowserStorage('sessionStorage'),
      local: getBrowserStorage('localStorage'),
    })
  }, [pinnedLine])

  const contexts = useMemo(() => detectContexts({ now, courses, ignoreConflicts }), [now, courses, ignoreConflicts])

  // Seeded from the pinned id so the same live line is shown for the whole session.
  const liveLine = useMemo(
    () => pickLiveGreeting({ contexts, random: () => seedFromId(pinnedLine.id) }),
    [contexts, pinnedLine]
  )

  const live = liveLine && fillTemplate(liveLine, {
    name: firstName,
    course: contexts.classSoon?.course.courseCode,
    minutes: contexts.classSoon?.minutes,
  })

  return live ?? fillTemplate(pinnedLine, { name: firstName })
}
