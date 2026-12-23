/** Generate draft + frozen generations, shell-owned and persisted (F2). */

import { useCallback, useEffect, useState } from 'react'

import { MOCK_MODELS, PROMPT_PRESETS } from '../mock/data'
import type { GenerateDraft, MockGeneration } from '../types'
import { loadJson, saveJson } from '../utils/storage'

const DRAFT_KEY = 'evalrig:generate-draft-v1'

const DEFAULT_DRAFT: GenerateDraft = {
  presetId: PROMPT_PRESETS[0].id,
  prompt: PROMPT_PRESETS[0].prompt,
  modelIds: [MOCK_MODELS[0].id],
  aspect: '16:9',
  resolution: '2K',
  seed: '42',
  count: '2',
}

interface PersistedGenerateState {
  draft: GenerateDraft
  generations: MockGeneration[]
}

const fallbackState = (): PersistedGenerateState => ({ draft: DEFAULT_DRAFT, generations: [] })

export function useGenerateState() {
  const [persisted] = useState<PersistedGenerateState>(() => loadJson(DRAFT_KEY, fallbackState))
  const [draft, setDraft] = useState<GenerateDraft>(persisted.draft)
  const [generations, setGenerations] = useState<MockGeneration[]>(persisted.generations)

  useEffect(() => {
    saveJson(DRAFT_KEY, { draft, generations } satisfies PersistedGenerateState)
  }, [draft, generations])

  const patchDraft = useCallback((patch: Partial<GenerateDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
  }, [])

  return { draft, generations, setGenerations, patchDraft }
}
