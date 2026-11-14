import { supabase } from '../lib/supabaseClient'
import { catalogTermsFromRows, semesterFromRow } from '../features/schedule/mappers'
import { semesterName } from '../features/schedule/semesterManager'

/*
 * public.semesters and the catalog's term list. RLS limits every call to the signed-in student's rows;
 * user_id is filled in by the database. All functions resolve to { data, error } and never throw;
 * turn `error` into text with mapPlanError().
 */

const COLUMNS = 'id, name, term_code, season, year, created_at'

const run = async (request, map) => {
  try {
    const { data, error } = await request()
    return { data: error ? null : map(data), error: error ?? null }
  } catch (error) {
    return { data: null, error }
  }
}

export function listSemesters() {
  return run(
    () => supabase.from('semesters').select(COLUMNS).order('created_at', { ascending: true }),
    rows => (rows ?? []).map(semesterFromRow).filter(Boolean),
  )
}

/** A semester for a term ({ season: 'Fall', year: 2027 }), named "Fall 2027" (the database requires that name). */
export function createSemester({ season, year, termCode = null }) {
  return run(
    () => supabase.from('semesters')
      .insert({ name: semesterName(season, year), season, year, term_code: termCode || null })
      .select(COLUMNS).single(),
    semesterFromRow,
  )
}

/**
 * Gives a legacy semester ("My plan") a term: renames it and sets season, year and the catalog link in one
 * update (the database rejects a season + year whose name doesn't match).
 */
export function assignSemesterTerm(id, { season, year, termCode = null }) {
  return run(
    () => supabase.from('semesters')
      .update({ name: semesterName(season, year), season, year, term_code: termCode || null })
      .eq('id', id).select(COLUMNS).single(),
    semesterFromRow,
  )
}

/** Links (or unlinks, with null) a semester to a SEMO term so its catalog can be searched. */
export function updateSemesterTerm(id, termCode) {
  return run(
    () => supabase.from('semesters').update({ term_code: termCode || null }).eq('id', id).select(COLUMNS).single(),
    semesterFromRow,
  )
}

export function deleteSemester(id) {
  return run(() => supabase.from('semesters').delete().eq('id', id), () => true)
}

/** Terms in the SEMO catalog: [{ termCode, label: "Spring 2027", sections, firstStart, lastEnd }]. */
export function listCatalogTerms() {
  return run(() => supabase.rpc('catalog_terms'), catalogTermsFromRows)
}
