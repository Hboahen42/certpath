import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'

// babel-jest hoists these above the imports, so neither import.meta.env (Vite only) nor Supabase is loaded.
let mockSession = { data: { session: { access_token: 'student-token' } }, error: null }
jest.mock('../../src/lib/apiBaseUrl', () => ({ API_BASE_URL: 'http://api.test' }))
jest.mock('../../src/services/authService', () => ({ getSession: async () => mockSession }))

import { apiRequest, getMe } from '../../src/services/apiClient'

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
})

describe('apiClient', () => {
  let fetchMock

  beforeEach(() => {
    mockSession = { data: { session: { access_token: 'student-token' } }, error: null }
    fetchMock = jest.fn()
    globalThis.fetch = fetchMock
  })

  afterEach(() => {
    delete globalThis.fetch
  })

  it('calls the backend with the student token and returns the JSON body', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { userId: 'u1' }))
    await expect(getMe()).resolves.toEqual({ data: { userId: 'u1' }, error: null })
    expect(fetchMock).toHaveBeenCalledWith('http://api.test/api/me', {
      method: 'GET',
      headers: { Authorization: 'Bearer student-token' },
      body: undefined,
    })
  })

  it('sends JSON bodies and handles 204 No Content', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 204, json: async () => { throw new Error('no body') } })
    await expect(apiRequest('/api/thing', { method: 'DELETE', body: { a: 1 } }))
      .resolves.toEqual({ data: null, error: null })
    const [, options] = fetchMock.mock.calls[0]
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(options.body).toBe('{"a":1}')
  })

  it('edge case: uses the backend error kind, else one from the status', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(400, { detail: { kind: 'invalid_key' } }))
    await expect(getMe()).resolves.toEqual({ data: null, error: { kind: 'invalid_key', status: 400 } })
    fetchMock.mockResolvedValueOnce(jsonResponse(429, { detail: 'Too Many Requests' }))
    await expect(getMe()).resolves.toEqual({ data: null, error: { kind: 'too_many_requests', status: 429 } })
    fetchMock.mockResolvedValueOnce(jsonResponse(503, null))
    await expect(getMe()).resolves.toEqual({ data: null, error: { kind: 'unavailable', status: 503 } })
  })

  it('failure case: no session never calls the backend', async () => {
    mockSession = { data: { session: null }, error: null }
    await expect(getMe()).resolves.toEqual({ data: null, error: { kind: 'unauthorized', status: 401 } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('failure case: a network error resolves instead of throwing', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(getMe()).resolves.toEqual({ data: null, error: { kind: 'network', status: null } })
  })
})
