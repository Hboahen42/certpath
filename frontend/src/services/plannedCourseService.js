import { supabase } from '../lib/supabaseClient'
import { plannedCourseFromRow, plannedCourseToRow, plannedMeetingToRow } from '../features/schedule/mappers'

/*
 * public.planned_courses (+ planned_meetings for manual courses; catalog courses embed their
 * course_sections.section_meetings). RLS limits everything to the signed-in student.
 * All functions resolve to { data, error } and never throw.
 */

const MEETING_COLUMNS = 'id, day_numbers, start_time, end_time, location, start_date, end_date, meeting_type'
export const COURSE_SELECT = [
  'id, semester_id, section_id, course_code, title, credits, status, created_at',
  `planned_meetings(${MEETING_COLUMNS})`,
  `course_sections(id, crn, section, credit_hours, section_meetings(${MEETING_COLUMNS}, meeting_order, instructor))`,
].join(', ')

const fail = error => ({ data: null, error })

/** Every planned course of the student (all semesters), oldest first. */
export async function listPlannedCourses() {
  try {
    const { data, error } = await supabase.from('planned_courses').select(COURSE_SELECT).order('created_at', { ascending: true })
    if (error) return fail(error)
    return { data: (data ?? []).map(plannedCourseFromRow).filter(Boolean), error: null }
  } catch (error) {
    return fail(error)
  }
}

/**
 * Saves a manually entered course and its meetings. The REST API has no multi-table transaction, so if
 * the meetings can't be saved the course row is removed again rather than left half-saved.
 */
export async function addManualCourse(semesterId, course) {
  try {
    const { data: row, error } = await supabase
      .from('planned_courses')
      .insert(plannedCourseToRow(course, semesterId))
      .select('id')
      .single()
    if (error) return fail(error)

    const meetings = (course.meetings ?? []).map(meeting => ({ ...plannedMeetingToRow(meeting), planned_course_id: row.id }))
    if (meetings.length) {
      const { error: meetingError } = await supabase.from('planned_meetings').insert(meetings)
      if (meetingError) {
        await supabase.from('planned_courses').delete().eq('id', row.id)
        return fail(meetingError)
      }
    }
    return getPlannedCourse(row.id)
  } catch (error) {
    return fail(error)
  }
}

/**
 * Saves changes to a manually entered course: code, title, credits, its meetings (all replaced) and, with
 * `course.semesterId`, the semester it's in.
 * Without a multi-table transaction it goes in an order that can be undone:
 *   1. read the current row + meeting ids   2. update the course row
 *   3. insert the new meetings              4. delete the old meetings
 * If step 3 fails the row is put back; if step 4 fails the new meetings are deleted and the row put back.
 * So a failed save leaves the class as it was (unless the undo itself fails, e.g. the connection dropped).
 * Catalog courses can't be edited here: their meetings come from SEMO.
 */
export async function updateManualCourse(courseId, course) {
  try {
    const { data: before, error: readError } = await supabase
      .from('planned_courses')
      .select('id, semester_id, section_id, course_code, title, credits, planned_meetings(id)')
      .eq('id', courseId)
      .single()
    if (readError) return fail(readError)
    if (before.section_id != null) return fail(new Error('Catalog sections can’t be edited. Remove it and add another section.'))

    // `course.semesterId` moves the class to another of the student's semesters (RLS checks it's theirs).
    const changes = plannedCourseToRow(course, course.semesterId ?? before.semester_id)
    const { error: updateError } = await supabase.from('planned_courses').update(changes).eq('id', courseId)
    if (updateError) return fail(updateError)

    const restoreRow = () => supabase.from('planned_courses')
      .update({ semester_id: before.semester_id, course_code: before.course_code, title: before.title, credits: before.credits })
      .eq('id', courseId)

    const newMeetings = (course.meetings ?? []).map(meeting => ({ ...plannedMeetingToRow(meeting), planned_course_id: courseId }))
    let insertedIds = []
    if (newMeetings.length) {
      const { data: inserted, error: insertError } = await supabase.from('planned_meetings').insert(newMeetings).select('id')
      if (insertError) {
        await restoreRow()
        return fail(insertError)
      }
      insertedIds = (inserted ?? []).map(row => row.id)
    }

    const oldIds = (before.planned_meetings ?? []).map(row => row.id)
    if (oldIds.length) {
      const { error: deleteError } = await supabase.from('planned_meetings').delete().in('id', oldIds)
      if (deleteError) {
        if (insertedIds.length) await supabase.from('planned_meetings').delete().in('id', insertedIds)
        await restoreRow()
        return fail(deleteError)
      }
    }
    return getPlannedCourse(courseId)
  } catch (error) {
    return fail(error)
  }
}

/** Plans a catalog section. Meetings are read from the catalog, not copied. */
export async function addCatalogSection(semesterId, { sectionId, courseCode, title, credits }) {
  try {
    const { data, error } = await supabase
      .from('planned_courses')
      .insert({ semester_id: semesterId, section_id: sectionId, course_code: courseCode, title, credits: credits ?? null })
      .select(COURSE_SELECT)
      .single()
    if (error) return fail(error)
    return { data: plannedCourseFromRow(data), error: null }
  } catch (error) {
    return fail(error)
  }
}

export async function getPlannedCourse(id) {
  try {
    const { data, error } = await supabase.from('planned_courses').select(COURSE_SELECT).eq('id', id).single()
    if (error) return fail(error)
    return { data: plannedCourseFromRow(data), error: null }
  } catch (error) {
    return fail(error)
  }
}

export async function deletePlannedCourse(id) {
  try {
    const { error } = await supabase.from('planned_courses').delete().eq('id', id)
    return error ? fail(error) : { data: true, error: null }
  } catch (error) {
    return fail(error)
  }
}
