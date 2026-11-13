import { AlertCircle, CheckCircle2, Info } from 'lucide-react'

const TONES = {
  error: { icon: AlertCircle, className: 'border-danger/20 bg-danger-soft text-danger', role: 'alert' },
  success: { icon: CheckCircle2, className: 'border-success/20 bg-success-soft text-success', role: 'status' },
  info: { icon: Info, className: 'border-line bg-surface text-ink-soft', role: 'status' },
}

/** Message box above or below a form. `error` is announced immediately (role="alert"). */
export default function FormAlert({ tone = 'error', children, id }) {
  if (!children) return null
  const { icon: Icon, className, role } = TONES[tone] ?? TONES.error
  return (
    <div id={id} role={role} className={`flex gap-2.5 rounded-row border p-3 text-footnote ${className}`}>
      <Icon size={16} aria-hidden="true" className="mt-px shrink-0" />
      <p>{children}</p>
    </div>
  )
}
