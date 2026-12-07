import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Bot, CalendarDays, ExternalLink, GitFork, Info, Palette, Settings, Trash2, UserCircle, UserCog } from 'lucide-react'
import SettingsSection from '../components/settings/SettingsSection'
import ProfileSettings from '../components/settings/ProfileSettings'
import AccountSettings from '../components/settings/AccountSettings'
import AiSettings from '../components/settings/AiSettings'
import { AppearanceSettings, CalendarSettings } from '../components/settings/PreferenceSettings'
import DeleteAccount from '../components/settings/DeleteAccount'
import { pickActiveSection } from '../features/settings/sectionSpy'

// The public repository: anyone can report issues, contribute or fork it (MIT license).
const REPOSITORY_URL = 'https://github.com/Hboahen42/certpath'

const SECTIONS = [
  { id: 'profile', label: 'Profile' },
  { id: 'account', label: 'Account' },
  { id: 'ai', label: 'AI assistant' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'about', label: 'About' },
  { id: 'delete', label: 'Delete account' },
]
const ACTIVE_NAV_INSET = 32

/**
 * Settings: everything about the student's account and how CertPath behaves.
 * The page itself never scrolls: the title and the section list stay put and only the column of cards scrolls.
 * The section being read is highlighted in the list (pickActiveSection). /settings#ai (and the other ids) scrolls
 * the cards to that section and moves focus to its title. Pages that link here can pass
 * { state: { from: '/certifications' } } to get a "Back to Certifications" link.
 * Profile and AI settings are saved to the student's account; calendar and appearance choices stay on this device.
 */
