import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, CalendarPlus, Loader2, RefreshCw, SearchX, Settings } from 'lucide-react'
import FormAlert from '../components/auth/FormAlert'
import ConfirmSheet from '../components/ui/ConfirmSheet'
import KeyRequired from '../components/certifications/KeyRequired'
import AiSettingsSheet from '../components/certifications/AiSettingsSheet'
import CertificationCard from '../components/certifications/CertificationCard'
import CertificationChat from '../components/certifications/CertificationChat'
import { useCertificationChat } from '../hooks/useCertificationChat'
import { useResearchSharing } from '../hooks/useResearchSharing'
import SharingChoiceCard from '../components/certifications/SharingChoiceCard'
import { askAboutText } from '../features/certifications/chat'
import ResearchStatusCard from '../components/certifications/ResearchStatusCard'
import { useAiKey } from '../hooks/useAiKey'
import { useRecommendations } from '../hooks/useRecommendations'
import { usePlannedCourses } from '../hooks/usePlannedCourses'
import { useSemesters } from '../hooks/useSemesters'
import { useTakenCourses } from '../hooks/useTakenCourses'
import { aiProviderName } from '../features/certifications/aiProviders'
import { aiErrorMessage } from '../features/certifications/aiErrors'
import {
  buildCertificationCards,
  countStudentCourses,
  rowsForStudentCourses,
} from '../features/certifications/buildCertificationCards'

function basedOnText({ total, onCalendar, taken }) {
  const courses = `${total} ${total === 1 ? 'course' : 'courses'}`
  if (taken === 0) return `Suggested from the ${courses} on your calendar.`
  if (onCalendar === 0) return `Suggested from ${courses} you've already taken.`
  return `Suggested from ${courses}: ${onCalendar} on your calendar and ${taken} you've already taken.`
}

/**
 * Certifications (PRP ai-certs-4). Needs the student's own Claude or ChatGPT key: without one, KeyRequired.
 * With one, each visit asks the backend to research any new courses (RecommendationsProvider, app-wide) and shows a
 * card per certification, built from finished research as it arrives. "I've taken this" adds earlier coursework.
 */
