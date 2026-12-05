import { describe, expect, it } from '@jest/globals'
import {
  PRESETS,
  WEEKDAYS,
  addMinutes,
  applyPreset,
  buildCourseFromForm,
  createEmptyForm,
  createEmptyMeeting,
  formFromCourse,
  getFirstErrorKey,
  toggleDay,
  validateClassForm,
} from '../../../src/features/schedule/classForm'

const meeting = (overrides = {}) => ({ ...createEmptyMeeting(0), days: '135', startTime: '09:00', endTime: '10:00', ...overrides })
const form = (overrides = {}) => ({ courseCode: 'CS445', title: 'Data Structures', credits: '3', meetings: [meeting()], ...overrides })

describe('WEEKDAYS', () => {
  it('runs Monday to Sunday with Sunday stored as 0', () => {
    expect(WEEKDAYS.map(w => w.day)).toEqual([1, 2, 3, 4, 5, 6, 0])
    expect(new Set(WEEKDAYS.map(w => w.name)).size).toBe(7)
  })
})

describe('toggleDay', () => {
  it('adds and removes days, keeping digits sorted', () => {
    expect(toggleDay('35', 1)).toBe('135')
    expect(toggleDay('135', 3)).toBe('15')
    expect(toggleDay('', 0)).toBe('0')
  })

  it('drops anything that is not a weekday digit', () => {
    expect(toggleDay('1x9', 2)).toBe('12')
  })
})

describe('addMinutes / applyPreset', () => {
  it('adds minutes to a time', () => {
    expect(addMinutes('09:00', 50)).toBe('09:50')
    expect(addMinutes('13:30', 75)).toBe('14:45')
  })

  it('returns "" for time before midnight', () => {
  const time = '00:10'
  const minutes = -20
  const result = addMinutes(time, minutes)
  expect(result).toBe('')
})

  it('returns "" for invalid input or past midnight', () => {
    expect(addMinutes('', 50)).toBe('')
    expect(addMinutes('23:30', 75)).toBe('')
    expect(addMinutes('09:00', 1.5)).toBe('')
  })

  it('fills days and end time, keeping an existing start time', () => {
    const mwf = PRESETS.find(p => p.id === 'mwf-50')
    expect(applyPreset(meeting({ startTime: '11:00', endTime: '' }), mwf)).toMatchObject({ days: '135', startTime: '11:00', endTime: '11:50' })
  })

  it('starts at 9:00 when there is no start time, and turns off "no set time"', () => {
    const tth = PRESETS.find(p => p.id === 'tth-75')
    expect(applyPreset({ ...createEmptyMeeting(0), noSetTime: true }, tth)).toMatchObject({ noSetTime: false, days: '24', startTime: '09:00', endTime: '10:15' })
  })
})

describe('validateClassForm', () => {
  it('accepts a complete form', () => {
    expect(validateClassForm(form())).toEqual({})
  })

  it('keeps the original messages for course fields', () => {
    expect(validateClassForm(form({ courseCode: ' ' })).courseCode).toBe('Course code is required')
    expect(validateClassForm(form({ title: '  ' })).title).toBe('Course title is required')
    expect(validateClassForm(form({ credits: '-1' })).credits).toBe('Credits must be a positive number')
    expect(validateClassForm(form({ credits: 'abc' })).credits).toBe('Credits must be a positive number')
  })

  it('validates each meeting on its own', () => {
    const errors = validateClassForm(form({
      meetings: [meeting(), meeting({ days: '' }), meeting({ startTime: '' }), meeting({ startTime: '11:00', endTime: '10:00' })],
    }))
    expect(errors).toEqual({
      'meetings.1.days': 'Select at least one meeting day',
      'meetings.2.time': 'Start and end times are required',
      'meetings.3.time': 'End time must be after start time',
    })
  })

  it('skips day/time checks for "no set time" meetings', () => {
    expect(validateClassForm(form({ meetings: [meeting({ noSetTime: true, days: '', startTime: '', endTime: '' })] }))).toEqual({})
  })

  it('treats empty credits as fine (optional)', () => {
    expect(validateClassForm(form({ credits: '' }))).toEqual({})
  })

  it('accepts no dates, one date, or an ordered pair (including a single day)', () => {
    for (const dates of [{}, { startDate: '2027-01-19' }, { endDate: '2027-05-14' },
      { startDate: '2027-01-19', endDate: '2027-05-14' }, { startDate: '2027-01-19', endDate: '2027-01-19' }]) {
      expect(validateClassForm(form(dates))).toEqual({})
    }
  })

  it('rejects an end date before the start date', () => {
    expect(validateClassForm(form({ startDate: '2027-05-14', endDate: '2027-01-19' })).dates)
      .toBe('End date must be on or after the start date')
  })

  it('rejects malformed dates', () => {
    expect(validateClassForm(form({ startDate: '01/19/2027' })).dates).toBe('Enter a valid date')
  })
})

