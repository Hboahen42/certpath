import { useRef } from 'react'
import { Link } from 'react-router-dom'

/*
 * iOS-style segmented control with a sliding selection pill. Segments are equal width, so the
 * pill's position is pure CSS (no measuring).
 *
 *   options    [{ id, label }]
 *   value      Selected option id.
 *   onChange   (id) => void
 *   ariaLabel  Name for the group.
 *   variant    'buttons' (default): a group of toggle buttons with aria-pressed, e.g. a view switcher.
 *              'tabs': role="tablist"/"tab" with arrow-key navigation; pass `idPrefix` and give each
 *              panel id `${idPrefix}-panel-${optionId}` with aria-labelledby `${idPrefix}-tab-${optionId}`.
 *              'links': options carry `to`; segments are real router links (middle-click / new tab work)
 *              and the selected one gets aria-current="page". Wrap it in a <nav>; no onChange needed.
 *   size       'sm' | 'md'
 *   dense      Tighter segments on phones (e.g. the calendar toolbar, where the date needs the room).
 */
export default function SegmentedControl({
  options,
  value,
  onChange,
  ariaLabel,
  variant = 'buttons',
  idPrefix,
  size = 'sm',
  dense = false,
  className = '',
}) {
  const buttonRefs = useRef([])
  const selectedIndex = options.findIndex(option => option.id === value)
  const isTabs = variant === 'tabs'
  const isLinks = variant === 'links'

  const selectAt = (index) => {
    const option = options[(index + options.length) % options.length]
    onChange(option.id)
    buttonRefs.current[(index + options.length) % options.length]?.focus()
  }

  // WAI-ARIA tabs pattern: arrows move between tabs and select them.
  const handleKeyDown = (event, index) => {
    if (!isTabs) return
    const moves = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: options.length - 1 }
    if (!(event.key in moves)) return
    event.preventDefault()
    selectAt(moves[event.key])
  }

  return (
    <div
      role={isTabs ? 'tablist' : isLinks ? undefined : 'group'}
      aria-label={isLinks ? undefined : ariaLabel}
      className={`relative grid auto-cols-fr grid-flow-col rounded-full bg-fill p-1 ${className}`}
    >
      {selectedIndex >= 0 && (
        <span
          aria-hidden="true"
          className="absolute bottom-1 left-1 top-1 rounded-full bg-thumb shadow-thumb transition-transform duration-300 ease-spring"
          style={{
            width: `calc((100% - 0.5rem) / ${options.length})`,
            transform: `translateX(${selectedIndex * 100}%)`,
          }}
          data-testid="segmented-indicator"
        />
      )}
      {options.map((option, index) => {
        const isSelected = index === selectedIndex
        const segmentClass = `relative z-10 whitespace-nowrap rounded-full text-center text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:px-3.5 ${dense ? 'px-2' : 'px-3'} ${
          size === 'md' ? 'py-2' : 'py-1.5'
        } ${isSelected ? 'text-ink' : 'text-ink-soft hover:text-ink'}`

        if (isLinks) {
          return (
            <Link
              key={option.id}
              to={option.to}
              aria-current={isSelected ? 'page' : undefined}
              className={segmentClass}
            >
              {option.label}
            </Link>
          )
        }

        return (
          <button
            key={option.id}
            ref={element => { buttonRefs.current[index] = element }}
            type="button"
            onClick={() => onChange(option.id)}
            onKeyDown={event => handleKeyDown(event, index)}
            {...(isTabs
              ? {
                  role: 'tab',
                  id: `${idPrefix}-tab-${option.id}`,
                  'aria-selected': isSelected,
                  'aria-controls': `${idPrefix}-panel-${option.id}`,
                  tabIndex: isSelected ? 0 : -1,
                }
              : { 'aria-pressed': isSelected })}
            className={segmentClass}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
