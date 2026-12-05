import { describe, expect, it } from '@jest/globals'
import { createEmptyMeeting, validateClassForm } from '../../../src/features/schedule/classForm'
import {
  deleteSemesterMessage,
  findSemesterForRange,
  findUpcomingSemester,
  getAdjacentSemesters,
  parseSemesterName,
  semesterDateRange,
  termMatchesSemester,
  findSemesterForDates,
  findCatalogTerm,
  hasSemesterForTerm,
  orderSemesters,
  pickDefaultSemester,
  semesterForClass,
  semesterName,
  semesterTerm,
  semesterYearOptions,
  suggestNextSemester,
  withTermDates,
} from '../../../src/features/schedule/semesterManager'

const meeting = { ...createEmptyMeeting(0), days: '135', startTime: '09:00', endTime: '10:00' }
const form = courseCode => ({ courseCode, title: 'Software Engineering', credits: '3', meetings: [meeting] })

describe('SemesterManager', () => {
  it('TC-06 (REQ-3): rejects a duplicate course in the same semester, regardless of case', () => {
    expect(validateClassForm(form('cs445'), [{ courseCode: 'CS445' }]).courseCode)
      .toBe('This course already exists in this semester')
  })
})
// REQ-4 (credit-hour limits, replaced the 7-course limit on 2026-12-04): tests/features/schedule/creditLoad.test.js

describe('parseSemesterName', () => {
  it('reads the season and year from a semester name', () => {
    expect(parseSemesterName('Fall 2026')).toEqual({ season: 'Fall', year: 2026 })
    expect(parseSemesterName('Spring 2027')).toEqual({ season: 'Spring', year: 2027 })
  })

  it('edge cases: ignores case and extra words, and treats autumn as fall', () => {
    expect(parseSemesterName('  summer 2027 (draft) ')).toEqual({ season: 'Summer', year: 2027 })
    expect(parseSemesterName('Autumn 2026')).toEqual({ season: 'Fall', year: 2026 })
  })

  it('failure cases: null without a season and a four-digit year', () => {
    expect(parseSemesterName('My plan')).toBeNull()
    expect(parseSemesterName('Fall')).toBeNull()
    expect(parseSemesterName("Fall '26")).toBeNull()
    expect(parseSemesterName(null)).toBeNull()
  })
})

describe('termMatchesSemester', () => {
  const spring2027 = { termCode: '202720', label: 'Spring 2027' }

  it('matches a term to the semester with the same season and year', () => {
    expect(termMatchesSemester(spring2027, 'Spring 2027')).toBe(true)
    expect(termMatchesSemester(spring2027, 'spring 2027')).toBe(true)
  })

  it('rejects the Spring 2027 term for Fall 2026 (Jan 19 – May 14 sections in a fall semester)', () => {
    expect(termMatchesSemester(spring2027, 'Fall 2026')).toBe(false)
    expect(termMatchesSemester(spring2027, 'Spring 2026')).toBe(false)
    expect(termMatchesSemester(spring2027, 'Fall 2027')).toBe(false)
  })

  it('edge cases: allows the link when either side has no season and year to compare', () => {
    expect(termMatchesSemester(spring2027, 'My plan')).toBe(true)
    expect(termMatchesSemester({ termCode: '209910', label: 'Term 209910' }, 'Fall 2026')).toBe(true)
  })
})

const d = (y, m, day) => new Date(y, m - 1, day)
const meetingCourse = (semester, startDate, endDate) => ({
  semester, courseCode: 'CS101',
  meetings: [{ days: '2', startTime: '09:00', endTime: '10:00', startDate, endDate }],
})

