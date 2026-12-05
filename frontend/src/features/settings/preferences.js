/*
 * Per-device preferences from Settings, kept in localStorage (each browser keeps its own choice).
 *
 *   THEME_KEY      'light' | 'dark'; nothing (or anything else) means 'system': follow the device.
 *                  index.html reads this key before first paint; keep the two in step.
 *   FULL_DAY_KEY   'on' when the calendar should show midnight to midnight instead of 6 AM–11 PM.
 *   Conflict highlights live in features/schedule/calendarPreferences.js (CONFLICT_HIGHLIGHTS_KEY).
 *
 * Storage can be missing or throw (private mode, blocked site data): reads fall back to the default and writes are
 * skipped, so a change still applies to the current visit. Storage is passed in so this can be tested without a browser.
 */

export const THEME_KEY = 'certpath.appearance.theme'
export const THEMES = ['system', 'light', 'dark']
export const FULL_DAY_KEY = 'certpath.calendar.fullDay'

function read(storage, key) {
  try {
    return storage?.getItem(key) ?? null
  } catch {
    return null
  }
}

function write(storage, key, value) {
  try {
    if (value === null) storage?.removeItem(key)
    else storage?.setItem(key, value)
  } catch {
    // Not remembered across reloads; the current visit still uses the new value.
  }
}

/** 'system' | 'light' | 'dark'. Anything unknown counts as 'system'. */
export function readThemePreference(storage) {
  const value = read(storage, THEME_KEY)
  return value === 'light' || value === 'dark' ? value : 'system'
}

/** Saves the choice; 'system' (or anything unknown) removes the key, so the device decides again. */
export function writeThemePreference(storage, preference) {
  write(storage, THEME_KEY, preference === 'light' || preference === 'dark' ? preference : null)
}

/** The theme to show: the student's choice, or the device's when it's 'system'. */
export function resolveTheme(preference, deviceIsDark) {
  if (preference === 'light' || preference === 'dark') return preference
  return deviceIsDark ? 'dark' : 'light'
}

/** True when the calendar should show the full day (midnight to midnight). Off by default. */
export function readFullDay(storage) {
  return read(storage, FULL_DAY_KEY) === 'on'
}

export function writeFullDay(storage, isOn) {
  write(storage, FULL_DAY_KEY, isOn ? 'on' : null)
}
