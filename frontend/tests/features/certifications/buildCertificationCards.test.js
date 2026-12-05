import { describe, expect, it } from '@jest/globals'
import {
  buildCertificationCards,
  cardSubtitle,
  countStudentCourses,
  rowsForStudentCourses,
} from '../../../src/features/certifications/buildCertificationCards'

const semesters = [{ id: 1, name: 'Fall 2026' }, { id: 2, name: 'Spring 2027' }]
const planned = [
  { courseCode: 'CY201', title: 'Intro to Cybersecurity & AI', semester: 1 },
  { courseCode: 'CS480', title: 'Data Communications', semester: 2 },
]
const match = (slug, overrides = {}) => ({
  slug, known: true, name: slug.toUpperCase(), issuer: 'CompTIA', level: 'entry', field: 'cybersecurity',
  strength: 'helpful', reason: `${slug} reason`, relatedCourses: [], sources: [], ...overrides,
})
const row = (courseCode, results, status = 'done') => ({ courseCode, courseTitle: courseCode, status, results })

describe('buildCertificationCards', () => {
  it('AC-7.6 builds one card per certification with planned, taken and not-yet courses and progress', () => {
    const rows = [row('CY201', [match('comptia-security-plus', {
      strength: 'core',
      relatedCourses: [{ code: 'CY410', title: 'Web Application Security' }, { code: 'CS155', title: 'Computer Science I' }],
      sources: [{ url: 'https://comptia.example/sec', title: 'Security+' }],
    })])]
    const [card] = buildCertificationCards(rows, planned, semesters, [{ courseCode: 'CS155', title: 'Computer Science I' }])
    expect(card).toMatchObject({ slug: 'comptia-security-plus', strength: 'core', covered: 2, total: 3 })
    expect(card.courses).toEqual([
      { code: 'CS155', title: 'Computer Science I', status: 'taken', semesterName: null },
      { code: 'CY201', title: 'Intro to Cybersecurity & AI', status: 'planned', semesterName: 'Fall 2026' },
      { code: 'CY410', title: 'Web Application Security', status: 'not_yet', semesterName: null },
    ])
    expect(card.reasons).toEqual([{ courseCode: 'CY201', text: 'comptia-security-plus reason' }])
    expect(card.sources).toEqual([{ url: 'https://comptia.example/sec', title: 'Security+' }])
  })

  it('edge case: the same certification from two courses merges, strongest strength wins, sorted strongest first', () => {
    const rows = [
      row('CY201', [match('comptia-network-plus', { relatedCourses: [{ code: 'CS480', title: 'Data Communications' }] }), match('aws-cloud-practitioner')]),
      row('CS480', [match('comptia-network-plus', { strength: 'core', reason: 'networking reason' })]),
    ]
    const cards = buildCertificationCards(rows, planned, semesters, [])
    expect(cards.map(card => card.slug)).toEqual(['comptia-network-plus', 'aws-cloud-practitioner'])
    const network = cards[0]
    expect(network.strength).toBe('core')
    expect(network.courses.map(course => course.code)).toEqual(['CS480', 'CY201'])
    expect(network.reasons.map(reason => reason.text)).toEqual(['comptia-network-plus reason', 'networking reason'])
  })

  it('AC-7.7 edge case: a course both planned and taken shows as taken, and only once', () => {
    const rows = [row('CY201', [match('isc2-cc')])]
    const [card] = buildCertificationCards(rows, planned, semesters, [{ courseCode: 'cy 201', title: 'Intro' }])
    expect(card.courses).toEqual([{ code: 'CY201', title: 'Intro to Cybersecurity & AI', status: 'taken', semesterName: null }])
    expect(card.covered).toBe(1)
  })

  it('failure case: pending/failed rows, removed courses and malformed data are ignored', () => {
    const rows = [
      row('CY201', [match('a')], 'pending'),
      row('CS480', [match('b')], 'failed'),
      row('MA223', [match('c')]), // no longer on the calendar
      row('CY201', [null, { slug: '' }, match('d', { sources: [{ url: 'javascript:alert(1)' }] })]),
      null,
    ]
    const cards = buildCertificationCards(rows, planned, semesters, [])
    expect(cards.map(card => card.slug)).toEqual(['d'])
    expect(cards[0].sources).toEqual([])
    expect(buildCertificationCards(undefined, undefined, undefined, undefined)).toEqual([])
  })
})

describe('rowsForStudentCourses', () => {
  it('AC-7.8 keeps research rows only for courses the student still has', () => {
    const rows = [row('CY201', [], 'pending'), row('CY410', [], 'pending'), row('CS155', [], 'failed'), null]
    const kept = rowsForStudentCourses(rows, planned, semesters, [{ courseCode: 'CS155', title: 'CS I' }])
    expect(kept.map(item => item.courseCode)).toEqual(['CY201', 'CS155'])
    expect(rowsForStudentCourses(undefined, planned, semesters, [])).toEqual([])
  })
})

describe('countStudentCourses and cardSubtitle', () => {
  it('counts distinct courses on the calendar and taken', () => {
    expect(countStudentCourses([...planned, planned[0]], semesters, [{ courseCode: 'CS155', title: 'CS I' }, { courseCode: 'CY201', title: 'x' }]))
      .toEqual({ total: 3, onCalendar: 1, taken: 2 })
    expect(countStudentCourses([], [], [])).toEqual({ total: 0, onCalendar: 0, taken: 0 })
  })

  it('labels level and field', () => {
    expect(cardSubtitle({ level: 'entry', field: 'cybersecurity' })).toBe('Entry level · Cybersecurity')
    expect(cardSubtitle({ level: 'advanced', field: 'it_support' })).toBe('Advanced · IT support')
    expect(cardSubtitle({})).toBe('')
  })
})
