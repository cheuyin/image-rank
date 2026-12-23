/** Live prompt bank from the backend; mock fixtures are the offline fallback. */

import { useEffect, useState } from 'react'

import { getPrompts } from '../api/client'
import { PROMPT_PRESETS, type BankPrompt } from '../mock/data'

export function usePromptBank(): { prompts: BankPrompt[]; live: boolean } {
  const [livePrompts, setLivePrompts] = useState<BankPrompt[] | null>(null)

  useEffect(() => {
    let cancelled = false
    getPrompts()
      .then((rows) => {
        if (cancelled) return
        setLivePrompts(
          rows.map((row) => ({
            id: row.id,
            label: row.label,
            category: row.category as BankPrompt['category'],
            prompt: row.prompt,
            heldOut: row.held_out,
          })),
        )
      })
      .catch(() => {
        if (!cancelled) setLivePrompts(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return livePrompts
    ? { prompts: livePrompts, live: true }
    : { prompts: PROMPT_PRESETS, live: false }
}
