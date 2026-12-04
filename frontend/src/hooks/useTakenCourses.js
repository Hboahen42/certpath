import { useCallback, useEffect, useState } from 'react'
import { useAuth } from './useAuth'
import { addTakenCourse, listTakenCourses, removeTakenCourse } from '../services/takenCourseService'

/**
 * Courses the signed-in student marked "I've taken this" (earlier coursework).
 * Returns { courses: [{ courseCode, title }], status: 'loading' | 'ready' | 'error', error, reload, add, remove }.
 * add/remove resolve to { data, error } and update the list on success.
 */
export function useTakenCourses() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [reloads, setReloads] = useState(0)
  const [result, setResult] = useState({ key: null, courses: [], error: null })
  const key = userId ? `${userId}:${reloads}` : null

  useEffect(() => {
    if (!key) return undefined
    let active = true
    listTakenCourses().then(({ data, error }) => {
      if (active) setResult({ key, courses: data ?? [], error })
    })
    return () => { active = false }
  }, [key])

  const add = useCallback(async (course) => {
    const response = await addTakenCourse(course)
    if (response.data) {
      setResult(previous => ({
        ...previous,
        courses: [...previous.courses.filter(item => item.courseCode !== response.data.courseCode), response.data],
      }))
    }
    return response
  }, [])

  const remove = useCallback(async (courseCode) => {
    const response = await removeTakenCourse(courseCode)
    if (!response.error) {
      setResult(previous => ({ ...previous, courses: previous.courses.filter(item => item.courseCode !== courseCode) }))
    }
    return response
  }, [])

  const isCurrent = key !== null && result.key === key
  return {
    courses: isCurrent ? result.courses : [],
    status: !isCurrent ? 'loading' : result.error ? 'error' : 'ready',
    error: isCurrent ? result.error : null,
    reload: () => setReloads(count => count + 1),
    add,
    remove,
  }
}