describe('semesterDateRange', () => {
  it('covers the season from the name: Spring Jan–May, Summer Jun–Jul, Fall Aug–Dec', () => {
    const spring = semesterDateRange({ name: 'Spring 2027' })
    expect(spring.start).toEqual(d(2027, 1, 1))
    expect(spring.end.toDateString()).toBe(d(2027, 5, 31).toDateString())
    expect(semesterDateRange({ name: 'Summer 2027' }).start).toEqual(d(2027, 6, 1))
    expect(semesterDateRange({ name: 'Fall 2026' }).end.toDateString()).toBe(d(2026, 12, 31).toDateString())
  })

  it('edge case: a custom name uses its classes dates, through the end of the last day', () => {
    const range = semesterDateRange({ id: 'x', name: 'My plan' }, [meetingCourse('x', '2027-01-19', '2027-05-14')])
    expect(range.start.toDateString()).toBe(d(2027, 1, 19).toDateString())
    expect(range.end).toEqual(new Date(2027, 4, 14, 23, 59, 59, 999))
  })

  it('failure case: null when neither the name nor dated classes tell', () => {
    expect(semesterDateRange({ name: 'My plan' }, [])).toBeNull()
    expect(semesterDateRange(undefined)).toBeNull()
  })
})

describe('findSemesterForRange', () => {
  const semesters = [
    { id: 'fall', name: 'Fall 2026' },
    { id: 'spring', name: 'Spring 2027' },
    { id: 'custom', name: 'My plan' },
  ]

  it('switches to Spring 2027 once the visible week is entirely in January', () => {
    expect(findSemesterForRange(semesters, [], 'fall', d(2027, 1, 3), d(2027, 1, 9))).toBe('spring')
  })

  it('switches back to Fall 2026 when scrolling back into December', () => {
    expect(findSemesterForRange(semesters, [], 'spring', d(2026, 12, 13), d(2026, 12, 19))).toBe('fall')
  })

  it('edge case: a week spanning Dec/Jan keeps the selected semester', () => {
    expect(findSemesterForRange(semesters, [], 'fall', d(2026, 12, 27), d(2027, 1, 2))).toBeNull()
    expect(findSemesterForRange(semesters, [], 'spring', d(2026, 12, 27), d(2027, 1, 2))).toBeNull()
  })

  it('edge case: stays put while the visible days are inside the selected semester', () => {
    expect(findSemesterForRange(semesters, [], 'fall', d(2026, 11, 29), d(2026, 12, 5))).toBeNull()
  })

  it('failure cases: keeps the selection when no semester covers the dates, or it has no range', () => {
    expect(findSemesterForRange(semesters, [], 'spring', d(2027, 6, 6), d(2027, 6, 12))).toBeNull() // no Summer 2027
    expect(findSemesterForRange(semesters, [], 'custom', d(2027, 1, 3), d(2027, 1, 9))).toBeNull()
    expect(findSemesterForRange(semesters, [], 'missing', d(2027, 1, 3), d(2027, 1, 9))).toBeNull()
  })

  it('a custom-named semester takes part through its classes dates', () => {
    const courses = [meetingCourse('custom', '2027-06-07', '2027-07-30')]
    expect(findSemesterForRange(semesters, courses, 'spring', d(2027, 6, 13), d(2027, 6, 19))).toBe('custom')
  })
})

describe('getAdjacentSemesters', () => {
  // Listed out of date order on purpose: the order comes from the dates, not the list.
  const semesters = [
    { id: 'spring27', name: 'Spring 2027' },
    { id: 'fall25', name: 'Fall 2025' },
    { id: 'fall26', name: 'Fall 2026' },
    { id: 'custom', name: 'My plan' },
  ]

  it('finds the semesters before and after the selected one by date', () => {
    expect(getAdjacentSemesters(semesters, [], 'fall26')).toEqual({ previous: semesters[1], next: semesters[0] })
  })

  it('edge cases: null at the first and last semester', () => {
    expect(getAdjacentSemesters(semesters, [], 'fall25').previous).toBeNull()
    expect(getAdjacentSemesters(semesters, [], 'spring27').next).toBeNull()
  })

  it('failure cases: a semester without dates, or an unknown id, has no neighbours', () => {
    expect(getAdjacentSemesters(semesters, [], 'custom')).toEqual({ previous: null, next: null })
    expect(getAdjacentSemesters(semesters, [], 'missing')).toEqual({ previous: null, next: null })
    expect(getAdjacentSemesters([], [], 'fall26')).toEqual({ previous: null, next: null })
  })
})

