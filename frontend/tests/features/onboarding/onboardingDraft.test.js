import { describe, expect, it } from '@jest/globals'
import { DRAFT_KEY, DRAFT_MAX_AGE_MS, clearDraft, isDraftComplete, loadDraft, saveDraft } from '../../../src/features/onboarding/onboardingDraft'

const memoryStorage = () => {
  const data = new Map()
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
  }
}
const NOW = Date.UTC(2026, 10, 12, 12)
const form = { firstName: 'Ada', schoolChoice: 'semo', schoolOther: '', major: 'Computer Science', careerGoal: 'cloud' }

describe('onboarding draft', () => {
  it('round-trips the answers and the current step', () => {
    const storage = memoryStorage()
    saveDraft(storage, { form, step: 'goal' }, NOW)
    expect(loadDraft(storage, NOW + 1000)).toEqual({ form, step: 'goal' })
    clearDraft(storage)
    expect(loadDraft(storage, NOW)).toBeNull()
  })

  it('AC-1.6 edge cases: expired drafts, unknown fields and non-string values are dropped', () => {
    const storage = memoryStorage()
    saveDraft(storage, { form, step: 'name' }, NOW)
    expect(loadDraft(storage, NOW + DRAFT_MAX_AGE_MS + 1)).toBeNull()

    storage.setItem(DRAFT_KEY, JSON.stringify({ savedAt: NOW, form: { firstName: 'Ada', careerGoal: 42, isAdmin: 'yes' } }))
    expect(loadDraft(storage, NOW)).toEqual({
      form: { firstName: 'Ada', schoolChoice: '', schoolOther: '', major: '', careerGoal: '' },
      step: 'name',
    })
  })

  it('failure cases: corrupt JSON, missing timestamps and broken storage return null', () => {
    const storage = memoryStorage()
    storage.setItem(DRAFT_KEY, '{not json')
    expect(loadDraft(storage, NOW)).toBeNull()
    storage.setItem(DRAFT_KEY, JSON.stringify({ form }))
    expect(loadDraft(storage, NOW)).toBeNull()
    const broken = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') }, removeItem: () => { throw new Error('blocked') } }
    expect(loadDraft(broken)).toBeNull()
    expect(() => saveDraft(broken, { form, step: 'name' })).not.toThrow()
    expect(() => clearDraft(broken)).not.toThrow()
    expect(loadDraft(null)).toBeNull()
  })

  it('isDraftComplete needs a valid name and valid optional answers', () => {
    expect(isDraftComplete({ form })).toBe(true)
    expect(isDraftComplete({ form: { ...form, major: '', careerGoal: '' } })).toBe(true)
    expect(isDraftComplete({ form: { ...form, firstName: ' ' } })).toBe(false)
    expect(isDraftComplete({ form: { ...form, schoolChoice: 'other', schoolOther: '' } })).toBe(false)
    expect(isDraftComplete(null)).toBe(false)
  })
})
