/** Hash routing for the ranking views + focus management on change. Eval is the default screen. */

import { useCallback, useEffect, useRef, useState } from 'react'

export const VIEW_IDS = ['eval', 'roster', 'prompts', 'leaderboard', 'generate'] as const
export type ViewId = (typeof VIEW_IDS)[number]

function viewFromHash(): ViewId {
  const raw = window.location.hash.replace('#/', '').replace('#', '')
  return (VIEW_IDS as readonly string[]).includes(raw) ? (raw as ViewId) : 'eval'
}

export function useHashView(): [ViewId, (view: ViewId) => void] {
  const [view, setView] = useState<ViewId>(() => viewFromHash())

  const navigate = useCallback((next: ViewId) => {
    window.location.hash = next === 'eval' ? '#/' : `#/${next}`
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
