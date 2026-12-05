import { describe, expect, it } from '@jest/globals'
import { COURSE_COLORS, getCourseColor } from '../../../src/features/schedule/courseColors'

const courses = [{ courseCode: 'CS445' }, { courseCode: 'MA223' }, { courseCode: 'CS445' }, { courseCode: 'CS101' }]

describe('getCourseColor', () => {
  it('gives each distinct course the next colour, in order of first appearance', () => {
    expect(getCourseColor('CS445', courses)).toBe(COURSE_COLORS[0])
    expect(getCourseColor('MA223', courses)).toBe(COURSE_COLORS[1])
    expect(getCourseColor('CS101', courses)).toBe(COURSE_COLORS[2])
  })

  it('wraps around after the last colour', () => {
    const many = Array.from({ length: COURSE_COLORS.length + 1 }, (_, i) => ({ courseCode: `XX${100 + i}` }))
    expect(getCourseColor(`XX${100 + COURSE_COLORS.length}`, many)).toBe(COURSE_COLORS[0])
  })

  it('falls back to the first colour for unknown codes or bad input', () => {
    expect(getCourseColor('ZZ999', courses)).toBe(COURSE_COLORS[0])
    expect(getCourseColor('CS445', undefined)).toBe(COURSE_COLORS[0])
  })

  it('has a dark-mode variant of the same hue for every colour', () => {
    for (const entry of COURSE_COLORS) {
      const hue = entry.match(/bg-(\w+)-100/)[1]
      expect(entry).toContain(`dark:bg-${hue}-500/20`)
      expect(entry).toContain(`dark:text-${hue}-100`)
    }
  })

  it('never uses red/rose (reserved for conflicts)', () => {
    expect(COURSE_COLORS.join(' ')).not.toMatch(/\b(red|rose)-/)
  })
})
