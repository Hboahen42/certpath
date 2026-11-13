import { ONBOARDING_STEPS, createEmptyProfileForm, validateProfileForm } from './onboardingForm'

/*
 * "Get started" asks the onboarding questions BEFORE the account exists, so the answers are kept on
 * this device (localStorage: survives the email-confirmation link opening in a new tab) until the
 * student is signed in. Then OnboardingPage saves them to public.profiles and clears the draft.
 * Drafts older than DRAFT_MAX_AGE_MS are ignored.
 */
export const DRAFT_KEY = 'certpath.onboarding.draft'
export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

const FORM_FIELDS = Object.keys(createEmptyProfileForm())

/** { form, step } or null when there's no usable draft. */
export function loadDraft(storage, now = Date.now()) {
  let raw
  try {
    raw = storage?.getItem(DRAFT_KEY)
  } catch {
    return null
  }
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || typeof parsed.form !== 'object' || !parsed.form) return null
    if (!Number.isFinite(parsed.savedAt) || now - parsed.savedAt > DRAFT_MAX_AGE_MS || parsed.savedAt > now + 60_000) return null
    const form = createEmptyProfileForm()
    for (const field of FORM_FIELDS) {
      if (typeof parsed.form[field] === 'string') form[field] = parsed.form[field]
    }
    const step = typeof parsed.step === 'string' ? parsed.step : ONBOARDING_STEPS[0]
    return { form, step }
  } catch {
    return null
  }
}

export function saveDraft(storage, { form, step }, now = Date.now()) {
  try {
    storage?.setItem(DRAFT_KEY, JSON.stringify({ form, step, savedAt: now }))
  } catch {
    // Blocked storage: answers live in memory until the page closes.
  }
}

export function clearDraft(storage) {
  try {
    storage?.removeItem(DRAFT_KEY)
  } catch {
    // Nothing to clear.
  }
}

/** True when the draft can be saved as a finished profile (a valid name and valid optional answers). */
export function isDraftComplete(draft) {
  return Boolean(draft?.form) && Object.keys(validateProfileForm(draft.form)).length === 0
}
