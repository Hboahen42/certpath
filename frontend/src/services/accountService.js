import { apiRequest } from './apiClient'

/*
 * The student's account, through the CertPath backend. deleteAccount permanently deletes the signed-in student's
 * account and all their data (DELETE /api/me). Resolves to { data, error }; error.kind is
 * 'account_deletion_unavailable' when the server isn't set up for it, or one of apiClient's kinds.
 */
export function deleteAccount() {
  return apiRequest('/api/me', { method: 'DELETE' })
}