export default function CertificationsPage() {
  const ai = useAiKey()
  const research = useRecommendations()
  const planned = usePlannedCourses()
  const plan = useSemesters()
  const taken = useTakenCourses()
  const [settings, setSettings] = useState({ isOpen: false, key: 0 })
  const openSettings = () => setSettings(previous => ({ isOpen: true, key: previous.key + 1 }))
  const closeSettings = () => setSettings(previous => ({ ...previous, isOpen: false }))

  const { start, reset, refresh } = research
  // Each visit with a key: research new courses (free when nothing is new). Removing the key forgets the results.
  useEffect(() => {
    if (ai.status !== 'ready') return
    if (ai.hasKey) start()
    else reset()
  }, [ai.status, ai.hasKey, start, reset])

  const cards = useMemo(
    () => buildCertificationCards(research.rows, planned.courses, plan.semesters, taken.courses),
    [research.rows, planned.courses, plan.semesters, taken.courses]
  )
  const counts = useMemo(
    () => countStudentCourses(planned.courses, plan.semesters, taken.courses),
    [planned.courses, plan.semesters, taken.courses]
  )
  const currentRows = useMemo(
    () => rowsForStudentCourses(research.rows, planned.courses, plan.semesters, taken.courses),
    [research.rows, planned.courses, plan.semesters, taken.courses]
  )

  const markTaken = async (course) => {
    const { error } = await taken.add({ courseCode: course.code, title: course.title })
    if (error) return "Couldn't save that. Try again."
    refresh() // a newly taken course gets looked up too
    return null
  }
  const [isConfirmingRedo, setIsConfirmingRedo] = useState(false)
  const redoAll = () => {
    setIsConfirmingRedo(false)
    refresh({ redoAll: true })
  }
  // A new or replaced key picks up where the old one stopped: courses that failed (e.g. out of credit) are looked up
  // again with it. Finished courses are kept. (A first-ever key needs nothing here: the visit effect starts research.)
  const saveKey = async (provider, apiKey) => {
    const hadKey = ai.hasKey
    const result = await ai.save(provider, apiKey)
    if (!result?.error && hadKey) refresh({ retryFailed: true })
    return result
  }
  // Shared course results (opt-in). Turning it on fills in courses other students already looked up, for free.
  const sharing = useResearchSharing()
  const changeSharing = async (enabled) => {
    const result = await sharing.set(enabled)
    if (!result.error && enabled && ai.hasKey) refresh()
    return result
  }
  const chat = useCertificationChat()
  const [isChatOpen, setIsChatOpen] = useState(false)
  const askAbout = (card) => {
    setIsChatOpen(true)
    chat.send(askAboutText(card), card.slug)
  }
  const unmarkTaken = async (code) => {
    const { error } = await taken.remove(code)
    return error ? "Couldn't save that. Try again." : null
  }

  const needsKey = ai.status === 'ready' && !ai.hasKey
  const coursesLoading = planned.status === 'loading' || plan.status === 'loading' || taken.status === 'loading'
  const researchLoading = research.status === 'idle' || research.status === 'loading'
  const showCards = ai.status === 'ready' && ai.hasKey

  return (
    // Scrolls without a visible scroll bar (scrollbar-none in index.css).
    <div className="scrollbar-none flex h-full min-h-0 flex-col overflow-y-auto bg-canvas">
      <header className="shrink-0 px-4 pb-2 pt-4 sm:px-6 md:pt-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-row bg-accent-soft text-accent">
            <Award size={20} strokeWidth={1.8} aria-hidden="true" />
          </span>
          {/* min-w-48: on phones the AI settings chip wraps to its own line instead of squeezing the title. */}
          <div className="min-w-48 flex-1">
            <h1 className="text-title text-ink sm:text-large-title">Certifications</h1>
            {showCards && counts.total > 0 && <p className="text-footnote text-ink-muted">{basedOnText(counts)}</p>}
          </div>
          {ai.hasKey && (
            <button
              type="button"
              onClick={openSettings}
              aria-label={`AI settings: ${aiProviderName(ai.keyStatus.provider)}, using your API key`}
              className="pressable inline-flex h-10 items-center gap-2 rounded-full bg-accent-soft px-3.5 text-footnote font-semibold text-accent hover:brightness-95"
            >
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-success" />
              {aiProviderName(ai.keyStatus.provider)} · your key
              <Settings size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {/* The key-required card is centered in the space under the header; on short screens it starts at the top
          and the page scrolls. Other states flow from the top. */}
      <div className={`mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 sm:px-6 ${needsKey ? 'justify-center py-6' : 'pb-24'}`}>
        {ai.status === 'loading' && (
          <p role="status" className="flex items-center gap-2 py-10 text-body text-ink-muted">
            <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Checking your AI settings…
          </p>
        )}
        {ai.status === 'error' && (
          <div className="space-y-3 py-6">
            <FormAlert>{aiErrorMessage(ai.error)}</FormAlert>
            <button type="button" onClick={ai.reload} className="app-button-secondary">Try again</button>
          </div>
        )}
        {needsKey && <KeyRequired onAddKey={openSettings} />}

        {showCards && (
          <>
            {research.status === 'error' && (
              <div className="space-y-3">
                <FormAlert>{aiErrorMessage(research.error)}</FormAlert>
                <button type="button" onClick={() => refresh()} className="app-button-secondary">Try again</button>
              </div>
            )}

            {!coursesLoading && counts.total === 0 && (
              <section className="rounded-card border border-line bg-surface px-6 py-10 text-center shadow-sm">
                <CalendarPlus className="mx-auto mb-3 text-accent" size={28} strokeWidth={1.8} aria-hidden="true" />
                <h2 className="text-headline text-ink">Add classes to get recommendations</h2>
                <p className="mx-auto mt-1 max-w-sm text-footnote text-ink-muted">
                  CertPath suggests certifications from the courses on your schedule.
                </p>
                <Link to="/" className="app-button-primary mt-5 inline-flex">Go to Schedule</Link>
              </section>
            )}

            {sharing.status === 'ready' && sharing.value === null && counts.total > 0 && (
              <SharingChoiceCard onChoose={changeSharing} />
            )}

            <ResearchStatusCard
              rows={currentRows}
              providerName={aiProviderName(ai.keyStatus.provider)}
              onRetry={() => refresh({ retryFailed: true, confirmed: true })}
              onOpenSettings={openSettings}
              needsConfirmation={research.needsConfirmation}
              onApprove={research.approve}
              sharing={sharing.value}
            />

            {counts.total > 0 && cards.length === 0 && (researchLoading || coursesLoading) && research.pending === 0 && (
              <p role="status" className="flex items-center gap-2 py-6 text-body text-ink-muted">
                <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Loading your recommendations…
              </p>
            )}

            {counts.total > 0 && cards.length === 0 && research.status === 'ready' && research.pending === 0 && !coursesLoading
              && research.needsConfirmation.length === 0 && (
              <section className="rounded-card border border-line bg-surface px-6 py-10 text-center shadow-sm">
                <SearchX className="mx-auto mb-3 text-ink-faint" size={28} strokeWidth={1.8} aria-hidden="true" />
                <h2 className="text-headline text-ink">No computer certifications matched yet</h2>
                <p className="mx-auto mt-1 max-w-sm text-footnote text-ink-muted">
                  None of your courses lined up with a computing certification. Add more classes, or mark courses
                  you&apos;ve already taken.
                </p>
              </section>
            )}

            {cards.length > 0 && (
              <section aria-label="Recommended certifications" className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-footnote font-semibold text-ink-muted">Recommended for you</h2>
                  <button
                    type="button"
                    onClick={() => setIsConfirmingRedo(true)}
                    disabled={currentRows.some(row => row.status === 'pending')}
                    className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-footnote font-medium text-accent hover:bg-accent-soft disabled:opacity-50"
                  >
                    <RefreshCw size={14} aria-hidden="true" />
                    Look up again
                  </button>
                </div>
                {/* 1 card per row on phones, 2 on medium screens, 3 on large ones. */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {cards.map(card => (
                    <CertificationCard
                      key={card.slug}
                      card={card}
                      onMarkTaken={markTaken}
                      onUnmarkTaken={unmarkTaken}
                      onAsk={askAbout}
                    />
                  ))}
                </div>
                <p className="pt-2 text-caption text-ink-muted">
                  Suggestions are AI-generated from public exam objectives and course descriptions. They aren&apos;t
                  official requirements; check the certification&apos;s own page before you plan around it.
                </p>
              </section>
            )}
          </>
        )}
      </div>

      {showCards && (
        <CertificationChat
          chat={chat}
          isOpen={isChatOpen}
          onOpen={() => setIsChatOpen(true)}
          onClose={() => setIsChatOpen(false)}
          providerName={aiProviderName(ai.keyStatus.provider)}
          cards={cards}
          onOpenSettings={openSettings}
        />
      )}

      <ConfirmSheet
        isOpen={isConfirmingRedo}
        title="Look up your courses again?"
        message={`CertPath will research your ${counts.total} ${counts.total === 1 ? 'course' : 'courses'} again with your ${aiProviderName(ai.keyStatus.provider)} key to refresh the recommendations and their explanations, instead of reusing saved or shared results. That's about 2 AI requests per course, billed to your key. Your current cards are replaced as the new results come in.`}
        confirmLabel="Look up again"
        onCancel={() => setIsConfirmingRedo(false)}
        onConfirm={redoAll}
      />

      <AiSettingsSheet
        key={`ai-settings-${settings.key}`}
        isOpen={settings.isOpen}
        onClose={closeSettings}
        keyStatus={ai.keyStatus}
        onSave={saveKey}
        sharing={sharing}
        onSharingChange={changeSharing}
        onRemove={ai.remove}
      />
    </div>
  )
}
