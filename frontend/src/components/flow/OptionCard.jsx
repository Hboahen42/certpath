import { Check } from 'lucide-react'

/**
 * Big tappable choice card (a native radio underneath, so arrow keys and screen readers work).
 * Selected cards invert to ink, like iOS onboarding pickers.
 */
export default function OptionCard({ name, value, checked, onSelect, label, hint, icon: Icon }) {
  return (
    <label
      className={`group flex cursor-pointer items-center gap-4 rounded-[1.125rem] border px-4 py-3.5 transition-colors duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
        checked ? 'border-ink bg-ink text-on-ink' : 'border-line bg-surface text-ink hover:border-line-strong'
      }`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onSelect(value)}
        className="sr-only"
      />
      {Icon && (
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${checked ? 'bg-on-ink/15' : 'bg-fill'}`}>
          <Icon size={21} strokeWidth={1.9} aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[1.0625rem] font-semibold leading-snug">{label}</span>
        {hint && <span className={`mt-0.5 block text-footnote ${checked ? 'text-on-ink/75' : 'text-ink-muted'}`}>{hint}</span>}
      </span>
      <span
        aria-hidden="true"
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${checked ? 'border-on-ink bg-on-ink text-ink' : 'border-line-strong'}`}
      >
        {checked && <Check size={14} strokeWidth={3} />}
      </span>
    </label>
  )
}
