import { BarChart3, Building2, Cloud, Code2, Compass, GraduationCap, Network, ShieldCheck } from 'lucide-react'
import FlowField from './FlowField'
import OptionCard from './OptionCard'
import {
  CAREER_GOALS,
  MAX_MAJOR_LENGTH,
  MAX_SCHOOL_LENGTH,
  SCHOOL_OPTIONS,
} from '../../features/onboarding/onboardingForm'
import { MAX_FIRST_NAME_LENGTH } from '../../features/auth/authForms'

/* Answer controls for each onboarding question (copy is in features/onboarding/onboardingCopy.js). */

const SCHOOL_ICONS = { semo: GraduationCap, other: Building2 }
const GOAL_ICONS = { software: Code2, cloud: Cloud, security: ShieldCheck, data_ai: BarChart3, networking: Network, unsure: Compass }

/** The answer area for `step` ('name' | 'school' | 'major' | 'goal'). Field ids are `onboarding-<field>`. */
export default function OnboardingQuestion({ step, form, errors, onChange, labelledBy }) {
  if (step === 'name') {
    return (
      <FlowField
        id="onboarding-firstName"
        label="First name"
        value={form.firstName}
        onChange={value => onChange('firstName', value)}
        error={errors.firstName}
        autoComplete="given-name"
        autoCapitalize="words"
        enterKeyHint="next"
        maxLength={MAX_FIRST_NAME_LENGTH + 10}
        placeholder="e.g., Jordan"
      />
    )
  }

  if (step === 'school') {
    return (
      <div className="space-y-3">
        <div role="radiogroup" aria-labelledby={labelledBy} className="space-y-3">
          {SCHOOL_OPTIONS.map(option => (
            <OptionCard
              key={option.id}
              name="onboarding-school"
              value={option.id}
              checked={form.schoolChoice === option.id}
              onSelect={(value) => {
                onChange('schoolChoice', value)
                if (value === 'other') requestAnimationFrame(() => document.getElementById('onboarding-schoolOther')?.focus())
              }}
              label={option.id === 'other' ? 'Another school' : option.label}
              hint={option.id === 'semo' ? 'Class search available' : 'Plan your classes by hand'}
              icon={SCHOOL_ICONS[option.id]}
            />
          ))}
        </div>
        {form.schoolChoice === 'other' && (
          <div className="pt-2">
            <FlowField
              id="onboarding-schoolOther"
              label="School name"
              value={form.schoolOther}
              onChange={value => onChange('schoolOther', value)}
              error={errors.schoolOther}
              autoComplete="organization"
              maxLength={MAX_SCHOOL_LENGTH + 10}
              placeholder="Type your school's name"
            />
          </div>
        )}
      </div>
    )
  }

  if (step === 'major') {
    return (
      <FlowField
        id="onboarding-major"
        label="Major"
        value={form.major}
        onChange={value => onChange('major', value)}
        error={errors.major}
        autoCapitalize="words"
        enterKeyHint="next"
        maxLength={MAX_MAJOR_LENGTH + 10}
        placeholder="e.g., Computer Science"
      />
    )
  }

  if (step === 'goal') {
    return (
      <div role="radiogroup" aria-labelledby={labelledBy} className="space-y-3">
        {CAREER_GOALS.map(goal => (
          <OptionCard
            key={goal.id}
            name="onboarding-careerGoal"
            value={goal.id}
            checked={form.careerGoal === goal.id}
            onSelect={value => onChange('careerGoal', value)}
            label={goal.label}
            hint={goal.hint}
            icon={GOAL_ICONS[goal.id]}
          />
        ))}
      </div>
    )
  }

  return null
}
