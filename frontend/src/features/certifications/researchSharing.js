/*
 * Wording for the shared-research opt-in (AI settings switch and the one-time card on Certifications).
 * Kept here so both places say exactly the same thing.
 */

export const SHARING_TITLE = 'Shared course research'

/** What turning it on does. */
export const SHARING_ON_POINTS = [
  'With sharing on, CertPath checks for recent recommendations for the same SEMO catalog course before running a new AI search.',
  'It can reuse another student’s results instead of repeating the search. Your opt-in also lets your research help others and reduce duplicate API costs.',
]

/** What is and isn't shared. */
export const SHARING_PRIVACY_POINTS = [
  "Only research for SEMO catalog courses goes into the pool: course code and title, certification matches, explanations, and sources. Other students can reuse those results for the same course.",
  "We never share your name, email, personal schedule, manually added courses, API key, chat messages, or who requested the research.",
  'Recommendations are AI-generated, not official. Results are rechecked every 180 days. Choosing "Look up again" uses your API key for a fresh search.',
]

/** What turning it off (or never turning it on) means. */
export const SHARING_OFF_TEXT = "With sharing off, CertPath won't check or add to the shared pool. "
  + 'It will research your courses with your API key, and those results stay private to you.'

/** Note for someone switching off after using the pool. */
export const SHARING_OFF_EXISTING_TEXT = 'Results already reused from the shared pool stay in your recommendations until '
  + 'you choose "Look up again"; that runs a fresh search with your API key.'

/** One line describing the current choice. */
export function sharingSummary(value) {
  if (value === true) return 'On: CertPath can reuse shared research and add your SEMO course results to the pool.'
  if (value === false) return "Off: CertPath won't use or add to shared research; searches use your API key."
  return "Not shared yet: CertPath won't use or add to the pool until you opt in."
}
