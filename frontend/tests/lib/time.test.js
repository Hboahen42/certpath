import { describe, expect, it } from '@jest/globals'
import {
  formatFullTimeRange12h,
  formatHours,
  formatMinutesUntil,
  formatTime12h,
  formatTimeRange12h,
  timeToMinutes,
} from '../../src/lib/time'

describe('formatMinutesUntil', () => {
  it('formats minutes and hours', () => {
    expect(formatMinutesUntil(20)).toBe('in 20 min')
    expect(formatMinutesUntil(60)).toBe('in 1 hr')
    expect(formatMinutesUntil(125)).toBe('in 2 hr 5 min')
  })

  it('says "now" at zero', () => {
    expect(formatMinutesUntil(0)).toBe('now')
  })

  it('returns an empty string for invalid input', () => {
    for (const value of [-1, 2.5, Number.NaN, null, '20']) expect(formatMinutesUntil(value)).toBe('')
  })
})

describe('formatHours', () => {
  it('rounds to one decimal and drops ".0"', () => {
    expect(formatHours(330)).toBe('5.5')
    expect(formatHours(180)).toBe('3')
    expect(formatHours(200)).toBe('3.3')
  })

  it('returns "0" for zero, negative or invalid input', () => {
    for (const value of [0, -30, Number.NaN, undefined]) expect(formatHours(value)).toBe('0')
  })
})

describe('timeToMinutes', () => {
  it('converts valid HH:MM strings', () => {
    expect(timeToMinutes('00:00')).toBe(0)
    expect(timeToMinutes('09:30')).toBe(570)
    expect(timeToMinutes('23:59')).toBe(1439)
  })

  it('returns null for invalid input', () => {
    for (const value of ['24:00', '9:00', '09:60', '', null, undefined, 930, '09:00 AM']) {
      expect(timeToMinutes(value)).toBeNull()
    }
  })
})

describe('formatTime12h', () => {
  it('formats morning and afternoon times', () => {
    expect(formatTime12h('09:00')).toBe('9 AM')
    expect(formatTime12h('10:30')).toBe('10:30 AM')
    expect(formatTime12h('13:05')).toBe('1:05 PM')
  })

  it('handles noon and midnight', () => {
    expect(formatTime12h('12:00')).toBe('12 PM')
    expect(formatTime12h('00:15')).toBe('12:15 AM')
    expect(formatTime12h('00:00')).toBe('12 AM')
  })

  it('returns an empty string for invalid times', () => {
    expect(formatTime12h('24:00')).toBe('')
    expect(formatTime12h('9:00')).toBe('')
    expect(formatTime12h('')).toBe('')
  })
})

describe('formatTimeRange12h', () => {
  it('shares the meridiem when both times are on the same side of noon', () => {
    expect(formatTimeRange12h('09:00', '10:00')).toBe('9–10 AM')
    expect(formatTimeRange12h('10:30', '11:45')).toBe('10:30–11:45 AM')
    expect(formatTimeRange12h('14:00', '15:15')).toBe('2–3:15 PM')
  })

  it('spells out both meridiems when the range crosses noon', () => {
    expect(formatTimeRange12h('11:30', '12:45')).toBe('11:30 AM – 12:45 PM')
  })

  it('returns an empty string if either time is invalid', () => {
    expect(formatTimeRange12h('09:00', 'later')).toBe('')
    expect(formatTimeRange12h(null, '10:00')).toBe('')
  })
})

describe('formatFullTimeRange12h', () => {
  it('keeps minutes and meridiem on both ends of a range', () => {
    expect(formatFullTimeRange12h('15:00', '16:15')).toBe('3:00pm - 4:15pm')
    expect(formatFullTimeRange12h('11:30', '12:45')).toBe('11:30am - 12:45pm')
  })

  it('returns an empty string if either time is invalid', () => {
    expect(formatFullTimeRange12h('15:00', 'later')).toBe('')
    expect(formatFullTimeRange12h(null, '16:15')).toBe('')
  })
})
