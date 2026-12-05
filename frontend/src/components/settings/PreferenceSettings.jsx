import { useId, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import Switch from '../ui/Switch'
import { getBrowserStorage } from '../../features/greeting/greetingSession'
import { readConflictHighlights, writeConflictHighlights } from '../../features/schedule/calendarPreferences'
import { readFullDay, writeFullDay } from '../../features/settings/preferences'
import { getThemePreference, setThemePreference } from '../../lib/theme'

const storage = () => getBrowserStorage('localStorage')

function SwitchRow({ title, description, checked, onChange }) {
  const titleId = useId()
  const descriptionId = useId()
  return (
    <div className="flex items-start gap-4 py-3">
      <div className="min-w-0 flex-1">
        <p id={titleId} className="text-body text-ink">{title}</p>
        <p id={descriptionId} className="text-footnote text-ink-muted">{description}</p>
      </div>
      <Switch checked={checked} onChange={onChange} labelledBy={titleId} />
    </div>
  )
}

/** Calendar options, saved on this device. The Schedule page reads them when it opens. */
export function CalendarSettings() {
  const [fullDay, setFullDay] = useState(() => readFullDay(storage()))
  const [conflicts, setConflicts] = useState(() => readConflictHighlights(storage()))

  return (
    <div className="divide-y divide-line">
      <SwitchRow
        title="Show the full day"
        description="Show midnight to midnight so early-morning and late-night classes aren't cut off."
        checked={fullDay}
        onChange={(value) => { writeFullDay(storage(), value); setFullDay(value) }}
      />
      <SwitchRow
        title="Highlight conflicts"
        description="Show overlapping classes in red. The conflict count stays visible either way."
        checked={conflicts}
        onChange={(value) => { writeConflictHighlights(storage(), value); setConflicts(value) }}
      />
    </div>
  )
}

const THEME_OPTIONS = [
  { id: 'system', label: 'System', hint: "Match this device's setting", icon: Monitor },
  { id: 'light', label: 'Light', hint: 'Always light', icon: Sun },
  { id: 'dark', label: 'Dark', hint: 'Always dark', icon: Moon },
]

/** System / Light / Dark, saved on this device and applied right away. */
export function AppearanceSettings() {
  const [theme, setTheme] = useState(getThemePreference)
  const choose = (id) => {
    setThemePreference(id)
    setTheme(id)
  }

  return (
    <fieldset>
      <legend className="sr-only">Theme</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {THEME_OPTIONS.map(({ id, label, hint, icon: Icon }) => (
          <label
            key={id}
            // relative: keeps the visually hidden radio inside its card. Without it the radio sat ~2000px down the
            // page, and focusing it on click scrolled the whole app out of view (a blank black or white screen).
            className={`relative flex cursor-pointer items-center gap-3 rounded-row border px-4 py-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
              theme === id ? 'border-accent bg-accent-soft' : 'border-line-strong hover:bg-fill'
            }`}
          >
            <input type="radio" name="theme" value={id} checked={theme === id} onChange={() => choose(id)} className="sr-only" />
            <Icon size={18} aria-hidden="true" className={theme === id ? 'text-accent' : 'text-ink-muted'} />
            <span className="min-w-0">
              <span className="block text-body font-semibold text-ink">{label}</span>
              <span className="block text-footnote text-ink-muted">{hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
