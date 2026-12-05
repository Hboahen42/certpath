/**
 * One card on the Settings page. `id` is the anchor (/settings#ai) and the heading can take focus, so a link
 * straight to a section lands keyboard and screen-reader users on its title.
 */
export default function SettingsSection({ id, title, description, icon: Icon, tone = 'default', children }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`rounded-card border bg-surface p-4 shadow-sm sm:p-6 ${tone === 'danger' ? 'border-danger/30' : 'border-line'}`}
    >
      <div className="mb-4 flex items-start gap-3">
        {Icon && (
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-row ${
            tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-accent'
          }`}
          >
            <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <h2 id={`${id}-title`} tabIndex={-1} className="text-headline text-ink outline-none">{title}</h2>
          {description && <p className="mt-0.5 text-footnote text-ink-muted">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}
