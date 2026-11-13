import {
  getMeetingDays,
  getMeetingRange,
  intersectDateRanges,
  isMeetingOnDate,
  isScheduledMeeting,
  weekdaysInDateRange,
} from './courseModel'

// Courses use the meetings shape described in courseModel.js.

const meetingsOf = (course) => (Array.isArray(course?.meetings) ? course.meetings : [])

/**
 * Totals for the semester summary card.
 * Credits and class count are per course (online courses count); weekly minutes only come from
 * scheduled meetings. Missing or invalid credits count as 0.
 */
export function getSemesterSummary(courses) {
  const list = Array.isArray(courses) ? courses : []

  return list.reduce((summary, course) => {
    const credits = Number(course?.credits)
    const weeklyMinutes = meetingsOf(course)
      .filter(isScheduledMeeting)
      .reduce((total, meeting) => {
        const { start, end } = getMeetingRange(meeting)
        return total + (end - start) * getMeetingDays(meeting).length
      }, 0)

    return {
      credits: summary.credits + (Number.isFinite(credits) && credits > 0 ? credits : 0),
      classCount: summary.classCount + 1,
      weeklyMinutes: summary.weeklyMinutes + weeklyMinutes,
    }
  }, { credits: 0, classCount: 0, weeklyMinutes: 0 })
}

/**
 * The next meeting that starts later today, or null.
 * Respects each meeting's date range. A meeting that has already started (or starts this exact
 * minute) doesn't count. Returns { course, meeting, minutesUntil }.
 */
export function getNextClass(courses, now) {
  if (!Array.isArray(courses) || !(now instanceof Date) || Number.isNaN(now.getTime())) return null

  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  let next = null

  courses.forEach(course => {
    meetingsOf(course).forEach(meeting => {
      if (!isMeetingOnDate(meeting, now)) return
      const { start } = getMeetingRange(meeting)
      if (start <= nowMinutes) return
      if (!next || start < next.start) next = { course, meeting, start }
    })
  })

  return next ? { course: next.course, meeting: next.meeting, minutesUntil: next.start - nowMinutes } : null
}

/**
 * Pairs of courses with meetings that clash: overlapping times on a weekday both meetings share, where
 * that weekday actually occurs inside both date ranges (a missing date bound counts as open-ended).
 * Meetings of the same course never conflict with each other, and back-to-back meetings (one ends
 * exactly when the next starts) are fine.
 * Returns one entry per course pair: [{ a: idA, b: idB, days: [1, 3] }].
 */
export function findConflicts(courses) {
  if (!Array.isArray(courses)) return []

  const meetings = courses.flatMap((course, courseIndex) => (
    meetingsOf(course)
      .filter(isScheduledMeeting)
      .map(meeting => ({ courseIndex, meeting, range: getMeetingRange(meeting), days: getMeetingDays(meeting) }))
  ))

  const pairs = new Map()
  for (let i = 0; i < meetings.length; i += 1) {
    for (let j = i + 1; j < meetings.length; j += 1) {
      const first = meetings[i]
      const second = meetings[j]
      if (first.courseIndex === second.courseIndex) continue

      const timesOverlap = first.range.start < second.range.end && second.range.start < first.range.end
      if (!timesOverlap) continue

      const common = intersectDateRanges(first.meeting, second.meeting)
      const occurring = weekdaysInDateRange(common.startDate, common.endDate)
      const sharedDays = first.days.filter(day => second.days.includes(day) && occurring.includes(day))
      if (sharedDays.length === 0) continue

      const [low, high] = [first.courseIndex, second.courseIndex].sort((x, y) => x - y)
      const key = `${low}:${high}`
      if (!pairs.has(key)) pairs.set(key, { low, high, days: new Set() })
      sharedDays.forEach(day => pairs.get(key).days.add(day))
    }
  }

  return [...pairs.values()].map(({ low, high, days }) => ({
    a: courses[low].id,
    b: courses[high].id,
    days: [...days].sort((x, y) => x - y),
  }))
}

/**
 * Which planned courses a candidate (e.g. a catalog section about to be added) would clash with.
 * Returns [{ course, days: [1, 3] }], or [] when it fits. Uses the same rules as findConflicts.
 */
export function conflictsWith(candidate, courses) {
  if (!candidate || !Array.isArray(courses)) return []
  const others = courses.filter(course => course && course.id !== candidate.id)
  const all = [...others, candidate]
  const candidateId = candidate.id
  return findConflicts(all)
    .filter(pair => pair.a === candidateId || pair.b === candidateId)
    .map(pair => ({ course: others.find(course => course.id === (pair.a === candidateId ? pair.b : pair.a)), days: pair.days }))
    .filter(entry => entry.course)
}
