/** Placeholder shapes for the Schedule page while semesters and courses load. */
export default function ScheduleSkeleton() {
  const block = 'animate-pulse rounded-card bg-fill-strong'
  return (
    <div role="status" aria-busy="true" className="flex h-full min-h-0 flex-col gap-4 bg-canvas px-4 pb-3 pt-4 sm:px-5 md:px-6">
      <span className="sr-only">Loading your schedule</span>
      <div className="flex items-center justify-between gap-4" aria-hidden="true">
        <div className="space-y-2">
          <div className={`${block} h-8 w-56 rounded-row`} />
          <div className={`${block} h-4 w-72 max-w-[60vw] rounded-row`} />
        </div>
        <div className={`${block} h-10 w-32 rounded-full`} />
      </div>
      <div className={`${block} h-20`} aria-hidden="true" />
      <div className={`${block} min-h-[20rem] flex-1`} aria-hidden="true" />
    </div>
  )
}
