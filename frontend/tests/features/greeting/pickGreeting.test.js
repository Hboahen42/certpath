import { describe, expect, it } from '@jest/globals'
import { CONTEXT_LINES, POOL_LINES } from '../../../src/features/greeting/greetingLines'
import {
  MAX_NAME_LENGTH,
  PINNED_CONTEXT_PRIORITY,
  detectContexts,
  fillTemplate,
  getFirstName,
  pickGreeting,
  pickLiveGreeting,
} from '../../../src/features/greeting/pickGreeting'

const withMeeting = (id, courseCode, days, startTime, endTime, dates = {}) => ({
  id,
  courseCode,
  meetings: [{
    id: `${id}-m1`, days, startTime, endTime, location: null,
    startDate: dates.startDate ?? null, endDate: dates.endDate ?? null, type: null,
  }],
})

const CS445 = withMeeting(1, 'CS445', '135', '09:00', '10:00')
const MA223 = withMeeting(2, 'MA223', '24', '10:30', '11:45')

// November 2026: the 16th is a Monday, the 18th a Wednesday, the 20th a Friday, the 21st a Saturday.
const at = (day, hours, minutes = 0) => new Date(2026, 10, day, hours, minutes)

const ALL_LINES = [...Object.values(CONTEXT_LINES).flat(), ...POOL_LINES]
const noContexts = Object.fromEntries(PINNED_CONTEXT_PRIORITY.map(key => [key, false]))

