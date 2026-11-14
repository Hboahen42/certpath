import { supabase } from '../lib/supabaseClient'
import { catalogResultsFromRows } from '../features/schedule/mappers'
import { sanitizeSearchQuery } from '../features/schedule/planErrors'

export const MIN_QUERY_LENGTH = 2
// Courses per page. The catalog loads a page at a time as the student scrolls, so it stays fast however
// many classes SEMO offers in a term.
export const CATALOG_PAGE_SIZE = 25

// Courses with their sections (only the term's, via the inner join) and each section's meetings.
const CATALOG_SELECT = `course_code, title, course_sections!inner(id, crn, section, credit_hours, term_code,
  section_meetings(id, meeting_order, location, meeting_type, instructor, day_numbers, start_time, end_time, start_date, end_date))`

/**
 * One page of a term's SEMO catalog, by course code. With a query (2+ characters after sanitizing) only
 * courses whose code or title match; without one, every course in the term (for scrolling before typing).
 * Resolves to { data: { courses, hasMore }, error } where courses is [{ courseCode, title, sections: [...] }]
 * (see catalogResultsFromRows) and hasMore says whether another page exists. Pages count courses, not
 * sections. Catalog rows are readable by signed-in students only.
 */
export async function fetchCatalogPage({ termCode, query = '', offset = 0, limit = CATALOG_PAGE_SIZE }) {
  const empty = { data: { courses: [], hasMore: false }, error: null }
  if (!termCode) return empty
  const safe = sanitizeSearchQuery(query)
  const isSearch = safe.length >= MIN_QUERY_LENGTH

  try {
    let request = supabase
      .from('courses')
      .select(CATALOG_SELECT)
      .eq('course_sections.term_code', termCode)
    if (isSearch) {
      // Codes are stored without spaces ("CS155"), so "cs 155" should match too.
      const compactCode = safe.replace(/[\s-]/g, '').toUpperCase()
      const filters = [`title.ilike.*${safe}*`]
      if (compactCode) filters.unshift(`course_code.ilike.*${compactCode}*`)
      request = request.or(filters.join(','))
    }
    // One extra row tells whether there is a next page.
    const { data, error } = await request
      .order('course_code', { ascending: true })
      .range(offset, offset + limit)
    if (error) return { data: null, error }
    const rows = Array.isArray(data) ? data : []
    return { data: { courses: catalogResultsFromRows(rows.slice(0, limit)), hasMore: rows.length > limit }, error: null }
  } catch (error) {
    return { data: null, error }
  }
}