describe('findUpcomingSemester', () => {
  const today = d(2026, 11, 30)
  const semesters = [
    { id: 'fall26', name: 'Fall 2026' },
    { id: 'spring27', name: 'Spring 2027' },
    { id: 'fall27', name: 'Fall 2027' },
  ]
  const springClasses = [meetingCourse('spring27', '2027-01-19', '2027-05-14'), meetingCourse('spring27', '2027-01-20', '2027-05-14')]

  it('returns the next semester with classes, its class count and first class date', () => {
    const upcoming = findUpcomingSemester(semesters, springClasses, today, 'fall26')
    expect(upcoming.semester.id).toBe('spring27')
    expect(upcoming.classCount).toBe(2)
    // Tuesday meetings from Jan 19: the first one is Jan 19 itself.
    expect(upcoming.firstClassDate.toDateString()).toBe(d(2027, 1, 19).toDateString())
  })

  it('edge case: skips a future semester without classes for a later one that has them', () => {
    const fallClasses = [meetingCourse('fall27', '2027-08-24', '2027-12-10')]
    expect(findUpcomingSemester(semesters, fallClasses, today, 'fall26').semester.id).toBe('fall27')
  })

  it('edge case: classes without dates still count, with no first class date', () => {
    const online = [{ semester: 'spring27', courseCode: 'CS101', meetings: [{ days: '', startTime: null, endTime: null }] }]
    expect(findUpcomingSemester(semesters, online, today, 'fall26')).toMatchObject({ classCount: 1, firstClassDate: null })
  })

  it('failure cases: null with no future classes, when already viewing it, or for a semester that has started', () => {
    expect(findUpcomingSemester(semesters, [], today, 'fall26')).toBeNull()
    expect(findUpcomingSemester(semesters, springClasses, today, 'spring27')).toBeNull()
    expect(findUpcomingSemester(semesters, [meetingCourse('fall26', '2026-08-24', '2026-12-11')], today, 'spring27')).toBeNull()
  })
})

describe('deleteSemesterMessage', () => {
  it('says how many classes are deleted with the semester', () => {
    expect(deleteSemesterMessage('Fall 2026', 4))
      .toBe("Fall 2026 and its 4 planned classes will be deleted. This can't be undone.")
  })

  it('uses the singular for one class', () => {
    expect(deleteSemesterMessage('Spring 2027', 1))
      .toBe("Spring 2027 and its 1 planned class will be deleted. This can't be undone.")
  })

  it('leaves out the class count for an empty semester or a missing count', () => {
    expect(deleteSemesterMessage('My plan', 0)).toBe("My plan will be deleted. This can't be undone.")
    expect(deleteSemesterMessage('My plan')).toBe("My plan will be deleted. This can't be undone.")
  })
})

// ---------- Structured semesters (PRP semester-terms) ----------
const fall2026 = { id: 1, name: 'Fall 2026', season: 'Fall', year: 2026, termCode: null }
const spring2027 = { id: 2, name: 'Spring 2027', season: 'Spring', year: 2027, termCode: '202720' }
const myPlan = { id: 3, name: 'My plan', season: null, year: null, termCode: null }
const catalog = [
  { termCode: '202720', label: 'Spring 2027', sections: 165, firstStart: '2027-01-19', lastEnd: '2027-05-14' },
  { termCode: '202740', label: 'Fall 2027', sections: 300, firstStart: '2027-08-23', lastEnd: '2027-12-10' },
]

describe('semesterTerm and semesterName', () => {
  it('reads the season and year columns', () => {
    expect(semesterTerm(spring2027)).toEqual({ season: 'Spring', year: 2027 })
    expect(semesterName('Fall', 2027)).toBe('Fall 2027')
  })

  it('edge case: falls back to the name for legacy semesters', () => {
    expect(semesterTerm({ name: 'fall 2026 (draft)', season: null, year: null })).toEqual({ season: 'Fall', year: 2026 })
  })

  it('failure case: null when neither tells', () => {
    expect(semesterTerm(myPlan)).toBeNull()
    expect(semesterTerm(undefined)).toBeNull()
    expect(semesterTerm({ name: 'My plan', season: 'Winter', year: 2027 })).toBeNull()
  })
})

