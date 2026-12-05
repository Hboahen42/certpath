/*
 * Rules for Settings > Account. Pure, so they can be tested without a browser.
 */

/** The word a student types to confirm deleting their account. */
export const DELETE_CONFIRM_WORD = 'DELETE'

/** True when the confirmation box holds the word (surrounding spaces and letter case don't matter). */
export function isDeleteConfirmed(text) {
  return typeof text === 'string' && text.trim().toUpperCase() === DELETE_CONFIRM_WORD
}

const DELETE_MESSAGES = {
  account_deletion_unavailable: "Account deletion isn't set up on this server yet, so nothing was deleted.",
  unauthorized: 'Your session ended. Sign in again, then try once more.',
  too_many_requests: 'Too many tries in a short time. Wait a minute and try again.',
  network: "Can't reach CertPath's server, so nothing was deleted. Check your connection and try again.",
}

/** Plain-language reason a deletion failed; nothing is deleted in any of these cases. */
export function deleteAccountErrorMessage(error) {
  const kind = typeof error === 'string' ? error : error?.kind
  return DELETE_MESSAGES[kind] ?? "Your account couldn't be deleted right now, so nothing was deleted. Try again."
}

const PROVIDER_LABELS = { email: 'Email and password', google: 'Google' }

/**
 * How the student signs in, from Supabase's user record: ['Email and password', 'Google'].
 * canChangePassword is true only for accounts with an email + password sign-in (Google accounts have no password here).
 */
export function signInMethods(user) {
  const appMetadata = user?.app_metadata ?? {}
  const providers = Array.isArray(appMetadata.providers)
    ? appMetadata.providers
    : appMetadata.provider ? [appMetadata.provider] : []
  const unique = [...new Set(providers.filter(provider => typeof provider === 'string'))]
  return {
    labels: unique.map(provider => PROVIDER_LABELS[provider] ?? provider[0].toUpperCase() + provider.slice(1)),
    canChangePassword: unique.includes('email'),
  }
}
