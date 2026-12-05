// Shared classes for the iOS-style grouped lists in the Add class form and Course Details.
export const GROUP = 'divide-y divide-line overflow-hidden rounded-card border border-line bg-surface'
export const ROW = 'flex min-h-12 items-center gap-3 px-4 py-2 transition-colors focus-within:bg-accent-soft/40'
export const ROW_LABEL = 'w-24 shrink-0 text-body text-ink'
export const ROW_INPUT = 'min-w-0 flex-1 bg-transparent py-1 text-right text-base text-ink outline-none placeholder:text-ink-faint md:text-body'
// Native time inputs ignore text-align, so size them to their content and push them right instead.
export const ROW_TIME_INPUT = 'ml-auto w-36 flex-none bg-transparent py-1 text-right text-base text-ink outline-none md:text-body'
export const ROW_DATE_INPUT = 'ml-auto w-40 flex-none bg-transparent py-1 text-right text-base text-ink outline-none md:text-body'
export const FIELD_ERROR = 'px-1 text-footnote text-danger'
// Left-aligned text input for sign-in / onboarding rows (names, emails, passwords read better left-aligned).
export const ROW_INPUT_START = 'min-w-0 flex-1 bg-transparent py-1 text-base text-ink outline-none placeholder:text-ink-faint md:text-body'
// Tappable choice row (radio) inside a GROUP.
// relative: choice rows hold a visually hidden radio; it must stay inside the row, or it can make the whole page
// scrollable and focusing it jumps the page.
export const CHOICE_ROW = 'relative flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors hover:bg-fill has-[:focus-visible]:bg-accent-soft/40'