describe('semesterYearOptions / suggestNextSemester', () => {
  const today = new Date(2026, 11, 2)

  it('offers last year through three years ahead', () => {
    expect(semesterYearOptions(today)).toEqual([2025, 2026, 2027, 2028, 2029])
  })

  it('suggests the term after today that the student does not have', () => {
    expect(suggestNextSemester([], today)).toEqual({ season: 'Spring', year: 2027 })
    expect(suggestNextSemester([spring2027], today)).toEqual({ season: 'Summer', year: 2027 })
    expect(suggestNextSemester([], new Date(2027, 5, 10))).toEqual({ season: 'Fall', year: 2027 })
  })

  it('edge case: when every offered term is taken, suggests the next term anyway', () => {
    const all = []
    for (let year = 2027; year <= 2029; year += 1) {
      for (const season of ['Spring', 'Summer', 'Fall']) all.push({ id: `${season}${year}`, name: `${season} ${year}`, season, year })
    }
    expect(suggestNextSemester(all, today)).toEqual({ season: 'Spring', year: 2027 })
  })
})

describe('hasSemesterForTerm', () => {
  it('finds a semester for the same season and year, including legacy names', () => {
    expect(hasSemesterForTerm([fall2026], 'Fall', 2026)).toBe(true)
    expect(hasSemesterForTerm([{ id: 9, name: 'fall 2026 (draft)' }], 'Fall', 2026)).toBe(true)
  })

  it('edge case: ignores the semester being edited', () => {
    expect(hasSemesterForTerm([fall2026], 'Fall', 2026, fall2026.id)).toBe(false)
  })

  it('failure case: other terms and bad input are not duplicates', () => {
    expect(hasSemesterForTerm([fall2026], 'Fall', 2027)).toBe(false)
    expect(hasSemesterForTerm(undefined, 'Fall', 2026)).toBe(false)
  })
})

describe('findCatalogTerm', () => {
  it('matches a term by its label', () => {
    expect(findCatalogTerm(catalog, 'Fall', 2027).termCode).toBe('202740')
  })

  it('edge case: two terms with the same label -> the one with more sections', () => {
    const terms = [...catalog, { termCode: '202730', label: 'Spring 2027', sections: 40 }]
    expect(findCatalogTerm(terms, 'Spring', 2027).termCode).toBe('202720')
  })

  it('failure case: no match, undated terms and bad input give null', () => {
    expect(findCatalogTerm(catalog, 'Summer', 2027)).toBeNull()
    expect(findCatalogTerm([{ termCode: '202810', label: 'Term 202810', sections: 2 }], 'Spring', 2028)).toBeNull()
    expect(findCatalogTerm(null, 'Fall', 2027)).toBeNull()
  })
})

