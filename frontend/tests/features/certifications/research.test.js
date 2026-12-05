import { describe, expect, it } from '@jest/globals'
import { aiErrorMessage } from '../../../src/features/certifications/aiErrors'
import { REQUESTS_PER_COURSE, confirmationText, summarizeResearch } from '../../../src/features/certifications/researchStatus'
import {
  normalizeCourseCode,
  takenCourseFromRow,
  takenCourseToRow,
} from '../../../src/features/certifications/takenCourses'

const row = (courseCode, status, extra = {}) => ({ courseCode, courseTitle: 'T', status, errorKind: null, results: [], ...extra })

describe('summarizeResearch', () => {
  it('groups rows by status and counts matches', () => {
    const summary = summarizeResearch([
      row('CS480', 'done', { results: [{ slug: 'a' }, { slug: 'b' }] }),
      row('CY201', 'pending'),
      row('MA223', 'failed', { errorKind: 'refused' }),
    ])
    expect(summary.pending.map(r => r.courseCode)).toEqual(['CY201'])
    expect(summary.failed.map(r => r.courseCode)).toEqual(['MA223'])
    expect(summary.matchCount).toBe(2)
    expect(summary.keyProblem).toBeNull()
  })

  it('edge case: a key failure is reported so the card can point to AI settings', () => {
    const summary = summarizeResearch([row('CS480', 'failed', { errorKind: 'unavailable' }), row('CY201', 'failed', { errorKind: 'billing' })])
    expect(summary.keyProblem).toBe('billing')
  })

  it('failure case: malformed input is ignored', () => {
    expect(summarizeResearch(null)).toEqual({ pending: [], failed: [], done: [], keyProblem: null, matchCount: 0 })
    expect(summarizeResearch([null, { status: 'done' }, row('CS480', 'done', { results: 'oops' })]).matchCount).toBe(0)
  })

  it('has messages for the research error kinds', () => {
    expect(aiErrorMessage('refused')).toMatch(/declined/)
    expect(aiErrorMessage('key_unreadable')).toMatch(/added again/)
  })
})

describe('taken courses', () => {
  it('normalizes course codes the way the database stores them', () => {
    expect(normalizeCourseCode('cy 410')).toBe('CY410')
    expect(normalizeCourseCode('CS-155')).toBe('CS155')
    expect(normalizeCourseCode('CYBR101')).toBe('CYBR101')
  })

  it('maps rows both ways and trims titles', () => {
    expect(takenCourseFromRow({ course_code: 'CY410', title: ' Web App Security ' })).toEqual({ courseCode: 'CY410', title: 'Web App Security' })
    expect(takenCourseToRow({ courseCode: 'CY 410', title: '  Web   App  ' })).toEqual({ course_code: 'CY410', title: 'Web App' })
    expect(takenCourseToRow({ courseCode: 'CY410', title: 'x'.repeat(200) }).title).toHaveLength(120)
  })

  it('failure case: invalid codes or titles are rejected', () => {
    expect(normalizeCourseCode('Senior seminar')).toBeNull()
    expect(normalizeCourseCode(undefined)).toBeNull()
    expect(takenCourseFromRow({ course_code: 'CY410', title: '' })).toBeNull()
    expect(takenCourseToRow({ courseCode: 'nope', title: 'X' })).toBeNull()
  })
})

describe('confirmationText', () => {
  it('states the courses, requests and key', () => {
    expect(confirmationText(9, 'Claude')).toMatch(/^Looking up 9 courses takes about 18 AI requests on your Claude key/)
    expect(REQUESTS_PER_COURSE).toBe(2)
  })

  it('mentions reused shared research only when sharing is on', () => {
    expect(confirmationText(4, 'Claude', true)).toMatch(/Recent shared research was reused/)
    expect(confirmationText(4, 'Claude', false)).toMatch(/Turn on shared course research in AI settings/)
    expect(confirmationText(4, 'Claude', null)).not.toMatch(/for free/)
  })

  it('uses the singular for one course (edge)', () => {
    expect(confirmationText(1, 'ChatGPT')).toMatch(/^Looking up 1 course takes about 2 AI requests on your ChatGPT key/)
  })

  it('never shows a negative or NaN count (failure)', () => {
    expect(confirmationText(undefined, 'Claude')).toMatch(/^Looking up 0 courses takes about 0 AI requests/)
    expect(confirmationText(-3, 'Claude')).toMatch(/^Looking up 0 courses/)
  })
})
