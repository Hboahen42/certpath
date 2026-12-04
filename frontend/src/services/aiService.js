import { apiRequest } from './apiClient'

/*
 * The student's own AI key, through the CertPath backend (which tests, encrypts and stores it).
 * The key is sent once, on save; nothing here ever receives it back. Responses: { provider, keyHint, verifiedAt }.
 */

export function getKeyStatus() {
  return apiRequest('/api/ai/key')
}

export function saveKey(provider, apiKey) {
  return apiRequest('/api/ai/key', { method: 'POST', body: { provider, apiKey } })
}

export function removeKey() {
  return apiRequest('/api/ai/key', { method: 'DELETE' })
}

/*
 * Course research (with the student's own key): refresh queues the student's not-yet-researched courses (the backend
 * researches them in the background, at most 8 per call); list returns { rows: [{ courseCode, courseTitle, status:
 * 'pending' | 'done' | 'failed', errorKind, results, updatedAt }], pending }. Both fail with kind 'no_key' without a key.
 */
/*
 * refresh options: retryFailed also retries courses that failed; redoAll clears saved research and looks every course
 * up again; confirmed = the student OK'd a big batch; approvedCodes = courses OK'd earlier (don't ask again).
 * Resolves to { data: { queued, copied, needsConfirmation }, error }: more than 3 new courses come back in
 * needsConfirmation (nothing queued) until the student OKs them; copied ones came free from shared research.
 */
export function refreshRecommendations({ retryFailed = false, redoAll = false, confirmed = false, approvedCodes = [] } = {}) {
  return apiRequest('/api/recommendations/refresh', {
    method: 'POST',
    body: { retryFailed, redoAll, confirmed, approvedCodes },
  })
}

export function listRecommendations() {
  return apiRequest('/api/recommendations')
}

/*
 * Certification chat (PRP ai-certs-5): sends the conversation ([{ role, content }], see features/certifications/chat.js
 * toApiTurns) and optionally the certification being asked about. Resolves to { data: { reply, sources }, error }.
 * Nothing is saved: the conversation only lives in the page.
 */
export function sendChat(messages, focusSlug = null) {
  return apiRequest('/api/ai/chat', { method: 'POST', body: focusSlug ? { messages, focusSlug } : { messages } })
}