describe('withTermDates and catalog date ranges', () => {
  it('keeps the linked term real dates; the calendar range still covers the whole season', () => {
    const [linked] = withTermDates([spring2027], catalog)
    expect(linked).toMatchObject({ termStart: '2027-01-19', termEnd: '2027-05-14' })
    // Classes run Jan 19 – May 14, but on the calendar Spring is Jan 1 – May 31 so there's no gap after Fall.
    const range = semesterDateRange(linked)
    expect(range.start).toEqual(d(2027, 1, 1))
    expect(range.end).toEqual(new Date(2027, 4, 31, 23, 59, 59, 999))
    // The exact dates are what new classes are compared with.
    expect(linked.termStart).toBe('2027-01-19')
  })

  it('edge case: a term running past its season stretches the range', () => {
    const late = [{ termCode: '202740', label: 'Fall 2027', firstStart: '2027-07-28', lastEnd: '2028-01-08' }]
    const range = semesterDateRange(withTermDates([{ id: 7, name: 'Fall 2027', season: 'Fall', year: 2027, termCode: '202740' }], late)[0])
    expect(range.start).toEqual(d(2027, 7, 28))
    expect(range.end.toDateString()).toBe(d(2028, 1, 8).toDateString())
  })

  it('failure case: a semester linked to another season\'s term does not take its dates (bug: Fall covered Jan–May)', () => {
    const wronglyLinked = { ...fall2026, termCode: '202720' }
    const [semester] = withTermDates([wronglyLinked], catalog)
    expect(semester.termStart).toBeUndefined()
    expect(semesterDateRange(semester).start).toEqual(d(2026, 8, 1))
    expect(semesterDateRange(semester).end.toDateString()).toBe(d(2026, 12, 31).toDateString())
  })

  it('no gap between semesters: scrolling into early January switches Fall to Spring', () => {
    const semesters = withTermDates([fall2026, spring2027], catalog)
    // Visible week Jan 3–9, 2027 while Fall 2026 is selected.
    expect(findSemesterForRange(semesters, [], fall2026.id, d(2027, 1, 3), d(2027, 1, 9))).toBe(spring2027.id)
  })

  it('edge case: unlinked or undated terms keep the season months', () => {
    const [unlinked] = withTermDates([fall2026], catalog)
    expect(unlinked.termStart).toBeUndefined()
    expect(semesterDateRange(unlinked).start).toEqual(d(2026, 8, 1))
    const [undated] = withTermDates([spring2027], [{ termCode: '202720', label: 'Spring 2027', firstStart: null, lastEnd: null }])
    expect(semesterDateRange(undated).start).toEqual(d(2027, 1, 1))
  })

  it('failure case: missing terms list leaves semesters unchanged', () => {
    expect(withTermDates([fall2026], undefined)).toEqual([fall2026])
    expect(withTermDates(undefined, catalog)).toEqual([])
  })
})

describe('orderSemesters', () => {
  it('orders by date, then legacy semesters without dates in creation order', () => {
    const other = { id: 4, name: 'Plan B' }
    expect(orderSemesters([spring2027, myPlan, fall2026, other], []).map(s => s.id)).toEqual([1, 2, 3, 4])
  })

  it('edge case: a legacy semester with dated classes takes its place on the timeline', () => {
    const courses = [meetingCourse(3, '2026-09-01', '2026-09-30')]
    expect(orderSemesters([spring2027, myPlan, fall2026], courses).map(s => s.id)).toEqual([1, 3, 2])
  })

  it('failure case: empty input', () => {
    expect(orderSemesters([], [])).toEqual([])
    expect(orderSemesters()).toEqual([])
  })
})

describe('pickDefaultSemester', () => {
  it('picks the semester covering today', () => {
    expect(pickDefaultSemester([spring2027, fall2026], [], new Date(2026, 11, 2))).toBe(1)
  })

  it('edge case: between semesters -> the next upcoming one; after all -> the one that ended last', () => {
    const fall2027 = { id: 5, name: 'Fall 2027', season: 'Fall', year: 2027 }
    // Summer 2027 has no semester: the gap goes to Fall 2027.
    expect(pickDefaultSemester([fall2026, spring2027, fall2027], [], new Date(2027, 6, 1))).toBe(5)
    expect(pickDefaultSemester([fall2026, spring2027], [], new Date(2028, 0, 10))).toBe(2)
  })

  it('failure case: only undated legacy semesters -> the newest; none -> null', () => {
    expect(pickDefaultSemester([myPlan, { id: 4, name: 'Plan B' }], [], new Date(2026, 11, 2))).toBe(4)
    expect(pickDefaultSemester([], [], new Date(2026, 11, 2))).toBeNull()
  })
})

