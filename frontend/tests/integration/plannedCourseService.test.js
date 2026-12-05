/*
 * Integration test: the real plannedCourseService against the LOCAL Supabase stack (never the cloud).
 * Skipped unless CERTPATH_LOCAL_DB_TEST=1. To run (PowerShell, from frontend/):
 *   npx supabase start            (from the repo root; stop it again afterwards: npx supabase stop)
 *   $env:CERTPATH_LOCAL_DB_TEST='1'; $env:SUPABASE_URL='http://127.0.0.1:54321'
 *   $env:SUPABASE_ANON_KEY='<ANON_KEY>'; $env:SUPABASE_SERVICE_ROLE_KEY='<SERVICE_ROLE_KEY>'   (npx supabase status -o env)
 *   npx jest tests/integration
 * The service role key is only used to create and delete the throwaway test user and a test catalog row.
 */
import process from 'node:process'
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals'
import { createClient } from '@supabase/supabase-js'

let mockClient = null
jest.mock('../../src/lib/supabaseClient', () => ({
  get supabase() { return mockClient },
}))

// Imported after the mock is registered (babel-jest hoists jest.mock above imports).
import { addCatalogSection, addManualCourse, getPlannedCourse, updateManualCourse } from '../../src/services/plannedCourseService'

const enabled = process.env.CERTPATH_LOCAL_DB_TEST === '1'
const url = process.env.SUPABASE_URL ?? ''
const describeLocal = enabled && /^http:\/\/(127\.0\.0\.1|localhost):/.test(url) ? describe : describe.skip

describeLocal('plannedCourseService.updateManualCourse (local Supabase)', () => {
  const admin = enabled ? createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) : null
  const email = `edit-class-${Date.now()}@example.test`
  const password = 'local-test-Password1!'
  let userId
  let semesterId
  let sectionId

  const course = {
    courseCode: 'CS445',
    title: 'Data Structures',
    credits: 3,
    meetings: [{ days: '135', startTime: '09:00', endTime: '09:50', location: 'Dempster 101', startDate: '2027-01-19', endDate: '2027-05-14' }],
  }

  beforeAll(async () => {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (error) throw error
    userId = data.user.id
    mockClient = createClient(url, process.env.SUPABASE_ANON_KEY, { auth: { persistSession: false } })
    const { error: signInError } = await mockClient.auth.signInWithPassword({ email, password })
    if (signInError) throw signInError
    const { data: semester, error: semesterError } = await mockClient.from('semesters')
      .insert({ name: 'Spring 2099', season: 'Spring', year: 2099 }).select('id').single()
    if (semesterError) throw semesterError
    semesterId = semester.id

    const { data: catalogCourse } = await admin.from('courses')
      .insert({ course_code: 'ZZ198', title: 'Edit Test Catalog Course', department: 'ZZ' }).select('id').single()
    const { data: section } = await admin.from('course_sections')
      .insert({ course_id: catalogCourse.id, term_code: '209920', crn: '99198', section: '01', credit_hours: 3 }).select('id').single()
    sectionId = section.id
  })

  afterAll(async () => {
    if (!admin) return
    if (userId) await admin.auth.admin.deleteUser(userId) // cascades to semesters, courses, meetings
    await admin.from('course_sections').delete().eq('crn', '99198')
    await admin.from('courses').delete().eq('course_code', 'ZZ198')
  })

  it('saves new code, title, credits and replaces the meetings', async () => {
    const { data: added } = await addManualCourse(semesterId, course)
    const { data, error } = await updateManualCourse(added.id, {
      courseCode: 'cs446',
      title: '  Algorithms ',
      credits: 4,
      meetings: [
        { days: '24', startTime: '13:00', endTime: '14:15', location: 'Rhodes 210', startDate: '', endDate: '' },
        { days: '', startTime: null, endTime: null, location: 'WEB', startDate: '', endDate: '' },
      ],
    })
    expect(error).toBeNull()
    expect(data).toMatchObject({ id: added.id, courseCode: 'CS446', title: 'Algorithms', credits: 4, semester: semesterId })
    expect(data.meetings.map(m => [m.days, m.startTime, m.endTime, m.location, m.startDate])).toEqual([
      ['24', '13:00', '14:15', 'Rhodes 210', null],
      ['', null, null, 'WEB', null],
    ])
    // Old meetings are gone, not just hidden.
    const { count } = await mockClient.from('planned_meetings').select('id', { count: 'exact', head: true }).eq('planned_course_id', added.id)
    expect(count).toBe(2)
  })

  it('failure case: when the new meetings are rejected, the class is left exactly as it was', async () => {
    const { data: added } = await addManualCourse(semesterId, { ...course, courseCode: 'MA223', title: 'Calculus' })
    const { data, error } = await updateManualCourse(added.id, {
      ...course,
      courseCode: 'MA224',
      title: 'Changed',
      meetings: [{ ...course.meetings[0], location: 'x'.repeat(200) }], // over the 120-character limit
    })
    expect(data).toBeNull()
    expect(error.code).toBe('23514')
    const { data: after } = await getPlannedCourse(added.id)
    expect(after).toEqual(added)
  })

  it('edge case: a duplicate code in the same semester is refused and nothing changes', async () => {
    const { data: first } = await addManualCourse(semesterId, { ...course, courseCode: 'EN140', title: 'Writing' })
    const { data: second } = await addManualCourse(semesterId, { ...course, courseCode: 'EN141', title: 'Writing II' })
    const { error } = await updateManualCourse(second.id, { ...course, courseCode: first.courseCode })
    expect(error.code).toBe('23505')
    expect((await getPlannedCourse(second.id)).data).toEqual(second)
  })

  it('moves a class to another of the student\'s semesters with course.semesterId', async () => {
    const { data: fall } = await mockClient.from('semesters')
      .insert({ name: 'Fall 2098', season: 'Fall', year: 2098 }).select('id').single()
    const { data: added } = await addManualCourse(semesterId, { ...course, courseCode: 'HI101', title: 'History' })
    const { data, error } = await updateManualCourse(added.id, { ...course, courseCode: 'HI101', title: 'History', semesterId: fall.id })
    expect(error).toBeNull()
    expect(data.semester).toBe(fall.id)
  })

  it('failure case: catalog sections are refused', async () => {
    const { data: planned, error: addError } = await addCatalogSection(semesterId, {
      sectionId, courseCode: 'ZZ198', title: 'Edit Test Catalog Course', credits: 3,
    })
    expect(addError).toBeNull()
    const { data, error } = await updateManualCourse(planned.id, course)
    expect(data).toBeNull()
    expect(error.message).toMatch(/can’t be edited/)
  })
})
