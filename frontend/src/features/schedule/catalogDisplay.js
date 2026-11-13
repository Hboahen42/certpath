import { timeToMinutes } from '../../lib/time'
import { getDisplayMeetings, isScheduledMeeting } from './courseModel'

/*
 * Text for the catalog's section cards, in the compact style of course-planning apps:
 * "MW, 12:30pm - 1:45pm", "TuTh, 9:30am - 10:45am", "TBA".
 */

// Monday-first, keyed by the stored day number (Sunday = 0).
const DAY_ABBREVIATIONS = [[1, 'M'], [2, 'Tu'], [3, 'W'], [4, 'Th'], [5, 'F'], [6, 'Sa'], [0, 'Su']]

/** "135" -> "MWF", "24" -> "TuTh", "06" -> "SaSu"; "" for no valid days. */
export function formatCompactDays(days) {
  const set = new Set(String(days ?? '').split(''))
  return DAY_ABBREVIATIONS.filter(([day]) => set.has(String(day))).map(([, label]) => label).join('')
}

/** "09:00" -> "9:00am", "13:05" -> "1:05pm", "00:30" -> "12:30am"; "" when invalid. */
export function formatCompactTime(time) {
  const minutes = timeToMinutes(time)
  if (minutes === null) return ''
  const hours = Math.floor(minutes / 60)
  return `${hours % 12 || 12}:${String(minutes % 60).padStart(2, '0')}${hours < 12 ? 'am' : 'pm'}`
}

/** One meeting: "MW, 12:30pm - 1:45pm", or "TBA" for one without set days and times (online / to be announced). */
export function formatCatalogMeeting(meeting) {
  if (!isScheduledMeeting(meeting)) return 'TBA'
  return `${formatCompactDays(meeting.days)}, ${formatCompactTime(meeting.startTime)} - ${formatCompactTime(meeting.endTime)}`
}

/**
 * The meeting lines for a section card, one per meeting shown (flex sections hide their online part, see
 * getDisplayMeetings); duplicates collapse. A section with no meetings at all reads "TBA".
 */
export function catalogMeetingLines(section) {
  const lines = [...new Set(getDisplayMeetings(section).map(formatCatalogMeeting))]
  return lines.length > 0 ? lines : ['TBA']
}

/** Courses with sections -> one entry per section, { course, section }, keeping the courses' order. */
export function flattenSections(courses) {
  return (Array.isArray(courses) ? courses : [])
    .flatMap(course => (Array.isArray(course?.sections) ? course.sections : []).map(section => ({ course, section })))
}
