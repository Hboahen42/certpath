import { Check, ChevronDown, Plus, Trash2 } from 'lucide-react'
import { useMenuButton } from '../../hooks/useMenuButton'

/*
 * Semester picker (WAI-ARIA menu button): semesters are menuitemradio items; "Add semester" and
 * "Delete <selected semester>" are menuitems (Delete only shows when a semester is selected and
 * onDeleteSemester is given; it asks for confirmation elsewhere, it never deletes straight away).
 * Keyboard and focus behaviour comes from useMenuButton. The semester's credit total lives
 * in the summary card; the menu shows each semester's credits for comparison, and "No term" for legacy
 * semesters without a season + year. Semesters arrive already in date order (SchedulePage).
 */
export default function SemesterSelector({
  semesters = [],
  selectedSemester,
  semesterCreditsById = {},
  onSelectSemester,
  onAddSemester,
  onDeleteSemester,
}) {
  const currentSemester = semesters.find(semester => semester.id === selectedSemester)
  const canDelete = Boolean(currentSemester && onDeleteSemester)
  const selectedIndex = Math.max(0, semesters.findIndex(semester => semester.id === selectedSemester))
  const {
    isOpen, toggle, close, containerRef, triggerRef, menuRef, registerItem, handleTriggerKeyDown, handleMenuKeyDown,
  } = useMenuButton(semesters.length + (canDelete ? 2 : 1), selectedIndex)

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        id="semester-menu-button"
        onClick={toggle}
        onKeyDown={handleTriggerKeyDown}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-controls={isOpen ? 'semester-menu' : undefined}
        aria-label={`Semester: ${currentSemester?.name || 'none selected'}`}
        // Compact pill on phones (it shares the greeting's line); full-size from sm up.
        className="pressable flex items-center justify-between gap-1.5 rounded-full border border-line bg-surface py-1.5 pl-3 pr-2.5 text-left shadow-sm hover:bg-surface-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:min-w-40 sm:gap-3 sm:rounded-row sm:px-3 sm:py-2.5"
      >
        <span className="whitespace-nowrap text-footnote font-semibold text-ink sm:text-body sm:font-medium">
          {currentSemester?.name || 'Select semester'}
        </span>
        <ChevronDown size={15} className={`shrink-0 text-ink-muted transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          ref={menuRef}
          id="semester-menu"
          role="menu"
          aria-labelledby="semester-menu-button"
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 top-full z-50 mt-2 w-56 origin-top-right animate-pop-in overflow-y-auto overscroll-contain rounded-card border border-line bg-elevated p-1.5 shadow-lg"
        >
          {semesters.map((semester, index) => {
            const isSelected = semester.id === selectedSemester
            return (
              <button
                key={semester.id}
                ref={element => registerItem(index, element)}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                tabIndex={-1}
                onClick={() => {
                  onSelectSemester(semester.id)
                  close()
                }}
                className={`flex w-full items-center gap-2.5 rounded-row px-3 py-2.5 text-left outline-none transition-colors hover:bg-fill focus-visible:bg-fill ${
                  isSelected ? 'text-ink' : 'text-ink-soft'
                }`}
              >
                <Check size={15} aria-hidden="true" className={`shrink-0 text-accent ${isSelected ? '' : 'invisible'}`} />
                <span className="flex-1 text-body font-medium">{semester.name}</span>
                <span className="whitespace-nowrap text-caption tabular-nums text-ink-muted">
                  {!semester.season && 'No term · '}
                  {semesterCreditsById[semester.id] ?? 0} cr
                </span>
              </button>
            )
          })}
          <div role="separator" className="my-1 h-px bg-line" />
          <button
            ref={element => registerItem(semesters.length, element)}
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              // Return focus to the trigger first, so the Add semester sheet hands it back there.
              close()
              onAddSemester()
            }}
            className="flex w-full items-center gap-2.5 rounded-row px-3 py-2.5 text-body font-medium text-accent outline-none transition-colors hover:bg-fill focus-visible:bg-fill"
          >
            <Plus size={15} aria-hidden="true" />
            Add semester
          </button>
          {canDelete && (
            <button
              ref={element => registerItem(semesters.length + 1, element)}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                // Like Add semester: focus goes back to the trigger first, so the confirm sheet returns it there.
                close()
                onDeleteSemester(currentSemester.id)
              }}
              className="flex w-full items-center gap-2.5 rounded-row px-3 py-2.5 text-left text-body font-medium text-danger outline-none transition-colors hover:bg-danger-soft focus-visible:bg-danger-soft"
            >
              <Trash2 size={15} aria-hidden="true" className="shrink-0" />
              <span className="min-w-0 truncate">Delete {currentSemester.name}</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
