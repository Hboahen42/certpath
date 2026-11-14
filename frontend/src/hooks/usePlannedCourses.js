import { useCallback, useEffect, useState } from 'react'
import { useAuth } from './useAuth'
import {
  addCatalogSection,
  addManualCourse,
  deletePlannedCourse,
  listPlannedCourses,
  updateManualCourse,
} from '../services/plannedCourseService'

/**
 * The signed-in student's planned courses across all semesters (the calendar filters by semester).
 * Returns { courses, status: 'loading' | 'ready' | 'error', error, reload, addManual, addSection, update, remove,
 * forgetSemester }. Mutations resolve to { data, error } and update the list on success.
 * update(id, course) saves an edited manual course (see updateManualCourse) and replaces it in the list.
 * forgetSemester(id) only drops a deleted semester's courses from the list: the database already
 * deleted them along with the semester.
 */
export function usePlannedCourses() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [reloads, setReloads] = useState(0)
  const [result, setResult] = useState({ key: null, courses: [], error: null })
  const key = userId ? `${userId}:${reloads}` : null

  useEffect(() => {
    if (!key) return undefined
    let active = true
    listPlannedCourses().then(({ data, error }) => {
      if (active) setResult({ key, courses: data ?? [], error })
    })
    return () => { active = false }
  }, [key])

  const append = useCallback((response) => {
    if (response.data) setResult(previous => ({ ...previous, courses: [...previous.courses, response.data] }))
    return response
  }, [])

  const addManual = useCallback(async (semesterId, course) => append(await addManualCourse(semesterId, course)), [append])
  const addSection = useCallback(async (semesterId, section) => append(await addCatalogSection(semesterId, section)), [append])

  const update = useCallback(async (id, course) => {
    const response = await updateManualCourse(id, course)
    if (response.data) {
      setResult(previous => ({
        ...previous,
        courses: previous.courses.map(existing => (existing.id === id ? response.data : existing)),
      }))
    }
    return response
  }, [])

  const remove = useCallback(async (id) => {
    const response = await deletePlannedCourse(id)
    if (!response.error) setResult(previous => ({ ...previous, courses: previous.courses.filter(course => course.id !== id) }))
    return response
  }, [])

  const forgetSemester = useCallback((semesterId) => {
    setResult(previous => ({ ...previous, courses: previous.courses.filter(course => course.semester !== semesterId) }))
  }, [])

  const isCurrent = key !== null && result.key === key
  return {
    courses: isCurrent ? result.courses : [],
    status: !isCurrent ? 'loading' : result.error ? 'error' : 'ready',
    error: isCurrent ? result.error : null,
    reload: () => setReloads(count => count + 1),
    addManual,
    addSection,
    update,
    remove,
    forgetSemester,
  }
}
