// Course times are stored as 24-hour "HH:MM" strings (e.g. "09:00", "13:45").

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/

/** "09:30" -> 570. Returns null for anything that isn't a valid "HH:MM" string. */
export function timeToMinutes(time) {
  if (typeof time !== 'string' || !TIME_PATTERN.test(time)) return null
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

const meridiemOf = (minutes) => (minutes < 12 * 60 ? 'AM' : 'PM')

// 570 -> "9:30", 540 -> "9" (minutes are dropped on the hour, Apple Calendar style).
const formatClock = (minutes) => {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  const hour12 = hours % 12 || 12
  return mins === 0 ? `${hour12}` : `${hour12}:${String(mins).padStart(2, '0')}`
}

/** "09:00" -> "9 AM", "10:30" -> "10:30 AM", "00:15" -> "12:15 AM". Invalid input -> "". */
export function formatTime12h(time) {
  const minutes = timeToMinutes(time)
  if (minutes === null) return ''
  return `${formatClock(minutes)} ${meridiemOf(minutes)}`
}

/** Minutes until something starts: 0 -> "now", 20 -> "in 20 min", 125 -> "in 2 hr 5 min". Invalid -> "". */
export function formatMinutesUntil(minutes) {
  if (!Number.isInteger(minutes) || minutes < 0) return ''
  if (minutes === 0) return 'now'
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours === 0) return `in ${mins} min`
  return mins === 0 ? `in ${hours} hr` : `in ${hours} hr ${mins} min`
}

/** 330 -> "5.5", 180 -> "3", 200 -> "3.3" (one decimal, trailing ".0" dropped). Invalid -> "0". */
export function formatHours(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0'
  return String(Math.round(minutes / 6) / 10)
}

/**
 * Compact time range:
 *   same meridiem  -> "9–10 AM", "10:30–11:45 AM"
 *   cross meridiem -> "11:30 AM – 12:45 PM"
 * Returns "" if either time is invalid.
 */
export function formatTimeRange12h(startTime, endTime) {
  const start = timeToMinutes(startTime)
  const end = timeToMinutes(endTime)
  if (start === null || end === null) return ''

  if (meridiemOf(start) === meridiemOf(end)) {
    return `${formatClock(start)}–${formatClock(end)} ${meridiemOf(end)}`
  }
  return `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`
}

/** Full time range with minutes and lowercase meridiem: "3:00pm - 4:15pm". */
export function formatFullTimeRange12h(startTime, endTime) {
  const start = timeToMinutes(startTime)
  const end = timeToMinutes(endTime)
  if (start === null || end === null) return ''

  const formatFullTime = (minutes) => {
    const hours = Math.floor(minutes / 60)
    const hour12 = hours % 12 || 12
    return `${hour12}:${String(minutes % 60).padStart(2, '0')}${meridiemOf(minutes).toLowerCase()}`
  }

  return `${formatFullTime(start)} - ${formatFullTime(end)}`
}
