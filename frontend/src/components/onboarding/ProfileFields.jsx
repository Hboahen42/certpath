import { Check } from 'lucide-react'
import TextRow from '../auth/TextRow'
import { CHOICE_ROW, GROUP, ROW, ROW_INPUT_START } from '../courses/formStyles'
import {
  CAREER_GOALS,
  MAX_MAJOR_LENGTH,
  MAX_SCHOOL_LENGTH,
  SCHOOL_OPTIONS,
} from '../../features/onboarding/onboardingForm'
import { MAX_FIRST_NAME_LENGTH } from '../../features/auth/authForms'

/*
 * Onboarding answer fields, shared by OnboardingPage (one per step) and the Profile sheet (all at once).
 * Each takes { form, errors, onChange(field, value), idPrefix }. Errors render under the group with the
 * id `${idPrefix}${field}-error`, which the inputs reference.
 */

const errorId = (idPrefix, field) => `${idPrefix}${field}-error`

function FieldError({ idPrefix, field, errors }) {
  if (!errors[field]) return null
  return <p id={errorId(idPrefix, field)} className="px-1 text-footnote text-danger">{errors[field]}</p>
}

export function NameField({ form, errors, onChange, idPrefix = '', inputRef }) {
  const id = `${idPrefix}firstName`
  return (
    <div className="space-y-2">
      <div className={GROUP}>
        <TextRow
          id={id}
          inputRef={inputRef}
          label="First name"
          value={form.firstName}
          onChange={value => onChange('firstName', value)}
          error={errors.firstName}
          autoComplete="given-name"
          autoCapitalize="words"
          maxLength={MAX_FIRST_NAME_LENGTH + 10}
          placeholder="Required"
        />
      </div>
      {errors.firstName && <p id={`${id}-error`} className="px-1 text-footnote text-danger">{errors.firstName}</p>}
    </div>
  )
}

/** A native radio styled as a grouped-list row with a trailing checkmark. */
function ChoiceRow({ name, value, checked, onSelect, label, hint, describedBy, className = CHOICE_ROW }) {
  return (
    <label className={className}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onSelect(value)}
        aria-describedby={describedBy}
        className="sr-only"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-body text-ink">{label}</span>
        {hint && <span className="block text-footnote text-ink-muted">{hint}</span>}
      </span>
      <Check
        size={18}
        aria-hidden="true"
        className={`shrink-0 text-accent transition-opacity ${checked ? 'opacity-100' : 'opacity-0'}`}
      />
    </label>
  )
}

export function SchoolField({ form, errors, onChange, idPrefix = '', labelledBy }) {
  const otherId = `${idPrefix}schoolOther`
  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-labelledby={labelledBy} className={GROUP}>
        {SCHOOL_OPTIONS.map(option => (
          <ChoiceRow
            key={option.id}
            name={`${idPrefix}school`}
            value={option.id}
            checked={form.schoolChoice === option.id}
            onSelect={(value) => {
              onChange('schoolChoice', value)
              // Not autoFocus: that would also fire when a sheet opens with "Other" already chosen.
              if (value === 'other') requestAnimationFrame(() => document.getElementById(otherId)?.focus())
            }}
            label={option.label}
          />
        ))}
        {form.schoolChoice === 'other' && (
          <div className={ROW}>
            <label htmlFor={otherId} className="sr-only">School name</label>
            <input
              id={otherId}
              type="text"
              value={form.schoolOther}
              onChange={event => onChange('schoolOther', event.target.value)}
              placeholder="Type your school's name"
              maxLength={MAX_SCHOOL_LENGTH + 10}
              autoComplete="organization"
              aria-invalid={Boolean(errors.schoolOther)}
              aria-describedby={errors.schoolOther ? errorId(idPrefix, 'schoolOther') : `${idPrefix}school-note`}
              className={ROW_INPUT_START}
            />
          </div>
        )}
      </div>
      <FieldError idPrefix={idPrefix} field="schoolOther" errors={errors} />
      <p id={`${idPrefix}school-note`} className="px-1 text-footnote text-ink-muted">
        {form.schoolChoice === 'other'
          ? "Course search is currently available only for Southeast Missouri State University, but you can still plan by hand."
          : 'Course search is currently available only for Southeast Missouri State University.'}
      </p>
    </div>
  )
}

export function MajorField({ form, errors, onChange, idPrefix = '', inputRef }) {
  const id = `${idPrefix}major`
  return (
    <div className="space-y-2">
      <div className={GROUP}>
        <TextRow
          id={id}
          inputRef={inputRef}
          label="Major"
          value={form.major}
          onChange={value => onChange('major', value)}
          error={errors.major}
          autoCapitalize="words"
          maxLength={MAX_MAJOR_LENGTH + 10}
          placeholder="e.g., Computer Science"
        />
      </div>
      {errors.major && <p id={`${id}-error`} className="px-1 text-footnote text-danger">{errors.major}</p>}
    </div>
  )
}

export function CareerGoalField({ form, errors, onChange, idPrefix = '', labelledBy, compact = false }) {
  return (
    <div className="space-y-2">
      <div
        role="radiogroup"
        aria-labelledby={labelledBy}
        className={compact ? 'grid grid-cols-2 gap-2' : GROUP}
      >
        {CAREER_GOALS.map(goal => (
          <ChoiceRow
            key={goal.id}
            name={`${idPrefix}careerGoal`}
            value={goal.id}
            checked={form.careerGoal === goal.id}
            onSelect={value => onChange('careerGoal', value)}
            label={goal.label}
            hint={goal.hint}
            className={compact
              ? 'relative flex min-h-24 cursor-pointer items-start gap-2 rounded-row border border-line px-3 py-3 transition-colors hover:bg-fill has-[:checked]:border-accent has-[:checked]:bg-accent-soft/40 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent'
              : undefined}
          />
        ))}
      </div>
      <FieldError idPrefix={idPrefix} field="careerGoal" errors={errors} />
    </div>
  )
}
