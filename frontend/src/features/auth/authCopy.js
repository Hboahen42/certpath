// Sign-in screen subtitles. Same tone rules as greetingLines.js: playful, never mean, no emoji.
export const SIGN_IN_LINES = [
  'Your semester called. It wants a plan.',
  'Welcome back. Your calendar kept your seat warm.',
  'Good to see you. Let\'s pick up where you left off.',
  'Back for more planning? Respect.',
]

export function pickSignInLine(random = Math.random) {
  const index = Math.min(SIGN_IN_LINES.length - 1, Math.floor(random() * SIGN_IN_LINES.length))
  return SIGN_IN_LINES[Math.max(0, index)]
}
