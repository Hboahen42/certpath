export const DEFAULT_API_URL = 'http://localhost:8000'

/**
 * The CertPath backend's base URL from Vite's env object (VITE_API_URL), without a trailing slash.
 * Defaults to the local backend so `npm run dev` works without extra setup; a malformed value fails loudly.
 */
export function readApiBaseUrl(env) {
  const raw = typeof env?.VITE_API_URL === 'string' ? env.VITE_API_URL.trim() : ''
  const url = (raw || DEFAULT_API_URL).replace(/\/+$/, '')
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    throw new Error(`VITE_API_URL is not a valid URL: "${raw}". See frontend/.env.example.`)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`VITE_API_URL must start with http:// or https://: "${raw}".`)
  }
  return url
}
