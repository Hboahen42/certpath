import { useCallback, useEffect, useRef, useState } from 'react'
import { sendChat } from '../services/aiService'
import { canSend, safeSources, toApiTurns } from '../features/certifications/chat'

const FOCUS_SLUG = /^[a-z0-9-]{1,80}$/

let nextId = 0
const newId = () => `chat-${(nextId += 1)}`

/**
 * The certification chat's conversation, kept only in memory (it's gone after leaving the page; nothing is saved).
 *   messages   [{ id, role, content, sources }]
 *   isSending  waiting for an answer
 *   error      { kind } when the last question failed (the question stays, so retry() can send it again)
 *   send(text, focusSlug?)  ask a question; focusSlug = the certification it's about ("Ask about this")
 *   retry()    send the last question again
 *   clear()    start a new conversation
 */
export function useCertificationChat() {
  const [messages, setMessages] = useState([])
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState(null)
  const messagesRef = useRef(messages)
  const sendingRef = useRef(false)
  const focusRef = useRef(null)
  const conversationRef = useRef(0) // bumps on clear(), so an answer to a cleared conversation is dropped
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const update = useCallback((next) => {
    messagesRef.current = next
    setMessages(next)
  }, [])

  const ask = useCallback(async (conversation) => {
    const id = conversationRef.current
    sendingRef.current = true
    setIsSending(true)
    setError(null)
    const { data, error: failure } = await sendChat(toApiTurns(conversation), focusRef.current)
    if (!mountedRef.current || id !== conversationRef.current) return
    sendingRef.current = false
    setIsSending(false)
    if (failure || typeof data?.reply !== 'string') {
      setError(failure ?? { kind: 'bad_output' })
      return
    }
    update([...messagesRef.current, { id: newId(), role: 'assistant', content: data.reply, sources: safeSources(data.sources) }])
  }, [update])

  const send = useCallback((text, focusSlug = null) => {
    if (!canSend(text, sendingRef.current)) return false
    focusRef.current = FOCUS_SLUG.test(focusSlug ?? '') ? focusSlug : null
    const conversation = [...messagesRef.current, { id: newId(), role: 'user', content: text.trim() }]
    update(conversation)
    ask(conversation)
    return true
  }, [ask, update])

  const retry = useCallback(() => {
    const conversation = messagesRef.current
    if (sendingRef.current || conversation.at(-1)?.role !== 'user') return
    ask(conversation)
  }, [ask])

  const clear = useCallback(() => {
    conversationRef.current += 1
    sendingRef.current = false
    focusRef.current = null
    setIsSending(false)
    setError(null)
    update([])
  }, [update])

  return { messages, isSending, error, send, retry, clear }
}
