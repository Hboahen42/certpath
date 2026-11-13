import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import TopBar from './TopBar'
import BottomNav from './BottomNav'
import ToastProvider from '../ui/ToastProvider'
import RecommendationsProvider from '../certifications/RecommendationsProvider'

const MOBILE_QUERY = '(max-width: 767px)'

// Top bar everywhere (logo + profile; plus section links from md up), tab bar on phones.
export default function AppLayout() {
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches)

  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY)
    const handleChange = (event) => setIsMobile(event.matches)
    query.addEventListener('change', handleChange)
    return () => query.removeEventListener('change', handleChange)
  }, [])

  // Toasts and the course-research watcher span every signed-in page (research keeps going after leaving
  // Certifications, and its "done" toast can appear anywhere).
  return (
    <ToastProvider>
      <RecommendationsProvider>
        <div className="flex h-[100dvh] min-w-0 flex-col overflow-hidden bg-canvas">
          <TopBar />

          <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <Outlet />
          </main>

          {isMobile && <BottomNav />}
        </div>
      </RecommendationsProvider>
    </ToastProvider>
  )
}
