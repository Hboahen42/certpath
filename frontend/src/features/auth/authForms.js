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

/** Shown under every new-password field, so the hint and the rule below always agree. */
export const PASSWORD_RULE_HINT =
  `At least ${MIN_PASSWORD_LENGTH} characters, with uppercase and lowercase letters, a number and a symbol (like ! or #).`

// The same character groups Supabase Auth checks for password_requirements = "lower_upper_letters_digits_symbols"
// (supabase/config.toml), so the app never accepts a password the server then rejects as weak. Letters with accents
// and symbols outside this list (é, €) are allowed in a password but don't count toward a group.
export const PASSWORD_SYMBOLS = '!@#$%^&*()_+-=[]{};\'\\:"|<>?,./`~'
const PASSWORD_KINDS = [
  { label: 'an uppercase letter', test: value => /[A-Z]/.test(value) },
  { label: 'a lowercase letter', test: value => /[a-z]/.test(value) },
  { label: 'a number', test: value => /[0-9]/.test(value) },
  { label: 'a symbol (like ! or #)', test: value => [...value].some(char => PASSWORD_SYMBOLS.includes(char)) },
]

/** Which kinds of character a new password still needs, in the order of PASSWORD_KINDS (empty = all there). */
export function missingPasswordKinds(password) {
  const value = typeof password === 'string' ? password : ''
  return PASSWORD_KINDS.filter(kind => !kind.test(value)).map(kind => kind.label)
}

const joinKinds = kinds => (kinds.length < 2 ? kinds.join('') : `${kinds.slice(0, -1).join(', ')} and ${kinds.at(-1)}`)

// New passwords only (sign-up, reset, change). Sign-in never checks these rules, so older passwords still work.
function newPasswordError(password) {
  const value = typeof password === 'string' ? password : ''
  if (!value) return 'Choose a password.'
  if (!value.trim()) return "A password can't be only spaces."
  if (value.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  if (new TextEncoder().encode(value).length > MAX_PASSWORD_BYTES) return 'That password is too long.'
  const missing = missingPasswordKinds(value)
  if (missing.length > 0) return `Add ${joinKinds(missing)}.`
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
