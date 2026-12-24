/** Prompt bank list + add/edit actions over the prompts API. */

import { useCallback, useEffect, useState } from 'react'

import { createPrompt, getPrompts, updatePrompt } from '../api/client'
import type { PromptCreatePayload, PromptEntry, PromptResponse, PromptUpdatePayload } from '../types'

function mapPrompt(row: PromptResponse): PromptEntry {
  return {
    id: row.id,
    label: row.label,
    prompt: row.prompt,
    heldOut: row.held_out,
    version: row.version,
  }
}

export function usePrompts() {
  const [prompts, setPrompts] = useState<PromptEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      setPrompts((await getPrompts()).map(mapPrompt))
      setLoadError(null)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    getPrompts()
      .then((rows) => {
        if (cancelled) return
        setPrompts(rows.map(mapPrompt))
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : String(error))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const addPrompt = useCallback(
    async (payload: PromptCreatePayload) => {
      await createPrompt(payload)
      await refresh()
    },
    [refresh],
  )

  const editPrompt = useCallback(
    async (id: string, payload: PromptUpdatePayload) => {
      await updatePrompt(id, payload)
      await refresh()
    },
    [refresh],
  )

  return { prompts, loading, loadError, refresh, addPrompt, editPrompt }
}
