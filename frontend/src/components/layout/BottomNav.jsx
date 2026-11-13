import { NavLink } from 'react-router-dom'
import { Award, Calendar } from 'lucide-react'

const TABS = [
  { to: '/', label: 'Schedule', icon: Calendar, end: true },
  { to: '/certifications', label: 'Certifications', icon: Award, end: false },
]

/** iOS-style tab bar for phones: icon above label, active tab in the accent colour. */
export default function BottomNav() {
  return (
    <nav
      aria-label="Main navigation"
      className="z-30 flex w-full shrink-0 border-t border-line bg-surface/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
    >
      {TABS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 pb-1.5 pt-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
            isActive ? 'text-accent' : 'text-ink-muted hover:text-ink'
          }`}
        >
          {({ isActive }) => (
            <>
              <Icon size={24} strokeWidth={isActive ? 2.1 : 1.8} aria-hidden="true" />
              <span className="text-caption font-medium">{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