describe('semesterForClass (a class goes into the semester its dates are in)', () => {
  const semesters = withTermDates([fall2026, spring2027, myPlan], catalog)
  const [fall, spring] = semesters

  it('moves a December class out of Spring 2027 into Fall 2026 (the reported case)', () => {
    expect(semesterForClass({ startDate: '2026-12-01', endDate: '2026-12-11' }, semesters, spring))
      .toEqual({ semester: fall, moved: true, unmatched: false })
  })

  it('keeps a class whose dates are in its own semester, including before SEMO classes start (Jan 12)', () => {
    expect(semesterForClass({ startDate: '2027-01-19', endDate: '2027-05-14' }, semesters, spring))
      .toEqual({ semester: spring, moved: false, unmatched: false })
    expect(semesterForClass({ startDate: '2027-01-12', endDate: '' }, semesters, spring).moved).toBe(false)
  })

  it('edge case: no dates, or only an end date in another semester', () => {
    expect(semesterForClass({ startDate: '', endDate: '' }, semesters, spring)).toEqual({ semester: spring, moved: false, unmatched: false })
    expect(semesterForClass({ startDate: '', endDate: '2026-12-11' }, semesters, spring).semester).toBe(fall)
  })

  it('failure case: dates in no semester stay put and are flagged; legacy homes and missing input stay put', () => {
    expect(semesterForClass({ startDate: '2027-06-07' }, semesters, spring)) // Summer 2027: no such semester
      .toEqual({ semester: spring, moved: false, unmatched: true })
    expect(semesterForClass({ startDate: '2029-03-01' }, [myPlan], myPlan)).toEqual({ semester: myPlan, moved: false, unmatched: false })
    expect(semesterForClass({ startDate: '2026-12-01' }, semesters, myPlan).semester).toBe(fall)
    expect(semesterForClass(undefined, semesters, null)).toEqual({ semester: null, moved: false, unmatched: false })
  })
})

describe('switching to a semester whose classes are outside its season (bug: selector bounced back)', () => {
  // Fall 2026 was once linked to Spring's term, so it holds a Spring section (Jan 19 – May 14).
  const wrongFall = { ...fall2026, termCode: '202720' }
  const springSection = meetingCourse(fall2026.id, '2027-01-19', '2027-05-14')

  it('the range includes the semester own classes, so the jump target is inside it', () => {
    const [semester] = withTermDates([wrongFall], catalog)
    const range = semesterDateRange(semester, [springSection])
    expect(range.start).toEqual(d(2026, 8, 1))
    expect(range.end).toEqual(new Date(2027, 4, 14, 23, 59, 59, 999))
  })

  it('after picking Fall, the calendar showing its January class does not switch to Spring', () => {
    const semesters = withTermDates([wrongFall, spring2027], catalog)
    // Visible week Jan 17–23, 2027: where the calendar jumps for Fall's first class.
    expect(findSemesterForRange(semesters, [springSection], fall2026.id, d(2027, 1, 17), d(2027, 1, 23))).toBeNull()
  })

  it('edge case: an ordinary Fall with only undated classes still ends Dec 31', () => {
    const undated = { semester: fall2026.id, courseCode: 'CS101', meetings: [{ days: '135', startTime: '09:00', endTime: '09:50' }] }
    expect(semesterDateRange(fall2026, [undated]).end.toDateString()).toBe(d(2026, 12, 31).toDateString())
  })
})

describe('findSemesterForDates (suggesting the right semester for a class)', () => {
  const semesters = withTermDates([fall2026, spring2027, myPlan], catalog)

  it('finds the semester whose season holds the class start date', () => {
    expect(findSemesterForDates({ startDate: '2026-12-01', endDate: '2026-12-11' }, semesters, spring2027.id).id).toBe(fall2026.id)
    expect(findSemesterForDates({ startDate: '2027-01-12', endDate: '' }, semesters, fall2026.id).id).toBe(spring2027.id)
  })

  it('edge case: uses the end date when there is no start date, and skips the current semester', () => {
    expect(findSemesterForDates({ startDate: '', endDate: '2026-12-11' }, semesters, spring2027.id).id).toBe(fall2026.id)
    expect(findSemesterForDates({ startDate: '2026-12-01' }, semesters, fall2026.id)).toBeNull()
  })

  it('failure case: no dates, no matching semester, or legacy semesters only give null', () => {
    expect(findSemesterForDates({ startDate: '', endDate: '' }, semesters, null)).toBeNull()
    expect(findSemesterForDates({ startDate: '2029-03-01' }, semesters, null)).toBeNull()
    expect(findSemesterForDates({ startDate: '2026-12-01' }, [myPlan], null)).toBeNull()
    expect(findSemesterForDates(undefined, semesters)).toBeNull()
  })
})