export default function SettingsPage() {
  const { hash, state } = useLocation()
  const navigate = useNavigate()
  const sectionNavRef = useRef(null)
  const scrollRef = useRef(null)
  const pickedRef = useRef(null) // section chosen from the list; kept highlighted at the bottom of the cards
  const [activeId, setActiveId] = useState(SECTIONS[0].id)
  const backTo = state?.from === '/certifications' ? { to: '/certifications', label: 'Back to Certifications' } : null

  const updateActive = useCallback(() => {
    const scroller = scrollRef.current
    if (!scroller) return
    const top = scroller.getBoundingClientRect().top
    const sections = SECTIONS.map(({ id }) => ({ id, top: (document.getElementById(id)?.getBoundingClientRect().top ?? 0) - top }))
    const next = pickActiveSection(sections, scroller, { picked: pickedRef.current })
    if (next) setActiveId(next)
  }, [])

  useEffect(() => {
    const nav = sectionNavRef.current
    const activeLink = nav?.querySelector('[aria-current="true"]')
    if (!nav || !activeLink || nav.scrollWidth <= nav.clientWidth) return

    const navBounds = nav.getBoundingClientRect()
    const linkBounds = activeLink.getBoundingClientRect()
    let left = nav.scrollLeft
    if (linkBounds.left < navBounds.left + ACTIVE_NAV_INSET) {
      left += linkBounds.left - navBounds.left - ACTIVE_NAV_INSET
    } else if (linkBounds.right > navBounds.right - ACTIVE_NAV_INSET) {
      left += linkBounds.right - navBounds.right + ACTIVE_NAV_INSET
    }
    if (left === nav.scrollLeft) return

    if (typeof nav.scrollTo === 'function') nav.scrollTo({ left, behavior: 'smooth' })
    else nav.scrollLeft = left
  }, [activeId])

  // Scroll the cards (never the page) to the section in the URL, and move focus to its title.
  useEffect(() => {
    const id = hash.replace('#', '')
    const scroller = scrollRef.current
    const section = document.getElementById(id)
    if (!SECTIONS.some(entry => entry.id === id) || !scroller || !section) return
    pickedRef.current = id
    setActiveId(id)
    const top = section.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
    if (typeof scroller.scrollTo === 'function') scroller.scrollTo({ top })
    else scroller.scrollTop = top
    document.getElementById(`${id}-title`)?.focus({ preventScroll: true })
  }, [hash])

  // Scrolling by hand (wheel, touch, keys) lets the highlight follow the scroll position again.
  const releasePick = () => { pickedRef.current = null }

  const pick = (event, id) => {
    event.preventDefault()
    navigate({ hash: `#${id}` }, { replace: true, state })
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      <div className="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col px-4 pt-4 sm:px-6 md:pt-6">
        <div className="shrink-0">
          {backTo && (
            <Link to={backTo.to} className="mb-3 inline-flex items-center gap-1.5 rounded-row text-footnote font-semibold text-accent hover:underline">
              <ArrowLeft size={15} aria-hidden="true" /> {backTo.label}
            </Link>
          )}
          <header className="mb-4 flex items-center gap-3 md:mb-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-row bg-accent-soft text-accent">
              <Settings size={20} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <h1 className="text-title text-ink sm:text-large-title">Settings</h1>
          </header>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row lg:gap-8">
          <nav aria-label="Settings sections" className="w-full shrink-0 lg:w-48">
            <ul ref={sectionNavRef} className="scrollbar-none flex gap-1 overflow-x-auto overscroll-x-contain pr-10 lg:flex-col lg:overflow-visible lg:pr-0">
              {SECTIONS.map(({ id, label }) => {
                const isActive = id === activeId
                const color = id === 'delete' ? 'text-danger' : isActive ? 'text-ink' : 'text-ink-soft'
                return (
                  <li key={id} className="shrink-0">
                    <a
                      href={`#${id}`}
                      onClick={event => pick(event, id)}
                      aria-current={isActive ? 'true' : undefined}
                      className={`block whitespace-nowrap rounded-row px-3 py-2 text-body transition-colors hover:bg-fill lg:whitespace-normal ${color} ${
                        isActive ? 'bg-fill font-semibold' : ''
                      }`}
                    >
                      {label}
                    </a>
                  </li>
                )
              })}
            </ul>
          </nav>

          <div
            ref={scrollRef}
            onScroll={updateActive}
            onWheel={releasePick}
            onTouchStart={releasePick}
            onKeyDown={releasePick}
            data-testid="settings-scroll"
            // relative: makes this the positioning box for everything inside, so nothing in the cards can make the page
            // itself scrollable (the cause of the blank screen after picking a theme).
            className="scrollbar-none relative min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain"
          >
            <div className="space-y-5 pb-10">
              <SettingsSection id="profile" title="Profile" icon={UserCircle} description="Your name and goals help personalize your experience and certification suggestions.">
                <ProfileSettings />
              </SettingsSection>
              <SettingsSection id="account" title="Account" icon={UserCog}>
                <AccountSettings />
              </SettingsSection>
              <SettingsSection id="ai" title="AI assistant" icon={Bot} description="Connect an AI provider for certification suggestions and chat.">
                <AiSettings />
              </SettingsSection>
              <SettingsSection id="calendar" title="Calendar" icon={CalendarDays} description="These options affect your calendar on this device.">
                <CalendarSettings />
              </SettingsSection>
              <SettingsSection id="appearance" title="Appearance" icon={Palette} description="Your theme choice is saved on this device.">
                <AppearanceSettings />
              </SettingsSection>
              <SettingsSection id="about" title="About CertPath" icon={Info}>
                <div className="space-y-2 text-body text-ink-soft">
                  <p>Plan your courses and see which certifications may fit what you&apos;re studying.</p>
                  <ul className="list-disc space-y-1 pl-5 text-footnote text-ink-muted">
                    <li>Adding a class here doesn&apos;t enroll you, and a listed section isn&apos;t a guarantee of open seats.</li>
                    <li>Class times come from Southeast Missouri State University&apos;s public schedule.</li>
                    <li>AI suggestions are a starting point, not academic advice. Check with the certification provider and your advisor.</li>
                  </ul>
                  <p className="text-footnote text-ink-muted">Built by Humphrey Boahen and Nazha Hossain for CS445 Software Engineering.</p>
                  <div className="mt-4 rounded-row border border-line bg-fill/40 p-4">
                    <p className="flex items-center gap-2 font-semibold text-ink">
                      <GitFork size={16} aria-hidden="true" className="text-accent" />
                      Open source
                    </p>
                    <p className="mt-1 text-footnote text-ink-muted">
                      CertPath&apos;s code is on GitHub under the MIT license. Report a bug, suggest an improvement, send a
                      pull request, or fork it to build your own version.
                    </p>
                    <a
                      href={REPOSITORY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-row text-footnote font-semibold text-accent underline-offset-2 hover:underline"
                    >
                      View CertPath on GitHub
                      <ExternalLink size={14} aria-hidden="true" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </div>
                </div>
              </SettingsSection>
              <SettingsSection id="delete" title="Delete account" icon={Trash2} tone="danger">
                <DeleteAccount />
              </SettingsSection>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
