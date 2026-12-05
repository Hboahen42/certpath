import { getBrowserStorage } from '../features/greeting/greetingSession'
import { readThemePreference, resolveTheme, writeThemePreference } from '../features/settings/preferences'

/*
 * Applies the appearance setting to the page: data-theme="light" | "dark" on <html> (index.css keys the dark tokens
 * and Tailwind's `dark:` variant off it) and the browser's theme-color. index.html does the same before first paint;
 * this keeps it right afterwards, including when the device switches light/dark while the choice is "System".
 */

const THEME_COLORS = { light: '#f3f3f5', dark: '#000000' }
const DARK_QUERY = '(prefers-color-scheme: dark)'

const deviceIsDark = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.(DARK_QUERY).matches)

export function applyTheme(preference) {
  if (typeof document === 'undefined') return
  const theme = resolveTheme(preference, deviceIsDark())
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
}

/** Saves and applies a new appearance choice ('system' | 'light' | 'dark'). */
export function setThemePreference(preference) {
  writeThemePreference(getBrowserStorage('localStorage'), preference)
  applyTheme(preference)
}

export function getThemePreference() {
  return readThemePreference(getBrowserStorage('localStorage'))
}

/** Applies the saved choice now and follows device changes while it is "System". Returns a cleanup function. */
export function startThemeSync() {
  applyTheme(getThemePreference())
  const query = typeof window !== 'undefined' ? window.matchMedia?.(DARK_QUERY) : null
  if (!query?.addEventListener) return () => {}
  const onChange = () => {
    if (getThemePreference() === 'system') applyTheme('system')
  }
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
