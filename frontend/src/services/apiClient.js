import { API_BASE_URL } from '../lib/apiBaseUrl'
import { getSession } from './authService'

/*
 * Calls the CertPath backend as the signed-in student: the Supabase access token goes in the Authorization header
 * (fetched fresh each time, since Supabase refreshes it). Every call resolves to { data, error } and never throws.
 * `error` is { kind, status }: `kind` is the backend's machine-readable reason ({"detail": {"kind": ...}}) or one of
 * 'unauthorized' | 'too_many_requests' | 'unavailable' | 'network' | 'http_error'. Never log request bodies: later
 * calls carry API keys.
 */

const fail = error => ({ data: null, error })

function kindFor(payload, status) {
  const kind = payload?.detail?.kind
  if (typeof kind === 'string' && kind) return kind
  if (status === 401) return 'unauthorized'
  if (status === 429) return 'too_many_requests'
  if (status >= 500) return 'unavailable'
  return 'http_error'
}

async function readJson(response) {
  if (response.status === 204) return null
  try {
    return await response.json()
  } catch {
    return null
  }
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const { data: sessionData, error: sessionError } = await getSession()
  const token = sessionData?.session?.access_token
  if (sessionError || !token) return fail({ kind: 'unauthorized', status: 401 })

  const headers = { Authorization: `Bearer ${token}` }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    return fail({ kind: 'network', status: null })
  }

  const payload = await readJson(response)
  if (!response.ok) return fail({ kind: kindFor(payload, response.status), status: response.status })
  return { data: payload, error: null }
}

/** { userId } for the signed-in student: checks the frontend can reach the backend as them. */
export function getMe() {
  return apiRequest('/api/me')
}
