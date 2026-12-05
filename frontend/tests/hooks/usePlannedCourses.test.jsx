// Issue #2 / AC-3.11: removing a class takes it off the student's list only when the database delete succeeds.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook, waitFor } from '@testing-library/react'
import { AuthContext } from '../../src/features/auth/AuthContext'
import { usePlannedCourses } from '../../src/hooks/usePlannedCourses'
import { deletePlannedCourse, listPlannedCourses } from '../../src/services/plannedCourseService'

jest.mock('../../src/services/plannedCourseService', () => ({
  __esModule: true,
  listPlannedCourses: jest.fn(),
  deletePlannedCourse: jest.fn(),
  addManualCourse: jest.fn(),
  addCatalogSection: jest.fn(),
  updateManualCourse: jest.fn(),
}))

const COURSES = [
  { id: 'c1', courseCode: 'CS 101', semester: 's1' },
  { id: 'c2', courseCode: 'CS 445', semester: 's1' },
]

function renderPlanned() {
  const wrapper = ({ children }) => (
    <AuthContext.Provider value={{ user: { id: 'u1' } }}>{children}</AuthContext.Provider>
  )
  return renderHook(() => usePlannedCourses(), { wrapper })
}

beforeEach(() => {
  jest.clearAllMocks()
  listPlannedCourses.mockResolvedValue({ data: COURSES, error: null })
})

describe('usePlannedCourses remove', () => {
  it('AC-3.11 a removed class leaves the list once the database deletes it', async () => {
    deletePlannedCourse.mockResolvedValue({ data: true, error: null })
    const { result } = renderPlanned()
    await waitFor(() => expect(result.current.status).toBe('ready'))

    let response
    await act(async () => { response = await result.current.remove('c1') })
    expect(deletePlannedCourse).toHaveBeenCalledWith('c1')
    expect(response.error).toBeNull()
    expect(result.current.courses.map(course => course.id)).toEqual(['c2'])
  })

  it('failure case: a failed delete keeps the class and returns the error', async () => {
    const error = new Error('network down')
    deletePlannedCourse.mockResolvedValue({ data: null, error })
    const { result } = renderPlanned()
    await waitFor(() => expect(result.current.status).toBe('ready'))

    let response
    await act(async () => { response = await result.current.remove('c1') })
    expect(response.error).toBe(error)
    expect(result.current.courses.map(course => course.id)).toEqual(['c1', 'c2'])
  })

  it('edge case: removing an id that is not in the list changes nothing', async () => {
    deletePlannedCourse.mockResolvedValue({ data: true, error: null })
    const { result } = renderPlanned()
    await waitFor(() => expect(result.current.status).toBe('ready'))

    await act(async () => { await result.current.remove('missing') })
    expect(result.current.courses.map(course => course.id)).toEqual(['c1', 'c2'])
  })
})
