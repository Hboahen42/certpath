import SegmentedControl from '../ui/SegmentedControl'

const VIEWS = [
  { id: '3day', label: '3 day' },
  { id: '5day', label: '5 day' },
  { id: 'week', label: 'Week' },
]

export default function CalendarViewSwitcher({ view, setView }) {
  return <SegmentedControl options={VIEWS} value={view} onChange={setView} ariaLabel="Calendar view" dense />
}
