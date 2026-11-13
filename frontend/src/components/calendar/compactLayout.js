// Every text line in a narrow (compact) calendar block is this tall, in px.
export const COMPACT_LINE_HEIGHT = 14
// Top + bottom padding of a compact block (py-1), in px.
const COMPACT_PADDING_Y = 8
// "CS 480-FX2" wraps to at most three lines in a narrow column: "CS / 480- / FX2".
const MAX_LABEL_LINES = 3

/**
 * Splits the lines that fit in a narrow calendar block between its parts, in priority order:
 *   label    the course code, up to 3 lines (always at least 1, even if the block is tiny)
 *   time     1 line, once the block has room for 2 lines
 *   location 1 line, only when the label and time already have their full share
 * A label that gets fewer lines than it needs is cut off with an ellipsis ("CS 49…").
 */
export function compactLineBudget(blockHeight, hasLocation) {
  const lines = Math.max(1, Math.floor((blockHeight - COMPACT_PADDING_Y) / COMPACT_LINE_HEIGHT))
  const timeLines = lines >= 2 ? 1 : 0
  const labelLines = Math.min(MAX_LABEL_LINES, lines - timeLines)
  const locationLines = hasLocation && lines - labelLines - timeLines >= 1 ? 1 : 0
  return { labelLines, timeLines, locationLines }
}
