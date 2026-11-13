import { useCallback, useState } from 'react'
import { getCourseColor } from '../features/schedule/courseColors'

export function useCalendarState(courses = []) {
  const [view, setView] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches
      ? '3day'
      : 'week'
  ))
  const getColor = useCallback(courseCode => getCourseColor(courseCode, courses), [courses])

  return {
    view,
    setView,
    getCourseColor: getColor,
  }
}
