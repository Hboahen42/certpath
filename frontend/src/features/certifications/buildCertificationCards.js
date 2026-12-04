import { normalizeCourseCode } from './takenCourses'

/*
 * Turns the student's saved course research into certification cards (PRP ai-certs-4). Pure; no React.
 *
 *   rows      research rows from the backend: [{ courseCode, courseTitle, status, results: [StoredMatch] }]
 *   planned   planned courses (every semester): [{ courseCode, title, semester: semesterId }]
 *   semesters [{ id, name }] for "Spring 2027" labels
 *   taken     courses marked "I've taken this": [{ courseCode, title }]
 *
 * Card: { slug, name, issuer, level, field, strength, reasons: [{ courseCode, text }], sources: [{ url, title }],
 *         courses: [{ code, title, status: 'taken' | 'planned' | 'not_yet', semesterName }], covered, total }
 * Only finished research for courses the student still has (on the calendar or taken) counts, so removing a class
 * drops its certifications. A course that is both planned and taken shows as taken.
 */

const STATUS_ORDER = { taken: 0, planned: 1, not_yet: 2 }
const MAX_REASONS = 2
const MAX_SOURCES = 5

function studentCourses(planned, semesters, taken) {
  const semesterNames = new Map((semesters ?? []).map(semester => [semester.id, semester.name]))
  const courses = new Map()
  for (const course of planned ?? []) {
    const code = normalizeCourseCode(course?.courseCode)
    if (code && !courses.has(code)) {
      courses.set(code, { code, title: course.title ?? '', status: 'planned', semesterName: semesterNames.get(course.semester) ?? null })
    }
  }
  for (const course of taken ?? []) {
    const code = normalizeCourseCode(course?.courseCode)
    if (code) courses.set(code, { code, title: courses.get(code)?.title || course.title || '', status: 'taken', semesterName: null })
  }
  return courses
}

/**
 * Research rows for courses the student still has (on the calendar or taken). A course looked up and then removed,
 * or marked taken and then un-marked, shouldn't show as "Checking…" or as a failure.
 */
export function rowsForStudentCourses(rows, planned, semesters, taken) {
  const mine = studentCourses(planned, semesters, taken)
  return (Array.isArray(rows) ? rows : []).filter(row => mine.has(normalizeCourseCode(row?.courseCode)))
}

/** How many distinct courses recommendations are based on: { total, onCalendar, taken }. */
export function countStudentCourses(planned, semesters, taken) {
  const courses = [...studentCourses(planned, semesters, taken).values()]
  return {
    total: courses.length,
    onCalendar: courses.filter(course => course.status === 'planned').length,
    taken: courses.filter(course => course.status === 'taken').length,
  }
}

export function buildCertificationCards(rows, planned, semesters, taken) {
  const mine = studentCourses(planned, semesters, taken)
  const cards = new Map()

  const addCourse = (card, code, title) => {
    if (!code || card.courses.has(code)) return
    const own = mine.get(code)
    card.courses.set(code, own ? { ...own, title: own.title || title } : { code, title, status: 'not_yet', semesterName: null })
  }

  for (const row of Array.isArray(rows) ? rows : []) {
    const code = normalizeCourseCode(row?.courseCode)
    if (row?.status !== 'done' || !code || !mine.has(code) || !Array.isArray(row.results)) continue
    for (const match of row.results) {
      if (!match || typeof match.slug !== 'string' || !match.slug || typeof match.name !== 'string') continue
      let card = cards.get(match.slug)
      if (!card) {
        card = {
          slug: match.slug, name: match.name, issuer: match.issuer ?? '', level: match.level ?? null,
          field: match.field ?? null, strength: match.strength === 'core' ? 'core' : 'helpful',
          reasons: [], sources: [], courses: new Map(),
        }
        cards.set(match.slug, card)
      } else if (match.strength === 'core') {
        card.strength = 'core'
      }
      addCourse(card, code, row.courseTitle ?? '')
      for (const related of Array.isArray(match.relatedCourses) ? match.relatedCourses : []) {
        addCourse(card, normalizeCourseCode(related?.code), related?.title ?? '')
      }
      if (match.reason && card.reasons.length < MAX_REASONS && !card.reasons.some(reason => reason.text === match.reason)) {
        card.reasons.push({ courseCode: code, text: match.reason })
      }
      for (const source of Array.isArray(match.sources) ? match.sources : []) {
        if (card.sources.length < MAX_SOURCES && /^https?:\/\//.test(source?.url ?? '') && !card.sources.some(s => s.url === source.url)) {
          card.sources.push({ url: source.url, title: source.title || source.url })
        }
      }
    }
  }

  return [...cards.values()]
    .map((card) => {
      const courses = [...card.courses.values()]
        .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.code.localeCompare(b.code))
      const covered = courses.filter(course => course.status !== 'not_yet').length
      return { ...card, courses, covered, total: courses.length }
    })
    .filter(card => card.covered > 0)
    .sort((a, b) => (a.strength === b.strength ? 0 : a.strength === 'core' ? -1 : 1)
      || b.covered / b.total - a.covered / a.total
      || b.covered - a.covered
      || a.name.localeCompare(b.name))
}

const LEVELS = { entry: 'Entry level', intermediate: 'Intermediate', advanced: 'Advanced' }
const FIELDS = {
  cybersecurity: 'Cybersecurity', networking: 'Networking', cloud: 'Cloud', it_support: 'IT support',
  software: 'Software', data: 'Data', other_computing: 'Computing',
}

/** "Entry level · Cybersecurity" (parts that are unknown are left out). */
export function cardSubtitle(card) {
  return [LEVELS[card?.level], FIELDS[card?.field]].filter(Boolean).join(' · ')
}
