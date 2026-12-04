/*
 * Wording for the shared-research opt-in (AI settings switch and the one-time card on Certifications).
 * Kept here so both places say exactly the same thing.
 */

export const SHARING_TITLE = 'Shared course results'

/** What turning it on does. */
export const SHARING_ON_POINTS = [
  'Courses another student already looked up show up right away and cost you nothing.',
  'Your lookups are added to the pool to save other students money too.',
]

/** What is and isn't shared. */
export const SHARING_PRIVACY_POINTS = [
  "Only courses from SEMO's catalog are shared: the course code, its official title, and the certifications the AI matched (with the reasons and sources).",
  "Never shared: your name, email, schedule, courses you typed in yourself, your API key, your chat, or who looked a course up.",
  'Shared results are AI-generated, like your own, and are checked again after 180 days. "Look up again" always uses your own key.',
]

/** What turning it off (or never turning it on) means. */
export const SHARING_OFF_TEXT = "Your lookups won't be added to the shared pool, and you won't get results from it. "
  + 'Every course is looked up new with your own key, and the results are shown only to you.'

/** Note for someone switching off after using the pool. */
export const SHARING_OFF_EXISTING_TEXT = 'Results you already got from the pool stay on your cards until you press '
  + '"Look up again", which researches every course with your key.'

/** One line describing the current choice. */
export function sharingSummary(value) {
  if (value === true) return 'On: using and adding to shared results for catalog courses.'
  if (value === false) return 'Off: every course is looked up with your own key, just for you.'
  return "Off until you choose: every course is looked up with your own key, just for you."
}
