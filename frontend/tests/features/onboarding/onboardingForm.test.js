import { describe, expect, it } from '@jest/globals'
import {
  CAREER_GOALS,
  SEMO_NAME,
  createEmptyProfileForm,
  getCareerGoalLabel,
  profileFormToRow,
  profileFromRow,
  profileToForm,
  skipStep,
  validateProfileForm,
  validateStep,
} from '../../../src/features/onboarding/onboardingForm'

const filled = {
  firstName: '  Ada  ',
  schoolChoice: 'semo',
  schoolOther: '',
  major: ' Computer   Science ',
  careerGoal: 'cloud',
}

describe('validateStep', () => {
  it('accepts a complete form step by step', () => {
    for (const step of ['name', 'school', 'major', 'goal']) expect(validateStep(step, filled)).toEqual({})
  })

  it('requires a first name, nothing else', () => {
    const empty = createEmptyProfileForm()
    expect(validateStep('name', empty)).toEqual({ firstName: 'Enter your first name.' })
    expect(validateStep('school', empty)).toEqual({})
    expect(validateStep('major', empty)).toEqual({})
    expect(validateStep('goal', empty)).toEqual({})
  })

  it('edge cases: "Other" needs a name, and lengths match the database limits', () => {
    expect(validateStep('school', { ...filled, schoolChoice: 'other', schoolOther: '   ' }))
      .toEqual({ schoolOther: 'Type your school, or choose Skip for now.' })
    expect(validateStep('school', { ...filled, schoolChoice: 'other', schoolOther: 'x'.repeat(120) })).toEqual({})
    expect(validateStep('school', { ...filled, schoolChoice: 'other', schoolOther: 'x'.repeat(121) })).toHaveProperty('schoolOther')
    expect(validateStep('major', { ...filled, major: 'x'.repeat(81) })).toHaveProperty('major')
  })

  it('rejects values outside the lists and unknown steps', () => {
    expect(validateStep('goal', { ...filled, careerGoal: 'astronaut' })).toEqual({ careerGoal: 'Choose a goal.' })
    expect(validateStep('school', { ...filled, schoolChoice: 'harvard' })).toEqual({ schoolChoice: 'Choose a school.' })
    expect(() => validateStep('pets', filled)).toThrow(/Unknown onboarding step/)
  })

  it('validateProfileForm collects every step', () => {
    expect(validateProfileForm({ ...filled, firstName: '', careerGoal: 'nope' }))
      .toEqual({ firstName: 'Enter your first name.', careerGoal: 'Choose a goal.' })
  })
})

describe('skipStep', () => {
  it('clears only that step', () => {
    expect(skipStep('school', { ...filled, schoolChoice: 'other', schoolOther: 'X' })).toMatchObject({ schoolChoice: '', schoolOther: '', major: filled.major })
    expect(skipStep('goal', filled).careerGoal).toBe('')
    expect(skipStep('name', filled)).toBe(filled)
  })
})

describe('row mapping', () => {
  it('form -> row trims, collapses spaces and stores SEMO by name', () => {
    expect(profileFormToRow(filled)).toEqual({
      first_name: 'Ada', school: SEMO_NAME, major: 'Computer Science', career_goal: 'cloud',
    })
  })

  it('skipped answers become null', () => {
    expect(profileFormToRow(createEmptyProfileForm('Ada'))).toEqual({ first_name: 'Ada', school: null, major: null, career_goal: null })
    expect(profileFormToRow({ ...filled, schoolChoice: 'other', schoolOther: ' Rolla  Tech ' }).school).toBe('Rolla Tech')
  })

  it('row -> profile -> form round-trips, including "Other" schools', () => {
    const profile = profileFromRow({ first_name: 'Ada', school: 'Rolla Tech', major: null, career_goal: 'security', onboarded_at: '2026-11-12T10:00:00Z' })
    expect(profile).toEqual({ firstName: 'Ada', school: 'Rolla Tech', major: null, careerGoal: 'security', onboardedAt: '2026-11-12T10:00:00Z' })
    expect(profileToForm(profile)).toEqual({ firstName: 'Ada', schoolChoice: 'other', schoolOther: 'Rolla Tech', major: '', careerGoal: 'security' })
    expect(profileToForm(profileFromRow({ first_name: 'Ada', school: SEMO_NAME })).schoolChoice).toBe('semo')
  })

  it('bad rows: null, unknown goals and a missing profile', () => {
    expect(profileFromRow(null)).toBeNull()
    expect(profileFromRow({ first_name: 'A', career_goal: 'astronaut' }).careerGoal).toBeNull()
    expect(profileToForm(null)).toEqual(createEmptyProfileForm())
  })

  it('every goal has a label', () => {
    for (const goal of CAREER_GOALS) expect(getCareerGoalLabel(goal.id)).toBe(goal.label)
    expect(getCareerGoalLabel('nope')).toBeNull()
  })
})
