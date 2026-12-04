import { aiErrorMessage } from './aiErrors'

/*
 * Pure helpers for the certification chat (components/certifications/CertificationChat.jsx).
 * Messages: { id, role: 'user' | 'assistant', content, sources?: [{ url, title }] }.
 */

export const MAX_SENT_TURNS = 12 // the backend keeps the last 12 too; sending more only costs bandwidth
export const MAX_MESSAGE_CHARS = 4000
export const MAX_SOURCES = 6

/** The conversation as the backend expects it: the last 12 turns, role + content only. */
export function toApiTurns(messages) {
  return (messages ?? [])
    .filter(message => (message?.role === 'user' || message?.role === 'assistant') && message.content?.trim())
    .slice(-MAX_SENT_TURNS)
    .map(({ role, content }) => ({ role, content }))
}

/** Starter questions shown in an empty chat. */
export function suggestionChips(cards) {
  const chips = ['Which certification should I start with?']
  if (cards?.[0]?.name) chips.push(`What's on the ${cards[0].name} exam?`)
  return chips
}

/** The question "Ask about this" on a card sends. */
export function askAboutText(card) {
  return `Tell me about ${card.name} and how my courses prepare me for it.`
}

/** Whether `text` can be sent now. */
export function canSend(text, isSending) {
  const trimmed = (text ?? '').trim()
  return !isSending && trimmed.length > 0 && trimmed.length <= MAX_MESSAGE_CHARS
}

/**
 * The AI is asked for plain text, but models sometimes still write Markdown. Replies are shown as plain text (never
 * HTML), so drop the symbols that would otherwise show up literally: **bold**, __bold__, # headings, "* " bullets.
 */
export function plainReply(text) {
  return (text ?? '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/^([ \t]*)[*•][ \t]+/gm, '$1- ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Sources that are safe to link: http(s) only, no duplicates, at most 6. */
export function safeSources(sources) {
  const seen = new Set()
  const safe = []
  for (const source of sources ?? []) {
    const url = typeof source?.url === 'string' ? source.url : ''
    if (!/^https?:\/\//i.test(url) || seen.has(url)) continue
    seen.add(url)
    safe.push({ url, title: typeof source.title === 'string' ? source.title : '' })
    if (safe.length === MAX_SOURCES) break
  }
  return safe
}

/** A short chip label for a source: its title, else its site name ("comptia.org"). */
export function sourceLabel(source) {
  const title = source?.title?.trim()
  if (title) return title.length > 40 ? `${title.slice(0, 39).trimEnd()}…` : title
  try {
    return new URL(source.url).hostname.replace(/^www\./, '')
  } catch {
    return 'Source'
  }
}

const CHAT_MESSAGES = {
  refused: "The AI didn't answer that one. Try asking another way.",
  bad_output: "The AI's answer came back empty. Try again.",
  invalid_request: "That message couldn't be sent. Make it shorter and try again.",
  no_key: 'Add your Claude or ChatGPT key in AI settings to use the chat.',
}

/** Friendly text for a chat error ({ kind }). */
export function chatErrorMessage(error) {
  return CHAT_MESSAGES[error?.kind] ?? aiErrorMessage(error)
}
