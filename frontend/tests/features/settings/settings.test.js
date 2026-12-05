// F12 Settings: preferences and account rules. See docs/ACCEPTANCE.md.
import { describe, expect, it } from '@jest/globals'
import {
  FULL_DAY_KEY,
  THEME_KEY,
  readFullDay,
  readThemePreference,
  resolveTheme,
  writeFullDay,
  writeThemePreference,
} from '../../../src/features/settings/preferences'
import {
  deleteAccountErrorMessage,
  isDeleteConfirmed,
  signInMethods,
} from '../../../src/features/settings/account'
import { pickActiveSection } from '../../../src/features/settings/sectionSpy'

function memoryStorage(initial = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: key => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value) },
    removeItem: (key) => { delete data[key] },
  }
}
const brokenStorage = {
  getItem: () => { throw new Error('blocked') },
  setItem: () => { throw new Error('blocked') },
  removeItem: () => { throw new Error('blocked') },
}

describe('theme preference', () => {
  it('AC-12.5 a Light or Dark choice wins over the device; System follows it', () => {
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })

  it('saves Light/Dark and forgets System', () => {
    const storage = memoryStorage()
    writeThemePreference(storage, 'dark')
    expect(storage.data[THEME_KEY]).toBe('dark')
    expect(readThemePreference(storage)).toBe('dark')
    writeThemePreference(storage, 'system')
    expect(THEME_KEY in storage.data).toBe(false)
    expect(readThemePreference(storage)).toBe('system')
  })

  it('edge/failure cases: unknown values and broken storage mean System', () => {
    expect(readThemePreference(memoryStorage({ [THEME_KEY]: 'purple' }))).toBe('system')
    expect(readThemePreference(brokenStorage)).toBe('system')
    expect(readThemePreference(null)).toBe('system')
    expect(() => writeThemePreference(brokenStorage, 'dark')).not.toThrow()
    expect(resolveTheme('purple', true)).toBe('dark')
  })
})

describe('full-day calendar preference', () => {
  it('is off by default and remembered when turned on', () => {
    const storage = memoryStorage()
    expect(readFullDay(storage)).toBe(false)
    writeFullDay(storage, true)
    expect(storage.data[FULL_DAY_KEY]).toBe('on')
    expect(readFullDay(storage)).toBe(true)
    writeFullDay(storage, false)
    expect(readFullDay(storage)).toBe(false)
  })

  it('failure case: broken storage reads as off and writes do not throw', () => {
    expect(readFullDay(brokenStorage)).toBe(false)
    expect(() => writeFullDay(brokenStorage, true)).not.toThrow()
  })
})

describe('account rules', () => {
  it('AC-12.6 delete needs the word DELETE (case and surrounding spaces ignored)', () => {
    expect(isDeleteConfirmed('DELETE')).toBe(true)
    expect(isDeleteConfirmed('  delete ')).toBe(true)
    expect(isDeleteConfirmed('DELET')).toBe(false)
    expect(isDeleteConfirmed('delete my account')).toBe(false)
    expect(isDeleteConfirmed('')).toBe(false)
    expect(isDeleteConfirmed(undefined)).toBe(false)
  })

  it('explains each deletion failure and always says nothing was deleted', () => {
    expect(deleteAccountErrorMessage({ kind: 'account_deletion_unavailable' })).toMatch(/isn't set up on this server/)
    expect(deleteAccountErrorMessage('network')).toMatch(/Can't reach CertPath's server/)
    for (const kind of ['account_deletion_unavailable', 'unauthorized', 'too_many_requests', 'network', 'unavailable', undefined]) {
      expect(deleteAccountErrorMessage({ kind })).toMatch(/nothing was deleted|try once more|try again/i)
    }
  })

  it('AC-12.3 only email accounts can change a password here', () => {
    expect(signInMethods({ app_metadata: { providers: ['email'] } })).toEqual({ labels: ['Email and password'], canChangePassword: true })
    expect(signInMethods({ app_metadata: { providers: ['google'] } })).toEqual({ labels: ['Google'], canChangePassword: false })
    expect(signInMethods({ app_metadata: { providers: ['email', 'google', 'email'] } }).labels).toEqual(['Email and password', 'Google'])
  })

  it('edge/failure cases: a single provider field, or no user at all', () => {
    expect(signInMethods({ app_metadata: { provider: 'google' } }).labels).toEqual(['Google'])
    expect(signInMethods(null)).toEqual({ labels: [], canChangePassword: false })
  })
})

describe('section highlight while scrolling (pickActiveSection)', () => {
  const sections = tops => tops.map((top, i) => ({ id: ['profile', 'account', 'ai', 'about'][i], top }))
  const scroll = (scrollTop, scrollHeight = 2000, clientHeight = 600) => ({ scrollTop, clientHeight, scrollHeight })

  it('AC-12.12 the section whose top has reached the line is the current one', () => {
    expect(pickActiveSection(sections([0, 500, 1000, 1500]), scroll(0))).toBe('profile')
    expect(pickActiveSection(sections([-480, 20, 520, 1020]), scroll(480))).toBe('account')
    expect(pickActiveSection(sections([-980, -480, 96, 520]), scroll(980))).toBe('ai') // exactly at the 96px line
    expect(pickActiveSection(sections([-980, -480, 97, 520]), scroll(980))).toBe('account') // 1px below it
  })

  it('edge case: at the very bottom the last section counts, unless one was just picked from the list', () => {
    const bottom = sections([-1300, -800, -300, 200])
    expect(pickActiveSection(bottom, scroll(1400))).toBe('about')
    expect(pickActiveSection(bottom, scroll(1400), { picked: 'ai' })).toBe('ai')
    expect(pickActiveSection(sections([0, 500, 1000, 1500]), scroll(0, 600, 600))).toBe('profile') // nothing to scroll
  })

  it('failure case: no sections gives null', () => {
    expect(pickActiveSection([], scroll(0))).toBeNull()
    expect(pickActiveSection(null, scroll(0))).toBeNull()
  })
})
