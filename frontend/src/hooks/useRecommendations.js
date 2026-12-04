import { useContext } from 'react'
import { RecommendationsContext } from '../features/certifications/recommendationsContext'

/** The student's course research, shared across pages. See features/certifications/recommendationsContext.js. */
export function useRecommendations() {
  return useContext(RecommendationsContext)
}
