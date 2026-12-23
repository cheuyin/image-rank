/** Hash routing for the five views + focus management on view change (F1). */

import { useCallback, useEffect, useRef, useState } from 'react'

export const VIEW_IDS = ['dashboard', 'generate', 'prompts', 'eval', 'leaderboard'] as const
export type ViewId = (typeof VIEW_IDS)[number]

function viewFromHash(): ViewId {
  const raw = window.location.hash.replace('#/', '').replace('#', '')
  return (VIEW_IDS as readonly string[]).includes(raw) ? (raw as ViewId) : 'dashboard'
}

export function useHashView(): [ViewId, (view: ViewId) => void] {
  const [view, setView] = useState<ViewId>(() => viewFromHash())

  const navigate = useCallback((next: ViewId) => {
    window.location.hash = next === 'dashboard' ? '#/' : `#/${next}`
  }, [])

  useEffect(() => {
    const onHash = () => setView(viewFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Move focus to the new view's h1 after navigation (skip initial mount).
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    document.querySelector<HTMLElement>('main h1')?.focus()
  }, [view])

  return [view, navigate]
}