describe('greeting lines', () => {
  it('have unique ids', () => {
    const ids = ALL_LINES.map(line => line.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('follow the template rules', () => {
    for (const line of ALL_LINES) {
      expect(line.greeting).toContain('{name}')
      expect(line.greetingAnon).not.toMatch(/[{}]/)
      expect(line.greeting.replace('{name}', '').length).toBeLessThanOrEqual(30)
      expect(line.greetingAnon.length).toBeLessThanOrEqual(30)
      expect(line.greeting + line.greetingAnon + line.subtitle).not.toMatch(/\p{Extended_Pictographic}/u)
    }
  })

  it('only use {course}/{minutes} in the class-soon lines', () => {
    const others = ALL_LINES.filter(line => !CONTEXT_LINES.classSoon.includes(line))
    for (const line of others) expect(line.subtitle).not.toMatch(/[{}]/)
  })
})

describe('detectContexts', () => {
  it('AC-11.3 flags a class starting within 30 minutes', () => {
    const contexts = detectContexts({ now: at(16, 8, 40), courses: [CS445, MA223] })
    expect(contexts.classSoon).toEqual({ course: CS445, minutes: 20 })
    expect(contexts.monday).toBe(true)
    expect(contexts.earlyMorning).toBe(false) // 8:40 is after the early window
  })

  it('ignores classes 31+ minutes away or already started', () => {
    expect(detectContexts({ now: at(16, 8, 29), courses: [CS445] }).classSoon).toBeNull()
    expect(detectContexts({ now: at(16, 9, 5), courses: [CS445] }).classSoon).toBeNull()
  })

  it('detects time of day, weekday and schedule state', () => {
    expect(detectContexts({ now: at(18, 23, 30), courses: [CS445] }).lateNight).toBe(true)
    expect(detectContexts({ now: at(18, 3, 59), courses: [CS445] }).lateNight).toBe(true)
    expect(detectContexts({ now: at(18, 6, 0), courses: [CS445] }).earlyMorning).toBe(true)
    expect(detectContexts({ now: at(20, 12, 0), courses: [CS445] }).friday).toBe(true)
    expect(detectContexts({ now: at(21, 12, 0), courses: [CS445] }).noClassesToday).toBe(true)
    expect(detectContexts({ now: at(21, 12, 0), courses: [] })).toMatchObject({ emptySemester: true, noClassesToday: false })
    expect(detectContexts({ now: at(18, 12, 0), courses: [CS445], isFirstLogin: true }).firstLogin).toBe(true)
  })

  it('treats online-only courses and ended courses as nothing on the calendar today', () => {
    const onlineOnly = { id: 5, courseCode: 'CS101', meetings: [{ id: '5-m1', days: '', startTime: null, endTime: null }] }
    const ended = withMeeting(6, 'CS155', '3', '09:00', '10:00', { endDate: '2026-11-01' })
    expect(detectContexts({ now: at(18, 12, 0), courses: [onlineOnly, ended] }).noClassesToday).toBe(true)
    expect(detectContexts({ now: at(18, 12, 0), courses: [onlineOnly, CS445] }).noClassesToday).toBe(false)
  })

  it('detects overlapping classes', () => {
    const clash = withMeeting(3, 'MA224', '1', '09:30', '10:30')
    expect(detectContexts({ now: at(18, 12, 0), courses: [CS445, clash] }).conflict).toBe(true)
    expect(detectContexts({ now: at(18, 12, 0), courses: [CS445, MA223] }).conflict).toBe(false)
    // The student hid conflict highlights: no conflict greeting.
    expect(detectContexts({ now: at(18, 12, 0), courses: [CS445, clash], ignoreConflicts: true }).conflict).toBe(false)
  })

  it('throws on a missing or invalid date', () => {
    expect(() => detectContexts({ courses: [] })).toThrow(TypeError)
    expect(() => detectContexts({ now: new Date('nope'), courses: [] })).toThrow(TypeError)
  })
})

describe('pickGreeting', () => {
  it('picks from the general pool when no context applies', () => {
    expect(pickGreeting({ contexts: noContexts, random: () => 0 })).toBe(POOL_LINES[0])
  })

  it('respects context priority', () => {
    const firstAndNight = { ...noContexts, firstLogin: true, lateNight: true }
    expect(pickGreeting({ contexts: firstAndNight, random: () => 0 }).id).toBe('first-1')

    const nightAndMonday = { ...noContexts, lateNight: true, monday: true }
    expect(CONTEXT_LINES.lateNight).toContain(pickGreeting({ contexts: nightAndMonday, random: () => 0 }))
  })

  it('AC-11.5 never repeats the last greeting', () => {
    const lastId = POOL_LINES[0].id
    for (let roll = 0; roll < 1; roll += 0.05) {
      expect(pickGreeting({ contexts: noContexts, lastId, random: () => roll }).id).not.toBe(lastId)
    }
  })

  it("falls through to the next source when a context's only line was shown last", () => {
    const contexts = { ...noContexts, monday: true, friday: true }
    expect(pickGreeting({ contexts, lastId: 'monday-1', random: () => 0 }).id).toBe('friday-1')

    const mondayOnly = { ...noContexts, monday: true }
    expect(POOL_LINES).toContain(pickGreeting({ contexts: mondayOnly, lastId: 'monday-1', random: () => 0 }))
  })

  it('stays in bounds for edge-case random values', () => {
    for (const roll of [0.9999, 1, -1, Number.NaN]) {
      expect(POOL_LINES).toContain(pickGreeting({ contexts: noContexts, random: () => roll }))
    }
  })

  it('falls back to the pool when called with no contexts', () => {
    expect(POOL_LINES).toContain(pickGreeting({}))
  })
})

describe('pickLiveGreeting', () => {
  it('AC-11.4 prefers a class starting soon over a conflict', () => {
    const line = pickLiveGreeting({ contexts: { classSoon: { minutes: 5 }, conflict: true }, random: () => 0 })
    expect(CONTEXT_LINES.classSoon).toContain(line)
  })

  it('returns a conflict line when only a conflict is active', () => {
    expect(CONTEXT_LINES.conflict).toContain(pickLiveGreeting({ contexts: { classSoon: null, conflict: true } }))
  })

  it('returns null when no live context is active', () => {
    expect(pickLiveGreeting({ contexts: { classSoon: null, conflict: false } })).toBeNull()
    expect(pickLiveGreeting({})).toBeNull()
  })
})

describe('fillTemplate', () => {
  const lookWhosBack = POOL_LINES.find(line => line.id === 'pool-back')
  const headsUp = CONTEXT_LINES.classSoon[0]

  it('fills in the first name', () => {
    expect(fillTemplate(lookWhosBack, { name: 'Humphrey' })).toEqual({
      id: 'pool-back',
      headline: "Look who's back, Humphrey",
      subtitle: 'Your schedule missed you. Weirdly.',
    })
  })

  it('uses the nameless headline when there is no usable name', () => {
    for (const name of [null, undefined, '', '   ']) {
      expect(fillTemplate(lookWhosBack, { name }).headline).toBe("Look who's back")
    }
  })

  it('fills course and minutes, with correct pluralization', () => {
    expect(fillTemplate(headsUp, { name: 'Ada', course: 'CS445', minutes: 12 })).toMatchObject({
      headline: 'Heads up, Ada',
      subtitle: 'CS445 starts in 12 minutes.',
    })
    expect(fillTemplate(headsUp, { course: 'CS445', minutes: 1 }).subtitle).toBe('CS445 starts in 1 minute.')
  })

  it('returns null when a required value is missing or invalid', () => {
    expect(fillTemplate(headsUp, { minutes: 12 })).toBeNull()
    expect(fillTemplate(headsUp, { course: 'CS445' })).toBeNull()
    expect(fillTemplate(headsUp, { course: 'CS445', minutes: 0 })).toBeNull()
    expect(fillTemplate(headsUp, { course: 'CS445', minutes: 2.5 })).toBeNull()
    expect(fillTemplate(null)).toBeNull()
  })

  it('returns null rather than showing an unknown placeholder', () => {
    const broken = { id: 'x', greeting: 'Hi {name}', greetingAnon: 'Hi', subtitle: 'See you at {place}.' }
    expect(fillTemplate(broken, { name: 'Ada' })).toBeNull()
  })

  it('treats names as plain text', () => {
    expect(fillTemplate(lookWhosBack, { name: '<b>Ada</b>' }).headline).toBe("Look who's back, <b>Ada</b>")
  })
})

describe('getFirstName', () => {
  it('prefers first_name from user metadata', () => {
    expect(getFirstName({ user_metadata: { first_name: 'Humphrey', full_name: 'Someone Else' } })).toBe('Humphrey')
  })

  it('falls back to the first word of full_name or name', () => {
    expect(getFirstName({ user_metadata: { full_name: '  Ada   Lovelace ' } })).toBe('Ada')
    expect(getFirstName({ user_metadata: { name: 'Grace Hopper' } })).toBe('Grace')
  })

  it('prefers the onboarding profile name, kept whole ("Mary Ann"), over any metadata', () => {
    const user = { user_metadata: { first_name: 'Humphrey', full_name: 'Someone Else' } }
    expect(getFirstName(user, { firstName: '  Mary   Ann ' })).toBe('Mary Ann')
    // A blank or missing profile name falls back to the metadata.
    expect(getFirstName(user, { firstName: '  ' })).toBe('Humphrey')
    expect(getFirstName(user, null)).toBe('Humphrey')
    expect(getFirstName(null, { firstName: 'Ada' })).toBe('Ada')
  })

  it('uses given_name (Google) before full_name', () => {
    expect(getFirstName({ user_metadata: { given_name: 'Grace', full_name: 'Rear Admiral Grace Hopper' } })).toBe('Grace')
  })

  it('caps very long names', () => {
    const name = getFirstName({ user_metadata: { first_name: 'A'.repeat(40) } })
    expect(name).toHaveLength(MAX_NAME_LENGTH)
  })

  it('never uses the email and returns null when no name exists', () => {
    expect(getFirstName({ email: 'ada@example.com', user_metadata: {} })).toBeNull()
    expect(getFirstName({ user_metadata: { first_name: '   ', full_name: 42 } })).toBeNull()
    expect(getFirstName(null)).toBeNull()
    expect(getFirstName({})).toBeNull()
  })
})
