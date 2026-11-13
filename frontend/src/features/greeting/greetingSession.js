import { detectContexts, findGreetingLine, pickGreeting } from './pickGreeting'

/*
 * Keeps one greeting per browser session and avoids repeating the previous one.
 *
 *   sessionStorage  PINNED_KEY   id of this session's greeting. Survives reloads, gone when the tab/browser
 *                                session ends or resetGreeting() runs (the login flow calls it after sign-in).
 *   localStorage    LAST_ID_KEY  id of the greeting shown last, so the next pick can skip it.
 *   localStorage    SEEN_KEY     set once any greeting has been shown; its absence means first visit.
 *
 * Storage can be missing or throw (private mode, blocked site data). Every access is guarded, and the
 * greeting still works in memory; it just can't be remembered across reloads.
 * Storage objects are passed in so this module can be tested without a browser.
 */

export const PINNED_KEY = 'certpath.greeting.pinned'
export const LAST_ID_KEY = 'certpath.greeting.lastId'
export const SEEN_KEY = 'certpath.greeting.seen'

/** window.sessionStorage / window.localStorage, or null when unavailable (accessing them can throw). */
export function getBrowserStorage(name) {
  try {
    return typeof window === 'undefined' ? null : window[name] ?? null
  } catch {
    return null
  }
}

// undefined = storage unusable; null = storage works but the key is missing.
function readItem(storage, key) {
  if (!storage) return undefined
  try {
    return storage.getItem(key)
  } catch {
    return undefined
  }
}

function writeItem(storage, key, value) {
  if (!storage) return
  try {
    storage.setItem(key, value)
  } catch {
    // Quota or blocked storage: the greeting stays in memory for this page view.
  }
}

/**
 * The greeting line for this session: the pinned one if it's still valid, otherwise a fresh pick
 * based on the current situation that skips the last greeting shown.
 */
export function resolvePinnedLine({ courses, now, session, local, random = Math.random }) {
  const pinned = findGreetingLine(readItem(session, PINNED_KEY))
  if (pinned) return pinned

  const lastId = readItem(local, LAST_ID_KEY) ?? null
  // Only call it a first visit when storage works and has never recorded a greeting.
  const isFirstLogin = readItem(local, SEEN_KEY) === null
  const contexts = detectContexts({ now, courses, isFirstLogin })
  return pickGreeting({ contexts, lastId, random })
}

/** Records the shown line so reloads keep it and the next session avoids it. */
export function rememberPinnedLine(line, { session, local }) {
  if (!line) return
  writeItem(session, PINNED_KEY, line.id)
  writeItem(local, LAST_ID_KEY, line.id)
  writeItem(local, SEEN_KEY, '1')
}

/** Forgets this session's greeting so the next Schedule page mount picks a new one. */
export function clearPinnedGreeting(session) {
  if (!session) return
  try {
    session.removeItem(PINNED_KEY)
  } catch {
    // Nothing to clear if storage is blocked.
  }
}

/**
 * Makes the next pick treat this as a first visit ("Welcome aboard"), e.g. right after onboarding,
 * even if this browser has shown greetings before (another account, or before signing up).
 */
export function markFirstLogin({ session, local }) {
  clearPinnedGreeting(session)
  if (!local) return
  try {
    local.removeItem(SEEN_KEY)
  } catch {
    // Blocked storage: the student gets a regular greeting instead.
  }
}

/**
 * Stable number in [0, 1) from a string. Used to choose between live-context lines without
 * re-rolling on every render (the same session always gets the same "class soon" line).
 */
export function seedFromId(id) {
  let hash = 0
  for (const char of String(id)) hash = (hash * 31 + char.codePointAt(0)) % 1000003
  return hash / 1000003
}
