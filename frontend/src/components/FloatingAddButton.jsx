import { Plus } from 'lucide-react'

/** One tap opens Add class. Focus returns here when the sheet closes. */
export default function FloatingAddButton({ onAddClass }) {
  return (
    <button
      type="button"
      onClick={onAddClass}
      aria-label="Add class"
      title="Add class"
      className="pressable fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-ink text-on-ink shadow-lg hover:bg-ink-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:bottom-8 md:right-8"
    >
      <Plus size={26} strokeWidth={2.2} aria-hidden="true" />
    </button>
  )
}
