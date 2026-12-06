/*
 * Turns Supabase Auth errors into short, friendly text. One place, so every screen says the same thing.
 * Security: sign-in failures never say whether the email exists ("Email or password is incorrect"),
 * and raw server messages are never shown (they can include internal details).
 */

export const GENERIC_ERROR = 'Something went wrong. Please try again.'
export const NETWORK_ERROR = "Can't reach CertPath right now. Check your connection and try again."

const MESSAGES = {
  invalid_credentials: 'Email or password is incorrect.',
  email_not_confirmed: 'Confirm your email first. Check your inbox for the link we sent.',
  weak_password: 'Choose a stronger password: at least 8 characters, with uppercase and lowercase letters, a number and a symbol.',
  same_password: 'Your new password must be different from the old one.',
  over_request_rate_limit: 'Too many attempts. Wait a minute and try again.',
  over_email_send_rate_limit: "We've sent a lot of emails to this address. Wait a few minutes and try again.",
  email_address_invalid: 'Enter a valid email address.',
  // Only reachable when email confirmation is off; with it on, Supabase hides existing accounts.
  user_already_exists: 'An account may already use this email. Try signing in or resetting your password.',
  email_exists: 'An account may already use this email. Try signing in or resetting your password.',
  signup_disabled: 'New sign-ups are turned off right now.',
  email_provider_disabled: 'Email sign-in is turned off right now.',
  provider_disabled: 'That sign-in option is turned off right now.',
  oauth_provider_not_supported: 'That sign-in option is turned off right now.',
  user_banned: 'This account has been suspended.',
  otp_expired: 'That link has expired. Request a new one.',
  flow_state_expired: 'That sign-in took too long. Please try again.',
  flow_state_not_found: 'That sign-in link was already used or has expired. Please try again.',
  bad_code_verifier: 'Open the link in the same browser you used to request it, or sign in again.',
  session_not_found: 'Your session ended. Please sign in again.',
  session_expired: 'Your session ended. Please sign in again.',
  request_timeout: NETWORK_ERROR,
}

const isNetworkError = (error) => (
  error?.name === 'AuthRetryableFetchError' ||
  error?.status === 0 ||
  (error instanceof TypeError && /fetch|network/i.test(error.message))
)

/** Friendly message for an error from supabase.auth.*, or null when there's no error. */
export function mapAuthError(error) {
  if (!error) return null
  if (isNetworkError(error)) return NETWORK_ERROR
  if (typeof error.code === 'string' && MESSAGES[error.code]) return MESSAGES[error.code]
  if (error.status === 429) return MESSAGES.over_request_rate_limit
  // Older servers send no code for bad credentials.
  if (error.status === 400 && /invalid login credentials/i.test(error.message ?? '')) return MESSAGES.invalid_credentials
  return GENERIC_ERROR
}

/**
 * Reads an error a provider or email link put in the callback URL (query or hash), e.g.
 * ?error=access_denied&error_code=...&error_description=...
 * Returns a friendly message, or null when the URL has no error.
 */
export function mapCallbackError(search = '', hash = '') {
  const params = new URLSearchParams(search)
  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash)
  const get = (name) => params.get(name) ?? hashParams.get(name)

  const error = get('error')
  const code = get('error_code')
  if (!error && !code && !get('error_description')) return null

  if (code && MESSAGES[code]) return MESSAGES[code]
  // The student pressed Cancel / declined consent at Google.
  if (error === 'access_denied') return 'Sign-in was cancelled.'
  if (code === 'provider_email_needs_verification') return 'Verify your email with the provider first, then try again.'
  return "We couldn't sign you in. Please try again."
}
