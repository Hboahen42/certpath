import { Link, useLocation } from 'react-router-dom'
import BrandMark from '../ui/BrandMark'
import SegmentedControl from '../ui/SegmentedControl'
import ProfileMenu from './ProfileMenu'

const SECTIONS = [
  { id: '/', label: 'Schedule', to: '/' },
  { id: '/certifications', label: 'Certifications', to: '/certifications' },
]

/**
 * App bar on every screen size: logo and profile menu. From md up it also has the Schedule |
 * Certifications switcher; on phones the bottom tab bar does that job. Replaces the old sidebar.
 * The logo is deliberately not an <h1>: each page's own title is its only h1.
 */
export default function TopBar() {
  const { pathname } = useLocation()

  return (
    <header className="relative z-30 shrink-0 border-b border-line bg-surface/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="grid h-12 grid-cols-[1fr_auto_1fr] items-center px-4 md:h-14 md:px-6">
        <Link
          to="/"
          className="justify-self-start rounded-row focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <BrandMark />
        </Link>

        {/* Phones navigate with the bottom tab bar, so the switcher is desktop-only. */}
        <nav aria-label="Main navigation" className="hidden w-72 md:block">
          <SegmentedControl variant="links" options={SECTIONS} value={pathname} size="md" />
        </nav>

        {/* Pinned to the last column: on phones the switcher is hidden and would otherwise leave the
            avatar in the middle column. */}
        <div className="col-start-3 justify-self-end">
          <ProfileMenu idPrefix="topbar-profile" />
        </div>
      </div>
    </header>
  )
}
