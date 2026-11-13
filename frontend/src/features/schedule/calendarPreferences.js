/*
 * Per-browser calendar preferences, kept in localStorage.
 *
 *   CONFLICT_HIGHLIGHTS_KEY  "off" when the student has hidden the red conflict styling (hatch, red bar,
 *                            warning icon) on overlapping classes. Anything else, or nothing, means shown.
 *
 * Storage can be missing or throw (private mode, blocked site data); reads then fall back to the default
 * and writes are skipped, so the toggle still works for the current visit.
 * The storage object is passed in so this module can be tested without a browser.
 */

export const CONFLICT_HIGHLIGHTS_KEY = 'certpath.calendar.conflictHighlights'

/** True unless the student turned conflict highlights off. */
export function readConflictHighlights(storage) {
  try {
    return storage?.getItem(CONFLICT_HIGHLIGHTS_KEY) !== 'off'
  } catch {
    return true
  }
}

export function writeConflictHighlights(storage, isShown) {
  try {
    if (isShown) storage?.removeItem(CONFLICT_HIGHLIGHTS_KEY)
    else storage?.setItem(CONFLICT_HIGHLIGHTS_KEY, 'off')
  } catch {
    // Not remembered across reloads; the current visit still uses the new value.
  }
}
