import { supabase } from '../lib/supabaseClient'
import { normalizeCourseCode, takenCourseFromRow, takenCourseToRow } from '../features/certifications/takenCourses'

/*
 * public.taken_courses: earlier coursework the student marked "I've taken this". RLS limits every call to the
 * signed-in student's rows; user_id is filled in by the database. All functions resolve to { data, error } and never
 * throw.
 */

const run = async (request, map) => {
  try {
    const { data, error } = await request()
    return { data: error ? null : map(data), error: error ?? null }
  } catch (error) {
    return { data: null, error }
  }
}

export function listTakenCourses() {
  return run(
    () => supabase.from('taken_courses').select('course_code, title').order('created_at', { ascending: true }),
    rows => (rows ?? []).map(takenCourseFromRow).filter(Boolean),
  )
}

export async function addTakenCourse(course) {
  const row = takenCourseToRow(course)
  if (!row) return { data: null, error: { code: 'invalid_course' } }
  return run(
    () => supabase.from('taken_courses').upsert(row, { onConflict: 'user_id,course_code' }).select('course_code, title').single(),
    takenCourseFromRow,
  )
}

export async function removeTakenCourse(courseCode) {
  const code = normalizeCourseCode(courseCode)
  if (!code) return { data: null, error: { code: 'invalid_course' } }
  return run(() => supabase.from('taken_courses').delete().eq('course_code', code), () => true)
}
