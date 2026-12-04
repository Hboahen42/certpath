import { useState } from 'react'
import {
  Award,
  CalendarDays,
  Check,
  ChevronDown,
  Cloud,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  Info,
  Laptop,
  Layers,
  Loader2,
  MessageCircle,
  Network,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import { cardSubtitle } from '../../features/certifications/buildCertificationCards'
import { formatCourseCode } from '../../features/schedule/courseModel'

// Generic icons for the certification's field (not company logos; those need each company's permission).
const FIELD_ICONS = {
  cybersecurity: ShieldCheck, networking: Network, cloud: Cloud, it_support: Wrench, software: Code2, data: Database,
  other_computing: Cpu,
}
const FIELD_CHIP_ICONS = { ...FIELD_ICONS, software: Laptop }
const LEVEL_LABELS = { entry: 'Entry level', intermediate: 'Intermediate', advanced: 'Advanced' }

function Chip({ icon: Icon, children }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-2.5 py-1 text-caption font-medium text-ink-soft">
      <Icon size={14} aria-hidden="true" className="shrink-0" />
      {children}
    </span>
  )
}

/**
 * One recommended certification, styled after ref.png (field icon tile, level/field chips, course list in a box,
 * "Why" section, sources + Ask in the footer).
 *   card            from buildCertificationCards()
 *   onMarkTaken     (course) => Promise<string | null>  error text, or null when saved
 *   onUnmarkTaken   (code) => Promise<string | null>
 *   onAsk           (card) => void  opens the chat with a question about this certification
 * Everything shown came from AI research and is labelled "AI-suggested"; model text is rendered as plain text only.
 */
