import { CheckCircle2 } from 'lucide-react'
import ProgressRing from '../ui/ProgressRing'
import { COURSE_COLORS } from '../../features/schedule/courseColors'

// Decorative only: a made-up week (generic class names, no real course codes or catalog data).
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const HOUR = 38
const BLOCKS = [
  { day: 0, start: 0, length: 1, name: 'Python', color: 0 },
  { day: 2, start: 0, length: 1, name: 'Python', color: 0 },
  { day: 4, start: 0, length: 1, name: 'Python', color: 0 },
  { day: 1, start: 1, length: 1.4, name: 'Calc II', color: 1 },
  { day: 3, start: 1, length: 1.4, name: 'Calc II', color: 1 },
  { day: 0, start: 2.5, length: 1.2, name: 'Stats', color: 3 },
  { day: 2, start: 2.5, length: 1.2, name: 'Stats', color: 3 },
  { day: 3, start: 3.2, length: 1.6, name: 'Cloud Lab', color: 5 },
  { day: 1, start: 3.6, length: 1, name: 'Essay', color: 4 },
]

/** Hero illustration for the welcome screen: a tilted week card with two floating callouts. */
export default function SchedulePreview() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[340px] select-none px-3 py-8 lg:scale-[1.18]">
      <div className="-rotate-2 rounded-[1.75rem] border border-line bg-surface p-4 shadow-lg">
        <div className="mb-3">
          <span className="text-footnote font-semibold text-ink">Fall semester</span>
          <span className="ml-2 text-caption text-ink-muted">15 credits</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {DAYS.map(day => (
            <span key={day} className="text-center text-caption font-medium text-ink-muted">{day}</span>
          ))}
        </div>
        <div className="relative mt-2 grid grid-cols-5 gap-1.5" style={{ height: HOUR * 5 }}>
          {DAYS.map((day, index) => (
            <div key={day} className="relative rounded-lg bg-surface-raised">
              {BLOCKS.filter(block => block.day === index).map(block => (
                <div
                  key={`${block.name}-${block.start}`}
                  className={`absolute inset-x-0 overflow-hidden rounded-md px-1 py-1 ${COURSE_COLORS[block.color]}`}
                  style={{ top: block.start * HOUR, height: block.length * HOUR - 4 }}
                >
                  <span className="block text-[0.625rem] font-semibold leading-tight">{block.name}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="absolute -right-2 -top-3 flex rotate-3 items-center gap-2.5 rounded-2xl border border-line bg-elevated py-2 pl-2 pr-3.5 shadow-md">
        <ProgressRing value={0.75} size={38} strokeWidth={4} label="">
          <span className="text-caption font-semibold text-ink">75%</span>
        </ProgressRing>
        <span>
          <span className="block text-footnote font-semibold text-ink">Cloud cert</span>
          <span className="block text-caption text-ink-muted">3 of 4 courses</span>
        </span>
      </div>

      <div className="absolute -left-1 bottom-2 flex -rotate-1 items-center gap-2 rounded-full border border-line bg-elevated py-2 pl-2.5 pr-4 shadow-md">
        <CheckCircle2 size={18} className="text-success" />
        <span className="text-footnote font-semibold text-ink">No time conflicts</span>
      </div>
    </div>
  )
}
