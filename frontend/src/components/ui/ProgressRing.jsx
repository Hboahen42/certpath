/**
 * Circular progress indicator.
 *   value     0–1 (clamped).
 *   label     Accessible description, e.g. "6 of 15 credits".
 *   children  Optional content centered inside the ring.
 */
export default function ProgressRing({ value, label, size = 48, strokeWidth = 5, children }) {
  const progress = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-fill-strong"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
          className="stroke-accent transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      {children && (
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          {children}
        </div>
      )}
    </div>
  )
}
