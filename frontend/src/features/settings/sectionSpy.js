/*
 * Which Settings section the student is reading, for highlighting it in the section list.
 *
 *   sections   [{ id, top }] in page order; `top` = distance from the top of the scroll area's visible box to the
 *              section's top (negative once it has scrolled past)
 *   scroll     { scrollTop, clientHeight, scrollHeight } of the scroll area
 *   threshold  how far below the top of the visible box a section may start and still count as current
 *
 * The current section is the last one whose top has reached the threshold line. At the very bottom the last
 * section counts (short last sections can never reach the top), unless the student just picked a section from the
 * list (`picked`), which then stays highlighted.
 */
export const SECTION_THRESHOLD_PX = 96

export function pickActiveSection(sections, scroll, { threshold = SECTION_THRESHOLD_PX, picked = null } = {}) {
  if (!Array.isArray(sections) || sections.length === 0) return null
  const atBottom = scroll && scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 2 && scroll.scrollTop > 0
  if (atBottom) {
    return picked && sections.some(section => section.id === picked) ? picked : sections[sections.length - 1].id
  }
  let active = sections[0].id
  for (const section of sections) {
    if (section.top <= threshold) active = section.id
    else break
  }
  return active
}