describe('getFirstErrorKey', () => {
  it('follows on-screen order', () => {
    expect(getFirstErrorKey({ 'meetings.0.time': 'x', title: 'y' }, 1)).toBe('title')
    expect(getFirstErrorKey({ 'meetings.0.days': 'x', dates: 'y' }, 1)).toBe('dates')
    expect(getFirstErrorKey({ 'meetings.1.days': 'x', 'meetings.0.time': 'y' }, 2)).toBe('meetings.0.time')
  })

  it('returns null without errors', () => {
    expect(getFirstErrorKey({}, 3)).toBeNull()
  })
})

describe('buildCourseFromForm', () => {
  it('normalises the code, title, credits and meetings', () => {
    const built = buildCourseFromForm(form({
      courseCode: ' cs445 ',
      title: '  Data Structures ',
      credits: '3.5',
      meetings: [meeting({ location: '  Dunn 101 ' }), meeting({ noSetTime: true, location: 'WEB' })],
    }))
    expect(built).toEqual({
      courseCode: 'CS445',
      title: 'Data Structures',
      credits: 3.5,
      meetings: [
        { days: '135', startTime: '09:00', endTime: '10:00', location: 'Dunn 101', startDate: null, endDate: null },
        { days: '', startTime: null, endTime: null, location: 'WEB', startDate: null, endDate: null },
      ],
    })
  })

  it('applies the class dates to every meeting', () => {
    const built = buildCourseFromForm(form({
      startDate: '2027-01-19',
      endDate: '2027-05-14',
      meetings: [meeting(), meeting({ noSetTime: true })],
    }))
    expect(built.meetings.map(m => [m.startDate, m.endDate])).toEqual([
      ['2027-01-19', '2027-05-14'],
      ['2027-01-19', '2027-05-14'],
    ])
  })

  it('keeps one-sided dates open-ended', () => {
    expect(buildCourseFromForm(form({ startDate: '2027-01-19', endDate: '' })).meetings[0])
      .toMatchObject({ startDate: '2027-01-19', endDate: null })
  })

  it('uses null for empty credits and locations', () => {
    expect(buildCourseFromForm(form({ credits: '' })).credits).toBeNull()
    expect(buildCourseFromForm(createEmptyForm()).meetings[0].location).toBeNull()
  })
})

describe('formFromCourse (editing a saved manual class)', () => {
  const saved = {
    id: 12, courseCode: 'CS445', title: 'Data Structures', credits: 3, semester: 1, sectionId: null,
    meetings: [
      { id: 'm1', days: '135', startTime: '09:00', endTime: '09:50', location: 'Dempster 101', startDate: '2027-01-19', endDate: '2027-05-14', type: null },
      { id: 'm2', days: '', startTime: null, endTime: null, location: 'WEB', startDate: '2027-01-19', endDate: '2027-05-14', type: null },
    ],
  }

  it('fills the form from the saved class, and saving it unchanged gives the same class back', () => {
    const filled = formFromCourse(saved)
    expect(filled).toMatchObject({ courseCode: 'CS445', title: 'Data Structures', credits: '3', startDate: '2027-01-19', endDate: '2027-05-14' })
    expect(filled.meetings).toEqual([
      { key: 0, noSetTime: false, days: '135', startTime: '09:00', endTime: '09:50', location: 'Dempster 101' },
      { key: 1, noSetTime: true, days: '', startTime: '', endTime: '', location: 'WEB' },
    ])
    expect(validateClassForm(filled, [])).toEqual({})
    expect(buildCourseFromForm(filled)).toEqual({
      courseCode: 'CS445',
      title: 'Data Structures',
      credits: 3,
      meetings: [
        { days: '135', startTime: '09:00', endTime: '09:50', location: 'Dempster 101', startDate: '2027-01-19', endDate: '2027-05-14' },
        { days: '', startTime: null, endTime: null, location: 'WEB', startDate: '2027-01-19', endDate: '2027-05-14' },
      ],
    })
  })

  it('edge case: no credits, no dates or no meetings give empty fields and one blank meeting', () => {
    const filled = formFromCourse({ courseCode: 'MA223', title: 'Calculus', credits: null, meetings: [] })
    expect(filled).toMatchObject({ credits: '', startDate: '', endDate: '' })
    expect(filled.meetings).toEqual([createEmptyMeeting(0)])
  })

  it('edge case: keeping its own code is not a duplicate once the class is left out of the check', () => {
    const others = [{ id: 13, courseCode: 'MA223' }]
    expect(validateClassForm(formFromCourse(saved), others)).toEqual({})
    // Renaming it to another class already in the semester is still caught.
    expect(validateClassForm({ ...formFromCourse(saved), courseCode: 'MA223' }, others).courseCode)
      .toBe('This course already exists in this semester')
  })

  it('failure case: missing input gives an empty form', () => {
    expect(formFromCourse(undefined)).toEqual(createEmptyForm())
  })
})
