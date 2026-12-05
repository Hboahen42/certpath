import { supabase } from '../lib/supabaseClient'
import { catalogResultsFromRows } from '../features/schedule/mappers'
import { sanitizeSearchQuery } from '../features/schedule/planErrors'

export const MIN_QUERY_LENGTH = 2
// Courses per page. The catalog loads a page at a time as the student scrolls, so it stays fast however
// many classes SEMO offers in a term.
export const CATALOG_PAGE_SIZE = 25

// Courses with their sections (only the term's, via the inner join) and each section's meetings.
const CATALOG_SELECT = `id, course_code, title, course_sections!inner(id, crn, section, credit_hours, term_code,
  section_meetings(id, meeting_order, location, meeting_type, instructor, day_numbers, start_time, end_time, start_date, end_date))`

/**
 * One page of a term's SEMO catalog. Search results prioritize course-code matches over title-only matches;
 * without a query, every course in the term is listed by code.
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
    const { data: ranked, error: rankError } = await supabase.rpc('search_catalog_course_ids', {
      p_term_code: termCode,
      p_query: isSearch ? safe : '',
      p_offset: offset,
      p_limit: limit + 1,
    })
    if (rankError) return { data: null, error: rankError }

    const rankedIds = (Array.isArray(ranked) ? [...ranked] : [])
      .sort((left, right) => Number(left.search_position) - Number(right.search_position))
      .map(row => row.course_id)
    const hasMore = rankedIds.length > limit
    const pageIds = rankedIds.slice(0, limit)
    if (pageIds.length === 0) return { data: { courses: [], hasMore: false }, error: null }

    const { data: rows, error } = await supabase
      .from('courses')
      .select(CATALOG_SELECT)
      .eq('course_sections.term_code', termCode)
      .in('id', pageIds)
    if (error) return { data: null, error }

    const rowsById = new Map((Array.isArray(rows) ? rows : []).map(row => [row.id, row]))
    const orderedRows = pageIds.map(id => rowsById.get(id)).filter(Boolean)
    return { data: { courses: catalogResultsFromRows(orderedRows), hasMore }, error: null }
  } catch (error) {
    return { data: null, error }
  }
}
