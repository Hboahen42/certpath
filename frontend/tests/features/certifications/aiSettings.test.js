import { describe, expect, it } from '@jest/globals'
import { KEY_PROBLEM_KINDS, aiErrorMessage } from '../../../src/features/certifications/aiErrors'
import {
  AI_PROVIDERS,
  DEFAULT_PROVIDER,
  aiProviderName,
  formatCheckedDate,
  getAiProvider,
} from '../../../src/features/certifications/aiProviders'

describe('aiErrorMessage', () => {
  it('explains each backend error kind in plain words', () => {
    expect(aiErrorMessage({ kind: 'invalid_key', status: 400 })).toMatch(/didn't work/)
    expect(aiErrorMessage({ kind: 'billing' })).toMatch(/billing or credit/)
    expect(aiErrorMessage({ kind: 'no_access' })).toMatch(/can't use the AI model/)
    expect(aiErrorMessage({ kind: 'network' })).toMatch(/We can't reach CertPath right now/)
    expect(aiErrorMessage({ kind: 'too_many_requests' })).toMatch(/Wait a minute/)
  })

  it('edge case: accepts a bare kind string', () => {
    expect(aiErrorMessage('unavailable')).toMatch(/couldn't be reached/)
  })

  it('failure case: unknown or missing kinds get a generic message, never raw text', () => {
    expect(aiErrorMessage({ kind: 'provider said: sk-ant-secret' })).toBe('Something went wrong. Please try again.')
    expect(aiErrorMessage(null)).toBe('Something went wrong. Please try again.')
    expect(aiErrorMessage(undefined)).toBe('Something went wrong. Please try again.')
  })

  it('marks the kinds that need the student to fix their key', () => {
    expect([...KEY_PROBLEM_KINDS].sort()).toEqual(['billing', 'invalid_key', 'key_unreadable', 'no_access'])
  })
})

describe('aiProviders', () => {
  it('lists Claude and ChatGPT with the backend ids, Claude first', () => {
    expect(AI_PROVIDERS.map(provider => provider.id)).toEqual(['anthropic', 'openai'])
    expect(DEFAULT_PROVIDER).toBe('anthropic')
    expect(aiProviderName('anthropic')).toBe('Claude')
    expect(aiProviderName('openai')).toBe('ChatGPT')
    expect(AI_PROVIDERS.every(provider => provider.keyHelpUrl.startsWith('https://'))).toBe(true)
  })

  it('failure case: unknown providers', () => {
    expect(getAiProvider('gemini')).toBeNull()
    expect(aiProviderName(null)).toBe('AI')
  })

  it('formats the key check date, and rejects bad input', () => {
    expect(formatCheckedDate('2026-12-02T15:30:00Z')).toMatch(/Dec \d, 2026/)
    expect(formatCheckedDate('not a date')).toBeNull()
    expect(formatCheckedDate(null)).toBeNull()
  })
})
