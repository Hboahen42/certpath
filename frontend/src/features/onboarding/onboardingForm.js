import { MAX_FIRST_NAME_LENGTH, firstNameError, normalizeName } from '../auth/authForms'

/*
 * Onboarding answers (also edited later from Profile). Only the first name is required.
 * Mirrors the CHECK constraints in supabase/migrations/*_profiles.sql; keep the two in step.
 *
 * Form shape: { firstName, schoolChoice: '' | 'semo' | 'other', schoolOther, major, careerGoal }
 * DB row:     { first_name, school, major, career_goal, onboarded_at }
 */

// SEMO is the only school whose catalog CertPath has. Don't list other schools as supported.
export const SEMO_NAME = 'Southeast Missouri State University'
export const SCHOOL_OPTIONS = [
  { id: 'semo', label: SEMO_NAME },
  { id: 'other', label: 'Other school' },
]

export const CAREER_GOALS = [
  { id: 'software', label: 'Software development', hint: 'Building apps, websites and tools' },
  { id: 'cloud', label: 'Cloud', hint: 'AWS, Azure, Google Cloud' },
  { id: 'security', label: 'Cybersecurity', hint: 'Protecting systems and data' },
  { id: 'data_ai', label: 'Data and AI', hint: 'Analytics, machine learning' },
  { id: 'networking', label: 'Networking and IT support', hint: 'Keeping networks and devices running' },
  { id: 'unsure', label: 'Not sure yet', hint: "That's fine. We'll show a bit of everything." },
]

export const MAX_SCHOOL_LENGTH = 120
export const MAX_MAJOR_LENGTH = 80

export const ONBOARDING_STEPS = ['name', 'school', 'major', 'goal']

export function createEmptyProfileForm(firstName = '') {
  return { firstName: firstName ?? '', schoolChoice: '', schoolOther: '', major: '', careerGoal: '' }
}

/** Errors for one step ('name' | 'school' | 'major' | 'goal'), as { field: message }. */
export function validateStep(step, form) {
  if (step === 'name') {
    const message = firstNameError(form.firstName)
    return message ? { firstName: message } : {}
  }
  if (step === 'school') {
    if (form.schoolChoice === 'other') {
      const value = normalizeName(form.schoolOther)
      if (!value) return { schoolOther: 'Type your school, or choose Skip for now.' }
      if (value.length > MAX_SCHOOL_LENGTH) return { schoolOther: `Keep it under ${MAX_SCHOOL_LENGTH + 1} characters.` }
    }
    if (form.schoolChoice && !SCHOOL_OPTIONS.some(option => option.id === form.schoolChoice)) {
      return { schoolChoice: 'Choose a school.' }
    }
    return {}
  }
  if (step === 'major') {
    if (normalizeName(form.major).length > MAX_MAJOR_LENGTH) return { major: `Keep it under ${MAX_MAJOR_LENGTH + 1} characters.` }
    return {}
  }
  if (step === 'goal') {
    if (form.careerGoal && !CAREER_GOALS.some(goal => goal.id === form.careerGoal)) return { careerGoal: 'Choose a goal.' }
    return {}
  }
  throw new Error(`Unknown onboarding step: ${step}`)
}

/** Errors for the whole form (the Profile sheet saves everything at once). */
export function validateProfileForm(form) {
  return Object.assign({}, ...ONBOARDING_STEPS.map(step => validateStep(step, form)))
}

/** The value a skipped step leaves behind. */
export function skipStep(step, form) {
  if (step === 'school') return { ...form, schoolChoice: '', schoolOther: '' }
  if (step === 'major') return { ...form, major: '' }
  if (step === 'goal') return { ...form, careerGoal: '' }
  return form
}

const orNull = (value) => (value ? value : null)

/** Form -> columns for public.profiles (without id / onboarded_at). Assumes the form is valid. */
export function profileFormToRow(form) {
  const school = form.schoolChoice === 'semo'
    ? SEMO_NAME
    : form.schoolChoice === 'other' ? normalizeName(form.schoolOther) : ''
  return {
    first_name: normalizeName(form.firstName).slice(0, MAX_FIRST_NAME_LENGTH),
    school: orNull(school),
    major: orNull(normalizeName(form.major)),
    career_goal: orNull(form.careerGoal),
  }
}

/** public.profiles row -> app profile, or null. */
export function profileFromRow(row) {
  if (!row || typeof row !== 'object') return null
  return {
    firstName: row.first_name ?? '',
    school: row.school ?? null,
    major: row.major ?? null,
    careerGoal: CAREER_GOALS.some(goal => goal.id === row.career_goal) ? row.career_goal : null,
    onboardedAt: row.onboarded_at ?? null,
  }
}

/** App profile -> form (for the Profile sheet). */
export function profileToForm(profile) {
  if (!profile) return createEmptyProfileForm()
  const isSemo = profile.school === SEMO_NAME
  return {
    firstName: profile.firstName ?? '',
    schoolChoice: isSemo ? 'semo' : profile.school ? 'other' : '',
    schoolOther: isSemo ? '' : profile.school ?? '',
    major: profile.major ?? '',
    careerGoal: profile.careerGoal ?? '',
  }
}

export function getCareerGoalLabel(id) {
  return CAREER_GOALS.find(goal => goal.id === id)?.label ?? null
}
