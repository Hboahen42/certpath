import { describe, expect, it } from '@jest/globals'
import { createEmptyMeeting, validateClassForm } from '../../../src/features/schedule/classForm'
import {
  CREDIT_LIMITS,
  advisorApprovalNote,
  creditLimitError,
  creditLimitReachedMessage,
  creditLimitsFor,
  creditLoad,
} from '../../../src/features/schedule/creditLoad'

const fall = { id: 'f', name: 'Fall 2026', season: 'Fall', year: 2026 }
const spring = { id: 's', name: 'Spring 2027', season: 'Spring', year: 2027 }
const summer = { id: 'u', name: 'Summer 2027', season: 'Summer', year: 2027 }
const custom = { id: 'c', name: 'My plan', season: null, year: null }

// Courses worth `credits` in total, 3 credits each plus a remainder course.
const coursesWorth = (credits) => {
  const courses = []
  let left = credits
  for (let i = 0; left > 0; i += 1) {
    courses.push({ courseCode: `CS${101 + i}`, credits: Math.min(3, left), meetings: [] })
    left -= 3
  }
  return courses
}

const meeting = { ...createEmptyMeeting(0), days: '135', startTime: '09:00', endTime: '10:00' }
const form = (credits, courseCode = 'CS445') => ({ courseCode, title: 'Software Engineering', credits, meetings: [meeting] })

describe('creditLimitsFor', () => {
  it('uses SEMO limits: 18 normal / 20 max in fall and spring, 9 / 13 in summer', () => {
    expect(creditLimitsFor(fall)).toEqual({ normal: 18, max: 20 })
    expect(creditLimitsFor(spring)).toEqual({ normal: 18, max: 20 })
    expect(creditLimitsFor(summer)).toEqual({ normal: 9, max: 13 })
    expect(CREDIT_LIMITS.Summer).toEqual({ normal: 9, max: 13 })
  })

  it('edge case: reads the season from the name of a legacy semester', () => {
    expect(creditLimitsFor({ name: 'summer 2027 (draft)' })).toEqual({ normal: 9, max: 13 })
  })

  it('failure case: no limits for a custom name or no semester', () => {
    expect(creditLimitsFor(custom)).toBeNull()
    expect(creditLimitsFor(null)).toBeNull()
  })
})

describe('creditLoad', () => {
  it('classifies fall/spring loads: up to 18 normal, 19-20 approval, above 20 over', () => {
    expect(creditLoad(fall, coursesWorth(15), 3)).toMatchObject({ total: 18, status: 'normal' })
    expect(creditLoad(fall, coursesWorth(18), 1)).toMatchObject({ total: 19, status: 'approval' })
    expect(creditLoad(spring, coursesWorth(18), 2)).toMatchObject({ total: 20, status: 'approval' })
    expect(creditLoad(spring, coursesWorth(18), 3)).toMatchObject({ total: 21, status: 'over' })
  })

  it('AC-8.3 classifies summer loads: up to 9 normal, 10-13 approval, above 13 over', () => {
    expect(creditLoad(summer, coursesWorth(6), 3).status).toBe('normal')
    expect(creditLoad(summer, coursesWorth(9), 1).status).toBe('approval')
    expect(creditLoad(summer, coursesWorth(12), 1).status).toBe('approval')
    expect(creditLoad(summer, coursesWorth(12), 2).status).toBe('over')
  })

  it('edge cases: missing or invalid credits count as 0 and float noise is rounded away', () => {
    const odd = [{ credits: null }, { credits: 'abc' }, { credits: -3 }, { credits: 6 }]
    expect(creditLoad(fall, odd, '').total).toBe(6)
    const tenths = Array.from({ length: 10 }, () => ({ credits: 1.8 })) // 1.8 x 10 = 18.000000000000004
    expect(creditLoad(fall, tenths)).toMatchObject({ total: 18, status: 'normal' })
  })

  it('AC-8.5 failure case: a semester without a season has no limit', () => {
    expect(creditLoad(custom, coursesWorth(30), 3)).toEqual({ total: 33, limits: null, status: 'none' })
  })
})

describe('creditLimitError', () => {
  it('refuses a class that takes fall above 20 credit hours', () => {
    expect(creditLimitError(fall, coursesWorth(18), 3))
      .toBe('This would bring Fall 2026 to 21 credit hours. SEMO allows at most 20 in a fall or spring semester')
  })

  it('refuses a class that takes summer above 13 credit hours', () => {
    expect(creditLimitError(summer, coursesWorth(12), 3))
      .toBe('This would bring Summer 2027 to 15 credit hours. SEMO allows at most 13 in a summer term')
  })

  it('AC-8.4 edge cases: allows exactly 20, and a class without credits even when already over', () => {
    expect(creditLimitError(fall, coursesWorth(18), 2)).toBeNull()
    expect(creditLimitError(fall, coursesWorth(22), '')).toBeNull()
    expect(creditLimitError(fall, coursesWorth(22), 0)).toBeNull()
  })

  it('failure case: never limits a custom semester', () => {
    expect(creditLimitError(custom, coursesWorth(30), 4)).toBeNull()
  })
})

describe('advisorApprovalNote and creditLimitReachedMessage', () => {
  it('names the normal maximum for the term', () => {
    expect(advisorApprovalNote(CREDIT_LIMITS.Fall)).toBe('More than 18 credit hours needs advisor approval at SEMO')
    expect(advisorApprovalNote(CREDIT_LIMITS.Summer)).toBe('More than 9 credit hours needs advisor approval at SEMO')
  })

  it('says when the maximum is reached, and nothing below it or without limits', () => {
    expect(creditLimitReachedMessage(fall, coursesWorth(20)))
      .toBe('Fall 2026 already has 20 credit hours, the most SEMO allows in a fall or spring semester')
    expect(creditLimitReachedMessage(fall, coursesWorth(19))).toBeNull()
    expect(creditLimitReachedMessage(custom, coursesWorth(40))).toBeNull()
  })
})

describe('TC-07 (REQ-4): validateClassForm enforces the credit-hour limit', () => {
  it('AC-8.1 TC-07: rejects a class that would put a fall semester above 20 credit hours', () => {
    expect(validateClassForm(form('3'), coursesWorth(18), fall).credits)
      .toBe('This would bring Fall 2026 to 21 credit hours. SEMO allows at most 20 in a fall or spring semester')
  })

  it('AC-8.2 edge case: accepts 19-20 credit hours (advisor approval is a note, not an error)', () => {
    expect(validateClassForm(form('2'), coursesWorth(18), fall)).toEqual({})
    expect(validateClassForm(form('4'), coursesWorth(9), summer)).toEqual({})
  })

  it('AC-8.8 edge case: an eighth course is fine now that the 7-course limit is gone', () => {
    const seven = Array.from({ length: 7 }, (_, i) => ({ courseCode: `CS${101 + i}`, credits: 2 }))
    expect(validateClassForm(form('3'), seven, fall)).toEqual({})
  })

  it('failure cases: an invalid credits value keeps its own message; no semester means no limit', () => {
    expect(validateClassForm(form('-1'), coursesWorth(20), fall).credits).toBe('Credits must be a positive number')
    expect(validateClassForm(form('3'), coursesWorth(20))).toEqual({})
  })
})
