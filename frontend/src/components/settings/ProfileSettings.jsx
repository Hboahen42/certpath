import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import FormAlert from '../auth/FormAlert'
import { CareerGoalField, MajorField, NameField, SchoolField } from '../onboarding/ProfileFields'
import { profileFormToRow, profileToForm, validateProfileForm } from '../../features/onboarding/onboardingForm'
import { useAuth } from '../../hooks/useAuth'
import { saveProfile } from '../../services/profileService'

const PREFIX = 'settings-profile-'
const FOCUS_ORDER = ['firstName', 'schoolOther', 'major']

/** The onboarding answers (name, school, major, career goal), editable. Saved to the student's profile row. */
export default function ProfileSettings() {
  const { user, profile, applyProfile } = useAuth()
  const [form, setForm] = useState(() => profileToForm(profile))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [savedMessage, setSavedMessage] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  const setField = (field, value) => {
    setForm(previous => ({ ...previous, [field]: value }))
    setErrors(previous => ({ ...previous, [field]: undefined }))
    setSavedMessage(null)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSaving) return
    const found = validateProfileForm(form)
    const first = FOCUS_ORDER.find(field => found[field]) ?? Object.keys(found)[0]
    if (first) {
      setErrors(found)
      document.getElementById(`${PREFIX}${first}`)?.focus()
      return
    }
    setIsSaving(true)
    setFormError(null)
    setSavedMessage(null)
    const { data, error } = await saveProfile(user.id, profileFormToRow(form))
    setIsSaving(false)
    if (error || !data) {
      setFormError("We couldn't save your changes. Check your connection and try again.")
      return
    }
    applyProfile(data)
    setSavedMessage('Profile saved.')
  }

  const fieldProps = { form, errors, onChange: setField, idPrefix: PREFIX }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5" aria-labelledby="profile-title">
      <div className="space-y-2">
        <NameField {...fieldProps} />
      </div>
      <div className="space-y-2">
        <h3 id="settings-profile-school-label" className="px-1 text-footnote font-medium text-ink-muted">School</h3>
        <SchoolField {...fieldProps} labelledBy="settings-profile-school-label" />
      </div>
      <div className="space-y-2">
        <MajorField {...fieldProps} />
      </div>
      <div className="space-y-2">
        <h3 id="settings-profile-goal-label" className="px-1 text-footnote font-medium text-ink-muted">Career goal</h3>
        <CareerGoalField {...fieldProps} labelledBy="settings-profile-goal-label" compact />
      </div>

      <FormAlert>{formError}</FormAlert>
      <FormAlert tone="success">{savedMessage}</FormAlert>

      <div className="flex justify-end border-t border-line pt-4">
        <button type="submit" disabled={isSaving} className="app-button-primary disabled:opacity-60">
          {isSaving && <Loader2 size={16} aria-hidden="true" className="animate-spin" />}
          Save profile
        </button>
      </div>
    </form>
  )
}
