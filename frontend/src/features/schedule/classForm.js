import { timeToMinutes } from '../../lib/time'
import { isScheduledMeeting } from './courseModel'
import { creditLimitError } from './creditLoad'

/*
 * State and rules for the manual "Add class" form (components/courses/AddClassModal.jsx).
 * A course has one or more meetings (lecture, lab, online part...). Each meeting either has days and
 * start/end times, or is marked "No set time" (online / asynchronous).
 * Validation messages and rules match the original single-meeting form.
 */

// Monday-first, as on student timetables. `day` keeps the stored Sunday = 0 numbering.
export const WEEKDAYS = [
  { day: 1, letter: 'M', name: 'Monday' },
  { day: 2, letter: 'T', name: 'Tuesday' },
  { day: 3, letter: 'W', name: 'Wednesday' },
  { day: 4, letter: 'T', name: 'Thursday' },
  { day: 5, letter: 'F', name: 'Friday' },
  { day: 6, letter: 'S', name: 'Saturday' },
  { day: 0, letter: 'S', name: 'Sunday' },
]

// Common US class patterns. Applying one fills the days and the end time from the start time.
export const PRESETS = [
  { id: 'mwf-50', label: 'MWF · 50 min', days: '135', minutes: 50 },
  { id: 'tth-75', label: 'TTh · 75 min', days: '24', minutes: 75 },
]
const DEFAULT_PRESET_START = '09:00'

const COURSE_CODE = /^[A-Z]{2}\d{3}$/

export function createEmptyMeeting(key) {
  return { key, noSetTime: false, days: '', startTime: '', endTime: '', location: '' }
}

// startDate / endDate are optional ISO dates ("2027-01-19", what <input type="date"> produces) that
// apply to every meeting of the course. Empty means open-ended: the class repeats every week.
export function createEmptyForm() {
  return { courseCode: '', title: '', credits: '', startDate: '', endDate: '', meetings: [createEmptyMeeting(0)] }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * The form for editing a saved manual course (the reverse of buildCourseFromForm). The form has one pair of
 * class dates for every meeting, which is how manual courses are saved, so they're read from the first
 * meeting. Meeting keys are 0..n-1; new meetings added while editing should start at n.
 */
export function formFromCourse(course) {
  const meetings = Array.isArray(course?.meetings) && course.meetings.length > 0 ? course.meetings : []
  const first = meetings[0]
  return {
    courseCode: course?.courseCode ?? '',
    title: course?.title ?? '',
    credits: course?.credits == null ? '' : String(course.credits),
    startDate: first?.startDate ?? '',
    endDate: first?.endDate ?? '',
    meetings: meetings.length === 0
      ? [createEmptyMeeting(0)]
      : meetings.map((meeting, key) => (isScheduledMeeting(meeting)
        ? { key, noSetTime: false, days: meeting.days, startTime: meeting.startTime, endTime: meeting.endTime, location: meeting.location ?? '' }
        : { ...createEmptyMeeting(key), noSetTime: true, location: meeting.location ?? '' })),
  }
}

/** Adds or removes a weekday from a digit string, keeping it sorted: toggleDay('35', 1) -> '135'. */
export function toggleDay(days, day) {
  const set = new Set(String(days).split('').filter(char => /^[0-6]$/.test(char)))
  const digit = String(day)
  if (set.has(digit)) set.delete(digit)
  else set.add(digit)
  return [...set].sort().join('')
}

/** "09:00" + 50 -> "09:50". Returns "" for an invalid time or one that would run past midnight. */
export function addMinutes(time, minutes) {
  const start = timeToMinutes(time)
  // B1: Invalid time or non-integer minutes
  if (start === null || !Number.isInteger(minutes)) return ''
  const total = start + minutes
  // B2: Time falls outside the daily range
  if (total < 0 || total >= 24 * 60) return ''
  // B3: Valid time calculation
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** Fills a meeting from a preset; keeps an existing valid start time, otherwise starts at 9:00. */
export function applyPreset(meeting, preset) {
  const startTime = timeToMinutes(meeting.startTime) === null ? DEFAULT_PRESET_START : meeting.startTime
  return { ...meeting, noSetTime: false, days: preset.days, startTime, endTime: addMinutes(startTime, preset.minutes) }
}

export const meetingErrorKey = (index, field) => `meetings.${index}.${field}`

/**
 * Field errors as { fieldKey: message }; empty object when the form is valid.
 * Keys: courseCode, title, credits, dates, meetings.<i>.days, meetings.<i>.time
 * `existingCourses` are the other classes in `semester`, the semester the class is saved into; its season
 * decides the credit-hour limit (creditLoad.js). Without a semester there is no credit limit.
 */
export function validateClassForm(form, existingCourses = [], semester = null) {
  const errors = {}
  const code = form.courseCode.trim().toUpperCase()

  if (!code) errors.courseCode = 'Course code is required'
  else if (!COURSE_CODE.test(code)) errors.courseCode = 'Course code must be in format AA999 (e.g., CS445)'
  else if (existingCourses.some(course => course.courseCode.toUpperCase() === code)) {
    errors.courseCode = 'This course already exists in this semester'
  }

  if (!form.title.trim()) errors.title = 'Course title is required'

  if (form.credits !== '' && (Number.isNaN(Number(form.credits)) || Number(form.credits) < 0)) {
    errors.credits = 'Credits must be a positive number'
  } else {
    const limitError = creditLimitError(semester, existingCourses, form.credits)
    if (limitError) errors.credits = limitError
  }

  const startDate = form.startDate ?? ''
  const endDate = form.endDate ?? ''
  if ((startDate && !ISO_DATE.test(startDate)) || (endDate && !ISO_DATE.test(endDate))) {
    errors.dates = 'Enter a valid date'
  } else if (startDate && endDate && endDate < startDate) {
    errors.dates = 'End date must be on or after the start date'
  }

  form.meetings.forEach((meeting, index) => {
    if (meeting.noSetTime) return
    if (!meeting.days) errors[meetingErrorKey(index, 'days')] = 'Select at least one meeting day'
    if (!meeting.startTime || !meeting.endTime) {
      errors[meetingErrorKey(index, 'time')] = 'Start and end times are required'
    } else if (meeting.endTime <= meeting.startTime) {
      // "HH:MM" strings compare correctly as text.
      errors[meetingErrorKey(index, 'time')] = 'End time must be after start time'
    }
  })

  return errors
}

/** The first field with an error, in the order fields appear on screen (for moving focus there). */
export function getFirstErrorKey(errors, meetingCount) {
  const order = ['courseCode', 'title', 'credits', 'dates']
  for (let index = 0; index < meetingCount; index += 1) {
    order.push(meetingErrorKey(index, 'days'), meetingErrorKey(index, 'time'))
  }
  return order.find(key => key in errors) ?? null
}

/** The course to add (meetings shape, see courseModel.js). Call only after validation passes. */
export function buildCourseFromForm(form) {
  return {
    courseCode: form.courseCode.trim().toUpperCase(),
    title: form.title.trim(),
    credits: form.credits === '' ? null : parseFloat(form.credits),
    meetings: form.meetings.map(meeting => ({
      days: meeting.noSetTime ? '' : meeting.days,
      startTime: meeting.noSetTime ? null : meeting.startTime,
      endTime: meeting.noSetTime ? null : meeting.endTime,
      location: meeting.location.trim() || null,
      // The class's dates apply to every meeting.
      startDate: form.startDate || null,
      endDate: form.endDate || null,
    })),
  }
}
