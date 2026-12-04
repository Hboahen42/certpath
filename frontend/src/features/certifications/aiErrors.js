/*
 * Friendly text for the backend's error kinds ({"detail": {"kind": ...}}, see services/apiClient.js).
 * The backend never forwards provider messages, so these are the only words students see.
 */
const MESSAGES = {
  invalid_key: "That key didn't work. Check it was copied in full, or create a new one.",
  billing: 'Your provider account needs billing or credit before this key can be used.',
  no_access: "This key can't use the AI model CertPath needs. Check your provider account's access.",
  rate_limited: 'Your provider is limiting requests right now. Try again in a minute.',
  too_many_requests: 'Too many tries in a short time. Wait a minute and try again.',
  unavailable: "The AI provider couldn't be reached. Try again in a moment.",
  network: "Can't reach CertPath's server. Check your connection, and that the backend is running.",
  storage_unavailable: "Your key couldn't be saved or loaded right now. Try again.",
  auth_unavailable: "Couldn't confirm your sign-in right now. Try again.",
  unauthorized: 'Your session ended. Sign in again to continue.',
  invalid_request: 'Something in the form was not accepted. Check it and try again.',
  refused: 'The AI declined to look this course up.',
  bad_output: "The AI's answer couldn't be read. Try again.",
  key_unreadable: 'Your saved key needs to be added again. Open AI settings and save it once more.',
  no_key: 'Add your Claude or ChatGPT key to get recommendations.',
}

const FALLBACK = 'Something went wrong. Please try again.'

/** Error kinds that mean the saved key itself needs attention (open AI settings). */
export const KEY_PROBLEM_KINDS = new Set(['invalid_key', 'billing', 'no_access', 'key_unreadable'])

/** Text for an error from the backend client ({ kind }), a bare kind string, or anything unknown. */
export function aiErrorMessage(error) {
  const kind = typeof error === 'string' ? error : error?.kind
  return MESSAGES[kind] ?? FALLBACK
}
