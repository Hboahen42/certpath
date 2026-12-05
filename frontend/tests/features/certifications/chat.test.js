import { describe, expect, it } from '@jest/globals'
import {
  MAX_MESSAGE_CHARS,
  MAX_SENT_TURNS,
  askAboutText,
  canSend,
  chatErrorMessage,
  plainReply,
  safeSources,
  sourceLabel,
  suggestionChips,
  toApiTurns,
} from '../../../src/features/certifications/chat'

const turn = (role, content, extra = {}) => ({ id: content, role, content, ...extra })

describe('toApiTurns', () => {
  it('sends role and content only', () => {
    const sources = [{ url: 'https://a.example', title: 'A' }]
    expect(toApiTurns([turn('user', 'Hi'), turn('assistant', 'Hello', { sources })]))
      .toEqual([{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hello' }])
  })

  it('keeps only the last 12 turns (edge)', () => {
    const many = Array.from({ length: 20 }, (_, i) => turn(i % 2 ? 'assistant' : 'user', `m${i}`))
    const sent = toApiTurns(many)
    expect(sent).toHaveLength(MAX_SENT_TURNS)
    expect(sent.at(-1).content).toBe('m19')
  })

  it('drops empty or malformed turns (failure)', () => {
    expect(toApiTurns([turn('user', '  '), { role: 'system', content: 'x' }, null, turn('user', 'ok')]))
      .toEqual([{ role: 'user', content: 'ok' }])
    expect(toApiTurns(undefined)).toEqual([])
  })
})

describe('chips and questions', () => {
  it('suggests the top certification', () => {
    expect(suggestionChips([{ name: 'CompTIA Security+' }])).toEqual([
      'Which certification should I start with?',
      "What's on the CompTIA Security+ exam?",
    ])
    expect(askAboutText({ name: 'CompTIA Network+' }))
      .toBe('Tell me about CompTIA Network+ and how my courses prepare me for it.')
  })

  it('has a general chip when there are no cards (edge)', () => {
    expect(suggestionChips([])).toEqual(['Which certification should I start with?'])
  })
})

describe('canSend', () => {
  it('accepts a normal question', () => expect(canSend('How long is the exam?', false)).toBe(true))
  it('rejects while sending, blank or too long (failure)', () => {
    expect(canSend('Hi', true)).toBe(false)
    expect(canSend('   ', false)).toBe(false)
    expect(canSend('x'.repeat(MAX_MESSAGE_CHARS + 1), false)).toBe(false)
    expect(canSend('x'.repeat(MAX_MESSAGE_CHARS), false)).toBe(true)
  })
})

describe('plainReply', () => {
  it('removes Markdown symbols that would show literally', () => {
    expect(plainReply('## Plan\n**Security+** first.\n* study\n* practice'))
      .toBe('Plan\nSecurity+ first.\n- study\n- practice')
  })

  it('keeps ordinary text, dashes and maths (edge)', () => {
    expect(plainReply('- 90 questions\n2 * 3 = 6\n\n\n\nDone')).toBe('- 90 questions\n2 * 3 = 6\n\nDone')
    expect(plainReply(null)).toBe('')
  })
})

describe('sources', () => {
  it('keeps safe http(s) links, deduplicated, at most 6', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ url: `https://s${i}.example`, title: '' }))
    expect(safeSources([many[0], ...many])).toHaveLength(6)
  })

  it('drops unsafe or malformed links (failure)', () => {
    expect(safeSources([{ url: 'javascript:alert(1)' }, { url: 'data:text/html,x' }, { title: 'no url' }, null]))
      .toEqual([])
  })

  it('labels a source by title or site name', () => {
    expect(sourceLabel({ url: 'https://www.comptia.org/x', title: '' })).toBe('comptia.org')
    const long = sourceLabel({ url: 'https://a.example', title: 'CompTIA Security+ exam objectives and more details' })
    expect(long.length).toBeLessThanOrEqual(40)
    expect(long.endsWith('…')).toBe(true)
    expect(sourceLabel({ url: 'not a url', title: '' })).toBe('Source')
  })
})

describe('chatErrorMessage', () => {
  it('has chat-specific text and falls back to the shared messages', () => {
    expect(chatErrorMessage({ kind: 'refused' })).toMatch(/another way/)
    expect(chatErrorMessage({ kind: 'invalid_key' })).toMatch(/key didn't work/)
    expect(chatErrorMessage(null)).toMatch(/Something went wrong/)
  })
})
