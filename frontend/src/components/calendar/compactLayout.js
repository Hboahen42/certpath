// Every text line in a narrow (compact) calendar block is this tall, in px.
export const COMPACT_LINE_HEIGHT = 12
// Top + bottom padding of a compact block (py-1), in px.
const COMPACT_PADDING_Y = 8
// "CS 480-FX2" wraps to at most three lines in a narrow column: "CS / 480- / FX2".
const MAX_LABEL_LINES = 3

/**
 * Splits the lines that fit in a narrow calendar block between its parts, in priority order:
 *   label    the course code, up to 3 lines (always at least 1, even if the block is tiny)
 *   location 1 line when the block has room after the label
 *   time     1 line only after the label and location fit
 * A label that gets fewer lines than it needs is cut off with an ellipsis ("CS 49…").
 */
export function compactLineBudget(blockHeight, hasTime, hasLocation) {
  const lines = Math.max(1, Math.floor((blockHeight - COMPACT_PADDING_Y) / COMPACT_LINE_HEIGHT))
  const locationLines = hasLocation && lines > 1 ? 1 : 0
  const timeLines = hasTime && lines >= MAX_LABEL_LINES + locationLines + 1 ? 1 : 0
  const labelLines = Math.min(MAX_LABEL_LINES, Math.max(1, lines - timeLines - locationLines))
  return { labelLines, timeLines, locationLines }
}

/** Time and location share the remaining lines after a one-line course label, prioritizing location. */
export function regularLineBudget(blockHeight, hasTime, hasLocation) {
  const availableLines = Math.max(0, Math.floor((blockHeight - 8 - 14) / 12))
  const locationLines = hasLocation && availableLines > 0 ? 1 : 0
  const timeLines = hasTime && availableLines > locationLines ? 1 : 0
  return { timeLines, locationLines }
}
