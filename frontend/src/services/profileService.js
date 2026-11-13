import { supabase } from '../lib/supabaseClient'
import { profileFromRow } from '../features/onboarding/onboardingForm'

/*
 * public.profiles reads and writes. RLS limits every call to the signed-in student's own row.
 * Resolves to { data, error }; `data` is an app profile ({ firstName, school, ... }) or null.
 */

const COLUMNS = 'first_name, school, major, career_goal, onboarded_at'

export async function getProfile(userId) {
  try {
    const { data, error } = await supabase.from('profiles').select(COLUMNS).eq('id', userId).maybeSingle()
    return { data: error ? null : profileFromRow(data), error }
  } catch (error) {
    return { data: null, error }
  }
}

/**
 * Creates or updates the student's profile. `row` uses column names (see profileFormToRow).
 * Pass `completeOnboarding: true` to stamp onboarded_at.
 */
export async function saveProfile(userId, row, { completeOnboarding = false } = {}) {
  const payload = { id: userId, ...row, ...(completeOnboarding ? { onboarded_at: new Date().toISOString() } : {}) }
  try {
    const { data, error } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'id' })
      .select(COLUMNS)
      .single()
    return { data: error ? null : profileFromRow(data), error }
  } catch (error) {
    return { data: null, error }
  }
}

/*
 * Shared course research opt-in (profiles.share_course_research): null = not chosen yet (off), true = on, false = off.
 * Resolves to { data: true | false | null, error }.
 */
export async function getResearchSharing(userId) {
  try {
    const { data, error } = await supabase.from('profiles').select('share_course_research').eq('id', userId).maybeSingle()
    if (error) return { data: null, error }
    const value = data?.share_course_research
    return { data: typeof value === 'boolean' ? value : null, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export async function setResearchSharing(userId, enabled) {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .update({ share_course_research: Boolean(enabled) })
      .eq('id', userId)
      .select('share_course_research')
      .single()
    return { data: error ? null : data.share_course_research, error }
  } catch (error) {
    return { data: null, error }
  }
}
