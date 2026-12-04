import { Loader2, MessageCircle } from 'lucide-react'
import Sheet from '../ui/Sheet'
import ChatPanel from './ChatPanel'
import { useMediaQuery } from '../../hooks/useMediaQuery'

const DESKTOP_QUERY = '(min-width: 1024px)'
const TITLE_ID = 'certification-chat-title'

/**
 * The certification chat (PRP ai-certs-5): a floating "Ask AI" button that opens
 *   - on large screens: a chat window docked bottom-right, non-modal, so the cards stay usable (and the 3-per-row
 *     grid keeps its width; a permanent side panel would have squeezed it);
 *   - on phones and tablets: a Sheet.
 * The conversation lives in the page (useCertificationChat), so closing and reopening keeps it.
 */
export default function CertificationChat({ chat, isOpen, onOpen, onClose, providerName, cards, onOpenSettings }) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const panel = (
    <ChatPanel
      chat={chat}
      providerName={providerName}
      cards={cards}
      titleId={TITLE_ID}
      inSheet={!isDesktop}
      onClose={onClose}
      onOpenSettings={onOpenSettings}
    />
  )

  return (
    <>
      {!(isDesktop && isOpen) && (
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          className="pressable fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-3 text-footnote font-semibold text-white shadow-lg hover:brightness-110 md:bottom-6 md:right-6"
        >
          {chat.isSending
            ? <Loader2 size={18} className="animate-spin" aria-hidden="true" />
            : <MessageCircle size={18} aria-hidden="true" />}
          Ask AI
        </button>
      )}

      {isDesktop ? (
        isOpen && (
          <section
            role="dialog"
            aria-modal="false"
            aria-labelledby={TITLE_ID}
            onKeyDown={event => { if (event.key === 'Escape') onClose() }}
            className="fixed bottom-6 right-6 z-40 flex h-[min(40rem,calc(100dvh-7rem))] w-[26rem] flex-col rounded-card border border-line bg-elevated p-4 shadow-xl animate-fade-in"
          >
            {panel}
          </section>
        )
      ) : (
        <Sheet isOpen={isOpen} onClose={onClose} labelledBy={TITLE_ID}>
          {panel}
        </Sheet>
      )}
    </>
  )
}
