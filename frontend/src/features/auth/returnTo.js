/*
 * Remembers where a signed-out student was heading, so they land there after signing in.
 * Email sign-in carries it in router state; OAuth leaves the site, so it's kept in sessionStorage
 * across the round trip. Only same-site paths are accepted (no open redirects).
 */
export const RETURN_TO_KEY = 'certpath.auth.returnTo'

// Paths that make no sense to return to after signing in.
const AUTH_PATHS = ['/welcome', '/get-started', '/sign-in', '/sign-up', '/forgot-password', '/update-password', '/auth/callback', '/onboarding']

/** A safe in-app path, or null. Rejects absolute URLs, protocol-relative "//host", backslashes and auth pages. */
export function sanitizeReturnTo(path) {
  if (typeof path !== 'string') return null
  // Control characters (tabs, newlines) are dropped by URL parsers and can hide a "//host"; reject them.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(path)) return null
  const value = path.trim()
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null
  const pathname = value.split(/[?#]/)[0]
  if (AUTH_PATHS.includes(pathname)) return null
  return value
}

export function saveReturnTo(storage, path) {
  const safe = sanitizeReturnTo(path)
  try {
    if (safe) storage?.setItem(RETURN_TO_KEY, safe)
    else storage?.removeItem(RETURN_TO_KEY)
  } catch {
    // Blocked storage: the student lands on the home page instead.
  }
}

/** Reads and clears the saved path. */
export function consumeReturnTo(storage) {
  try {
    const value = storage?.getItem(RETURN_TO_KEY) ?? null
    storage?.removeItem(RETURN_TO_KEY)
    return sanitizeReturnTo(value)
  } catch {
    return null
  }
}
