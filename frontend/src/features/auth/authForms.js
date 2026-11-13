/*
 * Validation for the sign-in, sign-up and password screens. Returns { field: message } (empty = valid).
 * The server checks again; this is for fast, clear feedback.
 */
export const MIN_PASSWORD_LENGTH = 8
// bcrypt (used by Supabase Auth) ignores bytes past 72.
export const MAX_PASSWORD_BYTES = 72
export const MAX_FIRST_NAME_LENGTH = 40

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const normalizeEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '')
export const normalizeName = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '')

function emailError(email) {
  const value = normalizeEmail(email)
  if (!value) return 'Enter your email.'
  if (value.length > 254 || !EMAIL_PATTERN.test(value)) return 'Enter a valid email address.'
  return null
}

function newPasswordError(password) {
  const value = typeof password === 'string' ? password : ''
  if (!value) return 'Choose a password.'
  if (value.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  if (new TextEncoder().encode(value).length > MAX_PASSWORD_BYTES) return 'That password is too long.'
  if (!value.trim()) return "A password can't be only spaces."
  return null
}

export function firstNameError(firstName) {
  const value = normalizeName(firstName)
  if (!value) return 'Enter your first name.'
  if (value.length > MAX_FIRST_NAME_LENGTH) return `Keep it under ${MAX_FIRST_NAME_LENGTH + 1} characters.`
  return null
}

const compact = (errors) => Object.fromEntries(Object.entries(errors).filter(([, message]) => message))

/** The account step of Get started: the name was already collected by the questions. */
export function validateAccount({ email, password }) {
  return compact({
    email: emailError(email),
    password: newPasswordError(password),
  })
}

export function validateSignIn({ email, password }) {
  return compact({
    email: emailError(email),
    password: password ? null : 'Enter your password.',
  })
}

export function validateSignUp({ firstName, email, password }) {
  return compact({
    firstName: firstNameError(firstName),
    email: emailError(email),
    password: newPasswordError(password),
  })
}

export function validateEmailOnly({ email }) {
  return compact({ email: emailError(email) })
}

export function validateNewPassword({ password, confirmPassword }) {
  const passwordMessage = newPasswordError(password)
  return compact({
    password: passwordMessage,
    confirmPassword: !passwordMessage && password !== confirmPassword ? "Passwords don't match." : null,
  })
}

/** First key in `order` that has an error, so the screen can focus it. */
export function firstErrorField(errors, order) {
  return order.find(field => errors[field]) ?? null
}
