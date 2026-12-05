import { describe, expect, it } from '@jest/globals'
import { GENERIC_ERROR, NETWORK_ERROR, mapAuthError, mapCallbackError } from '../../../src/features/auth/authErrors'
import { parseEnabledProviders } from '../../../src/features/auth/authProviders'
import { RETURN_TO_KEY, consumeReturnTo, sanitizeReturnTo, saveReturnTo } from '../../../src/features/auth/returnTo'
import {
  firstErrorField,
  normalizeEmail,
  validateEmailOnly,
  validateNewPassword,
  validateSignIn,
  validateSignUp,
} from '../../../src/features/auth/authForms'
import { readSupabaseConfig } from '../../../src/lib/supabaseConfig'

const memoryStorage = () => {
  const data = new Map()
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
  }
}

describe('mapAuthError', () => {
  it('never reveals whether an email exists on bad credentials', () => {
    expect(mapAuthError({ code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' }))
      .toBe('Email or password is incorrect.')
    // Older servers: no code, only the message.
    expect(mapAuthError({ status: 400, message: 'Invalid login credentials' })).toBe('Email or password is incorrect.')
  })

  it('maps weak passwords, rate limits and network failures', () => {
    expect(mapAuthError({ code: 'weak_password' })).toMatch(/stronger password/)
    expect(mapAuthError({ code: 'over_email_send_rate_limit' })).toMatch(/Wait a few minutes/)
    expect(mapAuthError({ status: 429 })).toMatch(/Too many attempts/)
    expect(mapAuthError({ name: 'AuthRetryableFetchError', status: 0 })).toBe(NETWORK_ERROR)
    expect(mapAuthError(new TypeError('Failed to fetch'))).toBe(NETWORK_ERROR)
  })

  it('returns null for no error and a generic message for unknown ones (never the raw text)', () => {
    expect(mapAuthError(null)).toBeNull()
    expect(mapAuthError({ code: 'something_new', message: 'pq: relation internal_x' })).toBe(GENERIC_ERROR)
  })
})

describe('mapCallbackError', () => {
  it('reads a cancelled provider sign-in from the query string', () => {
    expect(mapCallbackError('?error=access_denied&error_description=User+cancelled')).toBe('Sign-in was cancelled.')
  })

  it('reads an expired email link from the hash', () => {
    expect(mapCallbackError('', '#error=access_denied&error_code=otp_expired')).toBe('That link has expired. Request a new one.')
  })

  it('returns null when there is no error and a generic message for unknown ones', () => {
    expect(mapCallbackError('?code=abc', '')).toBeNull()
    expect(mapCallbackError('?error=server_error')).toBe("We couldn't sign you in. Please try again.")
  })
})

describe('parseEnabledProviders', () => {
  it('enables Google', () => {
    expect(parseEnabledProviders('google').map(p => p.id)).toEqual(['google'])
  })

  it('ignores case, blanks and duplicates', () => {
    expect(parseEnabledProviders(' Google,,GOOGLE ').map(p => p.id)).toEqual(['google'])
  })

  it('returns nothing for empty, missing or unsupported values (Microsoft is off for now)', () => {
    expect(parseEnabledProviders('')).toEqual([])
    expect(parseEnabledProviders(undefined)).toEqual([])
    expect(parseEnabledProviders('azure,microsoft,apple')).toEqual([])
  })
})

describe('returnTo', () => {
  it('accepts in-app paths with a query', () => {
    expect(sanitizeReturnTo('/certifications?tab=planned')).toBe('/certifications?tab=planned')
  })

  it('rejects open redirects and auth pages', () => {
    for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', 'certifications', '/sign-in', '/auth/callback?code=1', '/x\n']) {
      expect(sanitizeReturnTo(bad)).toBeNull()
    }
    expect(sanitizeReturnTo(42)).toBeNull()
  })

  it('round-trips through storage once and survives blocked storage', () => {
    const storage = memoryStorage()
    saveReturnTo(storage, '/certifications')
    expect(storage.getItem(RETURN_TO_KEY)).toBe('/certifications')
    expect(consumeReturnTo(storage)).toBe('/certifications')
    expect(consumeReturnTo(storage)).toBeNull()

    saveReturnTo(storage, '//evil.example')
    expect(storage.getItem(RETURN_TO_KEY)).toBeNull()

    const blocked = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') }, removeItem: () => {} }
    expect(() => saveReturnTo(blocked, '/certifications')).not.toThrow()
    expect(consumeReturnTo(blocked)).toBeNull()
    expect(consumeReturnTo(null)).toBeNull()
  })
})

describe('auth form validation', () => {
  it('accepts a valid sign-up', () => {
    expect(validateSignUp({ firstName: ' Ada ', email: 'Ada@Example.edu ', password: 'correct horse' })).toEqual({})
    expect(normalizeEmail('  Ada@Example.EDU ')).toBe('ada@example.edu')
  })

  it('flags each sign-up field and finds the first one to focus', () => {
    const errors = validateSignUp({ firstName: '   ', email: 'ada@', password: 'short' })
    expect(errors).toEqual({
      firstName: 'Enter your first name.',
      email: 'Enter a valid email address.',
      password: 'Use at least 8 characters.',
    })
    expect(firstErrorField(errors, ['firstName', 'email', 'password'])).toBe('firstName')
    expect(firstErrorField({}, ['email'])).toBeNull()
  })

  it('AC-1.5 edge cases: 8 characters is enough, spaces-only and >72-byte passwords are not, 41-character names are too long', () => {
    expect(validateSignUp({ firstName: 'A', email: 'a@b.co', password: '12345678' })).toEqual({})
    expect(validateSignUp({ firstName: 'A', email: 'a@b.co', password: '         ' }).password).toMatch(/only spaces/)
    expect(validateSignUp({ firstName: 'A', email: 'a@b.co', password: 'é'.repeat(37) }).password).toMatch(/too long/)
    expect(validateSignUp({ firstName: 'A'.repeat(41), email: 'a@b.co', password: '12345678' }).firstName).toMatch(/under 41/)
  })

  it('sign-in only needs a valid email and any password', () => {
    expect(validateSignIn({ email: 'a@b.co', password: 'x' })).toEqual({})
    expect(validateSignIn({ email: '', password: '' })).toEqual({ email: 'Enter your email.', password: 'Enter your password.' })
  })

  it('new password must match its confirmation', () => {
    expect(validateNewPassword({ password: 'longenough', confirmPassword: 'longenough' })).toEqual({})
    expect(validateNewPassword({ password: 'longenough', confirmPassword: 'different1' })).toEqual({ confirmPassword: "Passwords don't match." })
    // Only report the mismatch once the password itself is valid.
    expect(validateNewPassword({ password: 'short', confirmPassword: '' })).toEqual({ password: 'Use at least 8 characters.' })
    expect(validateEmailOnly({ email: 'not-an-email' })).toEqual({ email: 'Enter a valid email address.' })
  })
})

describe('readSupabaseConfig', () => {
  it('returns trimmed settings', () => {
    expect(readSupabaseConfig({ VITE_SUPABASE_URL: ' http://localhost:54321 ', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' }))
      .toEqual({ url: 'http://localhost:54321', key: 'sb_publishable_x' })
  })

  it('names every missing variable', () => {
    expect(() => readSupabaseConfig({})).toThrow(/VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY/)
    expect(() => readSupabaseConfig({ VITE_SUPABASE_URL: 'http://x.co' })).toThrow(/setting: VITE_SUPABASE_PUBLISHABLE_KEY/)
  })

  it('rejects a malformed URL', () => {
    expect(() => readSupabaseConfig({ VITE_SUPABASE_URL: 'localhost', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' })).toThrow(/not a valid URL/)
  })
})
