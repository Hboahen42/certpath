import { describe, expect, it } from '@jest/globals'
import { createEmptyMeeting, validateClassForm } from '../../../src/features/schedule/classForm'

// REQ-2: course codes must be two letters followed by three digits (e.g., CS445).
const FORMAT_ERROR = 'Course code must be in format AA999 (e.g., CS445)'

const meeting = { ...createEmptyMeeting(0), days: '135', startTime: '09:00', endTime: '10:00' }
const form = courseCode => ({ courseCode, title: 'Software Engineering', credits: '3', meetings: [meeting] })

describe('CourseValidator (REQ-2)', () => {
  it('AC-3.3 TC-02: accepts a valid course code (CS445)', () => {
    expect(validateClassForm(form('CS445')).courseCode).toBeUndefined()
  })

  it('AC-3.3 TC-03: rejects a course code that is too short (CS44)', () => {
    expect(validateClassForm(form('CS44')).courseCode).toBe(FORMAT_ERROR)
  })

  it('AC-3.3 TC-04: rejects a course code that is too long (CS4450)', () => {
    expect(validateClassForm(form('CS4450')).courseCode).toBe(FORMAT_ERROR)
  })

  it('AC-3.3 TC-05: rejects an incorrectly formatted course code (C3445)', () => {
    expect(validateClassForm(form('C3445')).courseCode).toBe(FORMAT_ERROR)
  })
})
