import { describe, expect, it } from '@jest/globals'
import {
  catalogMeetingLines,
  flattenSections,
  formatCatalogMeeting,
  formatCompactDays,
  formatCompactTime,
} from '../../../src/features/schedule/catalogDisplay'

const scheduled = (days, startTime, endTime) => ({ days, startTime, endTime, location: 'Dempster 105', startDate: null, endDate: null })
const online = { days: '', startTime: null, endTime: null, location: 'WEB', startDate: null, endDate: null }

describe('formatCompactDays', () => {
  it('abbreviates days Monday-first', () => {
    expect(formatCompactDays('135')).toBe('MWF')
    expect(formatCompactDays('24')).toBe('TuTh')
    expect(formatCompactDays('2')).toBe('Tu')
  })

  it('edge cases: weekend days go last, order and repeats in the input do not matter', () => {
    expect(formatCompactDays('061')).toBe('MSaSu')
    expect(formatCompactDays('3311')).toBe('MW')
  })

  it('failure cases: nothing valid gives an empty string', () => {
    expect(formatCompactDays('')).toBe('')
    expect(formatCompactDays('9x')).toBe('')
    expect(formatCompactDays(null)).toBe('')
  })
})

describe('formatCompactTime', () => {
  it('writes 12-hour times with am/pm and always the minutes', () => {
    expect(formatCompactTime('09:00')).toBe('9:00am')
    expect(formatCompactTime('13:05')).toBe('1:05pm')
  })

  it('edge cases: midnight and noon', () => {
    expect(formatCompactTime('00:30')).toBe('12:30am')
    expect(formatCompactTime('12:00')).toBe('12:00pm')
  })

  it('failure case: invalid times give an empty string', () => {
    expect(formatCompactTime('25:00')).toBe('')
    expect(formatCompactTime(null)).toBe('')
  })
})

describe('formatCatalogMeeting and catalogMeetingLines', () => {
  it('AC-5.4 reads like "MW, 12:30pm - 1:45pm"', () => {
    expect(formatCatalogMeeting(scheduled('13', '12:30', '13:45'))).toBe('MW, 12:30pm - 1:45pm')
  })

  it('gives one line per shown meeting, hiding the online part of a flex section and repeats', () => {
    const section = { meetings: [scheduled('2', '09:00', '09:50'), scheduled('4', '14:00', '15:50'), online] }
    expect(catalogMeetingLines(section)).toEqual(['Tu, 9:00am - 9:50am', 'Th, 2:00pm - 3:50pm'])
    expect(catalogMeetingLines({ meetings: [scheduled('1', '09:00', '09:50'), scheduled('1', '09:00', '09:50')] }))
      .toEqual(['M, 9:00am - 9:50am'])
  })

  it('edge/failure cases: online-only sections and sections without meetings read "TBA"', () => {
    expect(catalogMeetingLines({ meetings: [online] })).toEqual(['TBA'])
    expect(catalogMeetingLines({ meetings: [] })).toEqual(['TBA'])
    expect(formatCatalogMeeting(null)).toBe('TBA')
  })

  it('does not display partial day/time values as a scheduled meeting', () => {
    const partial = { days: '', startTime: '08:00', endTime: '15:00', location: null }
    expect(catalogMeetingLines({ meetings: [partial] })).toEqual(['TBA'])
    expect(catalogMeetingLines({ meetings: [scheduled('2', '09:00', '09:50'), partial] }))
      .toEqual(['Tu, 9:00am - 9:50am'])
  })
})

describe('flattenSections', () => {
  it('makes one entry per section, in course order', () => {
    const cs = { courseCode: 'CS155', sections: [{ sectionId: 1 }, { sectionId: 2 }] }
    const ma = { courseCode: 'MA223', sections: [{ sectionId: 3 }] }
    expect(flattenSections([cs, ma]).map(({ course, section }) => `${course.courseCode}-${section.sectionId}`))
      .toEqual(['CS155-1', 'CS155-2', 'MA223-3'])
  })

  it('edge/failure cases: courses without sections and bad input give nothing', () => {
    expect(flattenSections([{ courseCode: 'CS101' }, { courseCode: 'CS102', sections: [] }])).toEqual([])
    expect(flattenSections(null)).toEqual([])
  })
})
