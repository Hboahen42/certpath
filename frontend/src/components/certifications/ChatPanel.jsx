import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ExternalLink, RotateCcw, Sparkles, X } from 'lucide-react'
import { KEY_PROBLEM_KINDS } from '../../features/certifications/aiErrors'
import {
  MAX_MESSAGE_CHARS,
  canSend,
  chatErrorMessage,
  plainReply,
  sourceLabel,
  suggestionChips,
} from '../../features/certifications/chat'

function Message({ message }) {
  if (message.role === 'user') {
    return (
      <li className="ml-auto max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-accent px-3.5 py-2 text-footnote text-white">
        <span className="sr-only">You: </span>
        {message.content}
      </li>
    )
  }
  return (
    <li className="max-w-[92%]">
      {/* Model output is untrusted: rendered as plain text (React escapes it), never as HTML or Markdown. */}
      <div className="whitespace-pre-wrap break-words rounded-2xl rounded-bl-md bg-fill px-3.5 py-2.5 text-footnote leading-relaxed text-ink">
        <span className="sr-only">AI: </span>
        {plainReply(message.content)}
      </div>
      {message.sources?.length > 0 && (
        <ul aria-label="Sources" className="mt-1.5 flex flex-wrap gap-1.5">
          {message.sources.map(source => (
            <li key={source.url}>
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                title={source.url}
                className="inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-caption font-medium text-accent hover:bg-accent-soft"
              >
                <ExternalLink size={11} aria-hidden="true" className="shrink-0" />
                <span className="truncate">{sourceLabel(source)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

function Typing() {
  return (
    <li role="status" aria-label="The AI is writing an answer" className="flex w-fit items-center gap-1 rounded-2xl rounded-bl-md bg-fill px-3.5 py-3">
      {[0, 150, 300].map(delay => (
        <span key={delay} aria-hidden="true" className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-muted" style={{ animationDelay: `${delay}ms` }} />
      ))}
    </li>
  )
}

/**
 * The chat itself: header, conversation, starter chips, input and the cost/accuracy note.
 *   chat            from useCertificationChat()
 *   inSheet         true inside the phone Sheet (fixed height, no autofocus so the keyboard doesn't pop up)
 */
export default function ChatPanel({ chat, providerName, cards, titleId, inSheet, onClose, onOpenSettings }) {
  const { messages, isSending, error, send, retry, clear } = chat
  const [text, setText] = useState('')
  const logRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!inSheet) inputRef.current?.focus()
  }, [inSheet])

  // Keep the newest message in view.
  useEffect(() => {
    const log = logRef.current
    if (log) log.scrollTop = log.scrollHeight
  }, [messages.length, isSending, error])

  const submit = (event) => {
    event?.preventDefault()
    if (send(text)) setText('')
  }
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
  }

  return (
    <div className={`flex min-h-0 flex-col ${inSheet ? 'h-[72dvh]' : 'h-full'}`}>
      <header className="flex shrink-0 items-center gap-3 border-b border-line pb-3">
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-violet-500 text-white">
          <Sparkles size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-headline text-ink">Ask about certifications</h2>
          <p className="text-caption text-ink-muted">{providerName} · your key</p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => { clear(); inputRef.current?.focus() }}
            aria-label="Start a new chat"
            title="New chat"
            className="pressable flex h-9 w-9 items-center justify-center rounded-full text-ink-muted hover:bg-fill hover:text-ink"
          >
            <RotateCcw size={17} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close chat"
          className="pressable flex h-9 w-9 items-center justify-center rounded-full text-ink-muted hover:bg-fill hover:text-ink"
        >
          <X size={19} aria-hidden="true" />
        </button>
      </header>

      <div ref={logRef} className="scrollbar-none min-h-0 flex-1 overflow-y-auto py-4">
        {messages.length === 0 && (
          <div className="space-y-3">
            <p className="text-footnote text-ink-soft">
              Ask anything about the certifications CertPath suggested: what an exam covers, which one to start with, or
              how your classes help. Answers can look things up on the web.
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestionChips(cards).map(chip => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => send(chip)}
                  disabled={isSending}
                  className="pressable rounded-full border border-accent/30 bg-accent-soft px-3 py-1.5 text-left text-footnote font-medium text-accent hover:brightness-95 disabled:opacity-60"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        )}

        <ul role="log" aria-live="polite" aria-label="Conversation" className="space-y-3">
          {messages.map(message => <Message key={message.id} message={message} />)}
          {isSending && <Typing />}
        </ul>

        {error && (
          <div role="alert" className="mt-3 rounded-row border border-danger/30 bg-danger-soft px-3 py-2.5 text-footnote text-danger">
            <p>{chatErrorMessage(error)}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {messages.at(-1)?.role === 'user' && (
                <button type="button" onClick={retry} className="rounded-full bg-surface px-3 py-1 text-caption font-semibold text-ink hover:bg-fill">
                  Try again
                </button>
              )}
              {KEY_PROBLEM_KINDS.has(error.kind) && (
                <button type="button" onClick={onOpenSettings} className="rounded-full bg-surface px-3 py-1 text-caption font-semibold text-ink hover:bg-fill">
                  Open AI settings
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <form onSubmit={submit} className="shrink-0 border-t border-line pt-3">
        <div className="flex items-end gap-2 rounded-2xl border border-line-strong bg-surface py-1.5 pl-3.5 pr-1.5 focus-within:border-accent">
          <label htmlFor={`${titleId}-input`} className="sr-only">Your question</label>
          <textarea
            id={`${titleId}-input`}
            ref={inputRef}
            rows={1}
            value={text}
            maxLength={MAX_MESSAGE_CHARS}
            onChange={event => setText(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about a certification…"
            className="field-sizing-content max-h-32 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-footnote text-ink outline-none placeholder:text-ink-faint"
          />
          <button
            type="submit"
            disabled={!canSend(text, isSending)}
            aria-label="Send"
            className="pressable flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-white disabled:opacity-40"
          >
            <ArrowUp size={17} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 text-caption text-ink-muted">
          Answers use your {providerName} key. AI can be wrong; check the official exam page.
        </p>
      </form>
    </div>
  )
}
