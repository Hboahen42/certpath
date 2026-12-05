import { describe, expect, it } from '@jest/globals'
import { DEFAULT_API_URL, readApiBaseUrl } from '../../src/lib/apiConfig'

describe('readApiBaseUrl', () => {
  it('reads VITE_API_URL and drops trailing slashes', () => {
    expect(readApiBaseUrl({ VITE_API_URL: 'https://api.certpath.example/' })).toBe('https://api.certpath.example')
    expect(readApiBaseUrl({ VITE_API_URL: ' http://localhost:9000 ' })).toBe('http://localhost:9000')
  })

  it('edge case: defaults to the local backend when unset or blank', () => {
    expect(readApiBaseUrl({})).toBe(DEFAULT_API_URL)
    expect(readApiBaseUrl({ VITE_API_URL: '   ' })).toBe(DEFAULT_API_URL)
    expect(readApiBaseUrl(undefined)).toBe(DEFAULT_API_URL)
  })

  it('failure case: rejects malformed or non-http URLs', () => {
    expect(() => readApiBaseUrl({ VITE_API_URL: 'not a url' })).toThrow('VITE_API_URL')
    expect(() => readApiBaseUrl({ VITE_API_URL: 'ftp://files.example' })).toThrow('http')
  })
})
