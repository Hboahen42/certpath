import { readApiBaseUrl } from './apiConfig'

// Kept apart from apiConfig.js: `import.meta.env` only exists under Vite, so tests import the pure reader instead.
export const API_BASE_URL = readApiBaseUrl(import.meta.env)
