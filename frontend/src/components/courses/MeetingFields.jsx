import Switch from '../ui/Switch'
import { FIELD_ERROR, GROUP, ROW, ROW_INPUT, ROW_LABEL, ROW_TIME_INPUT } from './formStyles'
import { PRESETS, WEEKDAYS, applyPreset, meetingErrorKey, toggleDay } from '../../features/schedule/classForm'

/**
 * One meeting (lecture, lab, online part...) of the Add class form.
 * Field ids use the meeting's position: meeting-<index>-start, -end, -location, -day-<n>.
 */
export default function MeetingFields({ meeting, index, total, errors, onChange, onRemove }) {
  const daysError = errors[meetingErrorKey(index, 'days')]
  const timeError = errors[meetingErrorKey(index, 'time')]
  const prefix = `meeting-${index}`
  const heading = total > 1 ? `Meeting ${index + 1}` : 'Meeting time'

  return (
    <div role="group" aria-labelledby={`${prefix}-heading`} className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <h3 id={`${prefix}-heading`} className="text-footnote font-semibold text-ink-muted">{heading}</h3>
        {total > 1 && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove meeting ${index + 1}`}
            className="pressable rounded-full px-2 py-0.5 text-footnote font-medium text-danger hover:bg-danger-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            Remove
          </button>
        )}
      </div>

      {!meeting.noSetTime && (
        <div className="flex flex-wrap gap-1.5 px-1" role="group" aria-label={`Quick fill for ${heading.toLowerCase()}`}>
          {PRESETS.map(preset => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(applyPreset(meeting, preset))}
              className="pressable rounded-full bg-fill px-3 py-1 text-caption font-medium text-ink-soft hover:bg-fill-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      <div className={GROUP}>
        <div className={ROW}>
          <span id={`${prefix}-online-label`} className="flex-1 text-body text-ink">No set time (online)</span>
          <Switch
            id={`${prefix}-online`}
            checked={meeting.noSetTime}
            onChange={noSetTime => onChange({ ...meeting, noSetTime })}
            labelledBy={`${prefix}-online-label`}
          />
        </div>

        {!meeting.noSetTime && (
          <>
            <div className={`${ROW} flex-wrap`}>
              <span id={`${prefix}-days-label`} className={ROW_LABEL}>Days</span>
              <div
                role="group"
                aria-labelledby={`${prefix}-days-label`}
                aria-describedby={daysError ? `${prefix}-days-error` : undefined}
                className="ml-auto flex gap-1"
              >
                {WEEKDAYS.map(({ day, letter, name }) => {
                  const isOn = meeting.days.includes(String(day))
                  return (
                    <button
                      key={day}
                      id={`${prefix}-day-${day}`}
                      type="button"
                      aria-label={name}
                      aria-pressed={isOn}
                      onClick={() => onChange({ ...meeting, days: toggleDay(meeting.days, day) })}
                      className={`pressable flex h-8 w-8 items-center justify-center rounded-full text-footnote font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                        isOn ? 'bg-accent-fill text-on-tint' : 'bg-fill text-ink-soft hover:bg-fill-strong'
                      }`}
                    >
                      {letter}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className={ROW}>
              <label htmlFor={`${prefix}-start`} className={ROW_LABEL}>Starts</label>
              <input
                id={`${prefix}-start`}
                type="time"
                value={meeting.startTime}
                onChange={event => onChange({ ...meeting, startTime: event.target.value })}
                aria-invalid={Boolean(timeError)}
                aria-describedby={timeError ? `${prefix}-time-error` : undefined}
                className={ROW_TIME_INPUT}
              />
            </div>
            <div className={ROW}>
              <label htmlFor={`${prefix}-end`} className={ROW_LABEL}>Ends</label>
              <input
                id={`${prefix}-end`}
                type="time"
                value={meeting.endTime}
                onChange={event => onChange({ ...meeting, endTime: event.target.value })}
                aria-invalid={Boolean(timeError)}
                aria-describedby={timeError ? `${prefix}-time-error` : undefined}
                className={ROW_TIME_INPUT}
              />
            </div>
          </>
        )}

        <div className={ROW}>
          <label htmlFor={`${prefix}-location`} className={ROW_LABEL}>Location</label>
          <input
            id={`${prefix}-location`}
            type="text"
            value={meeting.location}
            onChange={event => onChange({ ...meeting, location: event.target.value })}
            placeholder={meeting.noSetTime ? 'Optional, e.g. Online' : 'Optional'}
            maxLength={80}
            className={ROW_INPUT}
          />
        </div>
      </div>

      {daysError && <p id={`${prefix}-days-error`} className={FIELD_ERROR}>{daysError}</p>}
      {timeError && <p id={`${prefix}-time-error`} className={FIELD_ERROR}>{timeError}</p>}
    </div>
  )
}