export default function CertificationCard({ card, onMarkTaken, onUnmarkTaken, onAsk }) {
  const [busyCode, setBusyCode] = useState(null)
  const [rowError, setRowError] = useState(null)
  const [showSources, setShowSources] = useState(false)
  const percent = Math.round((card.covered / card.total) * 100)
  const sourcesId = `sources-${card.slug}`
  const FieldIcon = FIELD_ICONS[card.field] ?? Award
  const FieldChipIcon = FIELD_CHIP_ICONS[card.field] ?? Award
  const fieldLabel = cardSubtitle({ field: card.field })
  const isStrong = card.strength === 'core'

  const run = async (code, action) => {
    setBusyCode(code)
    setRowError(null)
    const error = await action()
    setBusyCode(null)
    if (error) setRowError(error)
  }

  return (
    <article aria-labelledby={`cert-${card.slug}`} className="flex flex-col gap-5 rounded-card border border-line bg-surface p-5 shadow-sm">
      {/* Header: field icon, name + issuer + chips, match */}
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-violet-500 text-white shadow-sm"
        >
          <FieldIcon size={24} strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <h3 id={`cert-${card.slug}`} className="min-w-0 flex-1 text-headline font-bold leading-snug text-ink">{card.name}</h3>
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-caption font-semibold ${
                isStrong ? 'border-success/30 bg-success-soft text-success' : 'border-accent/30 bg-accent-soft text-accent'
              }`}
            >
              <Check size={13} strokeWidth={2.6} aria-hidden="true" />
              {isStrong ? 'Strong match' : 'Good match'}
            </span>
          </div>
          {card.issuer && <p className="mt-1 text-footnote text-ink-muted">Offered by {card.issuer}</p>}
          {(LEVEL_LABELS[card.level] || fieldLabel) && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {LEVEL_LABELS[card.level] && <Chip icon={Layers}>{LEVEL_LABELS[card.level]}</Chip>}
              {fieldLabel && <Chip icon={FieldChipIcon}>{fieldLabel}</Chip>}
            </div>
          )}
        </div>
      </div>

      {/* Progress */}
      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-body font-bold text-ink">
            {card.covered} of {card.total} related {card.total === 1 ? 'course' : 'courses'}
          </span>
          <span className="text-body tabular-nums text-ink-soft">{percent}%</span>
        </div>
        <div role="img" aria-label={`${card.covered} of ${card.total} related courses on your plan or completed`} className="h-2.5 rounded-full bg-fill">
          <div className="h-2.5 rounded-full bg-gradient-to-r from-accent to-violet-500 transition-[width] duration-500" style={{ width: `${percent}%` }} />
        </div>
      </div>

      {/* Courses */}
      <div>
        <ul aria-label={`Courses related to ${card.name}`} className="divide-y divide-line overflow-hidden rounded-row border border-line">
          {card.courses.map(course => {
            const code = formatCourseCode(course.code)
            const busy = busyCode === course.code
            const box = 'flex h-5 w-5 shrink-0 items-center justify-center rounded-md'
            return (
              <li
                key={course.code}
                className={`flex items-center gap-3 px-3 py-2.5 ${course.status === 'planned' ? 'bg-accent-soft' : ''}`}
              >
                {course.status === 'planned' && (
                  <span aria-hidden="true" className={`${box} bg-accent text-white`}>
                    <Check size={13} strokeWidth={3} />
                  </span>
                )}
                {course.status === 'taken' && (
                  <button
                    type="button"
                    onClick={() => run(course.code, () => onUnmarkTaken(course.code))}
                    disabled={busyCode !== null}
                    aria-label={`Mark ${code} as not taken`}
                    title="Mark as not taken"
                    className={`${box} bg-fill-strong text-ink-soft hover:brightness-95 disabled:opacity-60`}
                  >
                    {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Check size={13} strokeWidth={3} aria-hidden="true" />}
                  </button>
                )}
                {course.status === 'not_yet' && (
                  <button
                    type="button"
                    onClick={() => run(course.code, () => onMarkTaken(course))}
                    disabled={busyCode !== null}
                    aria-label={`Mark ${code} as taken`}
                    title="I've taken this"
                    className={`${box} border-2 border-line-strong hover:border-accent disabled:opacity-60`}
                  >
                    {busy && <Loader2 size={13} className="animate-spin text-accent" aria-hidden="true" />}
                  </button>
                )}

                {/* Smaller text that wraps, so the full code and name are always readable. */}
                <span className="min-w-0 flex-1 break-words text-footnote leading-snug">
                  <span className="whitespace-nowrap font-bold text-ink">{code}</span>
                  {course.title && <span className="ml-1.5 text-ink-soft">{course.title}</span>}
                </span>

                {course.status === 'planned' && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-caption font-semibold text-accent">
                    <CalendarDays size={13} aria-hidden="true" />
                    {course.semesterName ?? 'Planned'}
                  </span>
                )}
                {course.status === 'taken' && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-caption font-semibold text-success">
                    <Check size={13} strokeWidth={2.6} aria-hidden="true" />
                    Completed
                  </span>
                )}
                {course.status === 'not_yet' && (
                  <button
                    type="button"
                    onClick={() => run(course.code, () => onMarkTaken(course))}
                    disabled={busyCode !== null}
                    aria-label={`I've taken ${code}`}
                    className="pressable inline-flex shrink-0 items-center rounded-full bg-fill px-2 py-0.5 text-caption font-semibold text-ink-soft hover:bg-accent-soft hover:text-accent disabled:opacity-60"
                  >
                    I&apos;ve taken this
                  </button>
                )}
              </li>
            )
          })}
        </ul>
        {rowError && <p role="alert" className="mt-2 text-footnote text-danger">{rowError}</p>}
      </div>

      {/* Why */}
      {card.reasons.length > 0 && (
        <div className="flex gap-3">
          <Info size={22} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
          <div className="min-w-0">
            <h4 className="text-body font-bold text-ink">Why this certification?</h4>
            {card.reasons.length === 1 ? (
              <p className="mt-1 text-footnote text-ink-soft">{card.reasons[0].text}</p>
            ) : (
              <ul className="mt-1 space-y-1 text-footnote text-ink-soft">
                {card.reasons.map(reason => (
                  <li key={reason.courseCode + reason.text}>
                    <span className="font-semibold text-ink">{formatCourseCode(reason.courseCode)}:</span> {reason.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="mt-auto border-t border-line pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowSources(open => !open)}
            disabled={card.sources.length === 0}
            aria-expanded={showSources}
            aria-controls={sourcesId}
            className="inline-flex items-center gap-1 rounded-full py-1 text-footnote text-ink-muted hover:text-ink disabled:cursor-default disabled:hover:text-ink-muted"
          >
            AI-suggested · {card.sources.length} {card.sources.length === 1 ? 'source' : 'sources'}
            {card.sources.length > 0 && (
              <ChevronDown size={15} aria-hidden="true" className={`transition-transform ${showSources ? 'rotate-180' : ''}`} />
            )}
          </button>
          <button
            type="button"
            onClick={() => onAsk(card)}
            aria-label={`Ask the AI about ${card.name}`}
            className="pressable inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-footnote font-semibold text-ink hover:border-accent hover:text-accent"
          >
            <MessageCircle size={16} aria-hidden="true" />
            Ask about this
          </button>
        </div>
        {showSources && (
          <ul id={sourcesId} className="mt-3 space-y-1.5">
            {card.sources.map(source => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 text-footnote text-accent underline-offset-2 hover:underline"
                >
                  <ExternalLink size={13} aria-hidden="true" className="shrink-0" />
                  <span className="truncate">{source.title}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  )
}
