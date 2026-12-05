import { supabase } from '../lib/supabaseClient'
import { getProvider } from '../features/auth/authProviders'
import { normalizeEmail, normalizeName } from '../features/auth/authForms'

/*
 * Thin wrappers over supabase.auth. Every function resolves to { data, error } and never throws for
 * expected failures; turn `error` into text with mapAuthError(). Never log passwords or tokens.
 */

const origin = () => window.location.origin
export const CALLBACK_PATH = '/auth/callback'
export const UPDATE_PASSWORD_PATH = '/update-password'

const safely = async (run) => {
  try {
    return await run()
  } catch (error) {
    // Network failures can surface as thrown TypeErrors.
    return { data: null, error }
  }
}

/** Creates an account. With email confirmation on, `data.session` is null until the link is clicked. */
export function signUp({ email, password, firstName }) {
  return safely(() => supabase.auth.signUp({
    email: normalizeEmail(email),
    password,
    options: {
      data: { first_name: normalizeName(firstName) },
      emailRedirectTo: `${origin()}${CALLBACK_PATH}`,
    },
  }))
}

/** Sends the sign-up confirmation email again. */
export function resendSignupEmail(email) {
  return safely(() => supabase.auth.resend({
    type: 'signup',
    email: normalizeEmail(email),
    options: { emailRedirectTo: `${origin()}${CALLBACK_PATH}` },
  }))
}

export function signInWithPassword({ email, password }) {
  return safely(() => supabase.auth.signInWithPassword({ email: normalizeEmail(email), password }))
}

/** Leaves the site for Google; they send the student back to /auth/callback. */
export function signInWithProvider(providerId) {
  const provider = getProvider(providerId)
  if (!provider) return Promise.resolve({ data: null, error: { code: 'oauth_provider_not_supported' } })
  return safely(() => supabase.auth.signInWithOAuth({
    provider: provider.id,
    options: {
      redirectTo: `${origin()}${CALLBACK_PATH}`,
    },
  }))
}

export function signOut() {
  return safely(() => supabase.auth.signOut())
}

/** Forgets the session on this device only, without calling the server (used after the account was deleted). */
export function signOutLocally() {
  return safely(() => supabase.auth.signOut({ scope: 'local' }))
}

export function requestPasswordReset(email) {
  return safely(() => supabase.auth.resetPasswordForEmail(normalizeEmail(email), {
    redirectTo: `${origin()}${UPDATE_PASSWORD_PATH}`,
  }))
}

export function updatePassword(password) {
  return safely(() => supabase.auth.updateUser({ password }))
}

/** Resolves once supabase-js has finished reading the URL (callback code) and storage. */
export function getSession() {
  return safely(() => supabase.auth.getSession())
}

/** Subscribes to auth events; returns an unsubscribe function. Don't call Supabase inside `callback`. */
export function onAuthChange(callback) {
  const { data } = supabase.auth.onAuthStateChange(callback)
  return () => data.subscription.unsubscribe()
}
