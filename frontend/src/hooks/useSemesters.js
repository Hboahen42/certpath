import { useCallback, useEffect, useState } from 'react'
import { useAuth } from './useAuth'
import {
  assignSemesterTerm,
  createSemester,
  deleteSemester,
  listSemesters,
  updateSemesterTerm,
} from '../services/semesterService'

/**
 * The signed-in student's semesters, in creation order (the page orders them by date).
 * Returns { semesters, status: 'loading' | 'ready' | 'error', error, reload, create, setTerm, assignTerm, remove }.
 *   create({ season, year, termCode })        a new semester for that term
 *   setTerm(id, termCode)                     link (or unlink, with null) a catalog term
 *   assignTerm(id, { season, year, termCode }) give a legacy semester a term (renames it)
 * All resolve to { data, error } and update the list on success.
 * `remove` also deletes the semester's planned classes in the database (on delete cascade).
 * Results are keyed by user + reload count, so a different user (or a reload) reads as loading.
 */
export function useSemesters() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [reloads, setReloads] = useState(0)
  const [result, setResult] = useState({ key: null, semesters: [], error: null })
  const key = userId ? `${userId}:${reloads}` : null

  useEffect(() => {
    if (!key) return undefined
    let active = true
    listSemesters().then(({ data, error }) => {
      if (active) setResult({ key, semesters: data ?? [], error })
    })
    return () => { active = false }
  }, [key])

  const create = useCallback(async (fields) => {
    const response = await createSemester(fields)
    if (response.data) setResult(previous => ({ ...previous, semesters: [...previous.semesters, response.data] }))
    return response
  }, [])

  const replace = useCallback((id, response) => {
    if (response.data) {
      setResult(previous => ({
        ...previous,
        semesters: previous.semesters.map(semester => (semester.id === id ? response.data : semester)),
      }))
    }
    return response
  }, [])

  const setTerm = useCallback(async (id, termCode) => replace(id, await updateSemesterTerm(id, termCode)), [replace])
  const assignTerm = useCallback(async (id, fields) => replace(id, await assignSemesterTerm(id, fields)), [replace])

  const remove = useCallback(async (id) => {
    const response = await deleteSemester(id)
    if (!response.error) {
      setResult(previous => ({ ...previous, semesters: previous.semesters.filter(semester => semester.id !== id) }))
    }
    return response
  }, [])

  const isCurrent = key !== null && result.key === key
  return {
    semesters: isCurrent ? result.semesters : [],
    status: !isCurrent ? 'loading' : result.error ? 'error' : 'ready',
    error: isCurrent ? result.error : null,
    reload: () => setReloads(count => count + 1),
    create,
    setTerm,
    assignTerm,
    remove,
  }
}
