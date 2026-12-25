/** Prompt bank list, add/edit actions, and sample thumbnail generation. */

import { useCallback, useEffect, useState } from 'react'

import { createPrompt, generatePromptSample, getPrompts, updatePrompt } from '../api/client'
import type { PromptCreatePayload, PromptEntry, PromptResponse, PromptUpdatePayload } from '../types'

function mapPrompt(row: PromptResponse): PromptEntry {
  return {
    id: row.id,
    label: row.label,
    tag: row.tag,
    prompt: row.prompt,
    version: row.version,
    sampleImageUrl: row.sample_image_url,
    sampleModelSlug: row.sample_model_slug,
    sampleProviderName: row.sample_provider_name,
    sampleCostUsd: row.sample_cost_usd,
    samplePromptVersion: row.sample_prompt_version,
  }
}

export function usePrompts() {
  const [prompts, setPrompts] = useState<PromptEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [generatingIds, setGeneratingIds] = useState<Record<string, boolean>>({})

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

  const generateSample = useCallback(async (id: string) => {
    setGeneratingIds((prev) => ({ ...prev, [id]: true }))
    try {
      const updated = mapPrompt(await generatePromptSample(id))
      setPrompts((prev) => prev.map((row) => (row.id === id ? updated : row)))
      return updated
    } finally {
      setGeneratingIds((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
    }
  }, [])

  return { prompts, loading, loadError, generatingIds, refresh, addPrompt, editPrompt, generateSample }
}
