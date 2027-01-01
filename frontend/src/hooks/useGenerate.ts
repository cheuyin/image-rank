/** State hook for the Generate page: catalog, endpoint options, cost estimate, async history. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { notifications } from '@mantine/notifications'

import {
  createTestGeneration,
  deleteTestGeneration,
  getImageModels,
  getModelEstimate,
  getModelOptions,
  listTestGenerations,
} from '../api/client'
import type {
  CostEstimateResponse,
  ImageModel,
  ModelOptionsResponse,
  TestGenerationResponse,
} from '../types'

interface PendingReuse {
  modelSlug: string
  aspectRatio: string | null
  resolution: string | null
  quality: string | null
}

interface OptionsState {
  slug: string
  data: ModelOptionsResponse | null
  error: string | null
}

interface EstimateState {
  key: string
  data: CostEstimateResponse | null
  error: string | null
}

function pickAspectRatio(current: string | null, available: string[]): string | null {
  if (available.length === 0) return null
  if (current && available.includes(current)) return current
  if (available.includes('4:3')) return '4:3'
  if (available.includes('1:1')) return '1:1'
  return available[0]
}

function pickResolution(current: string | null, available: string[]): string | null {
  if (available.length === 0) return null
  if (current && available.includes(current)) return current
  if (available.includes('2K')) return '2K'
  return available[0]
}

function pickQuality(current: string | null, available: string[]): string | null {
  if (available.length === 0) return null
  if (current && available.includes(current)) return current
  return null
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

export function useGenerate() {
  const [models, setModels] = useState<ImageModel[]>([])
  const [modelsLoading, setModelsLoading] = useState(true)
  const [modelsError, setModelsError] = useState<string | null>(null)

  const [modelSlug, setModelSlugState] = useState<string | null>(null)
  const [optionsState, setOptionsState] = useState<OptionsState | null>(null)

  const [aspectRatio, setAspectRatio] = useState<string | null>(null)
  const [resolution, setResolution] = useState<string | null>(null)
  const [quality, setQuality] = useState<string | null>(null)
  const [promptText, setPromptTextState] = useState('')
  const [modelError, setModelError] = useState<string | null>(null)
  const [promptError, setPromptError] = useState<string | null>(null)

  const [estimateState, setEstimateState] = useState<EstimateState | null>(null)

  const [submitting, setSubmitting] = useState(false)
  const [history, setHistory] = useState<TestGenerationResponse[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [deletingIds, setDeletingIds] = useState<Record<string, boolean>>({})
  const [nowMs, setNowMs] = useState(() => Date.now())

  const pendingReuseRef = useRef<PendingReuse | null>(null)

  const applyModels = useCallback((list: ImageModel[]) => {
    setModels(list)
    setModelSlugState((prev) => {
      if (prev !== null) return prev
      const preferred = list.find((m) => m.id === 'meta/muse-image-2')
      return preferred ? preferred.id : (list[0]?.id ?? null)
    })
  }, [])

  const applyHistory = useCallback((list: TestGenerationResponse[]) => {
    setHistory(list)
    setSelectedId((prev) => {
      if (prev && list.some((row) => row.id === prev)) return prev
      return list[0]?.id ?? null
    })
  }, [])

  const reloadModels = useCallback(async () => {
    setModelsLoading(true)
    setModelsError(null)
    try {
      applyModels(await getImageModels())
    } catch (error) {
      setModelsError(error instanceof Error ? error.message : String(error))
    } finally {
      setModelsLoading(false)
    }
  }, [applyModels])

  const reloadHistory = useCallback(
    async (silent = false) => {
      if (!silent) {
        setHistoryLoading(true)
        setHistoryError(null)
      }
      try {
        applyHistory(await listTestGenerations(100))
      } catch (error) {
        if (!silent) {
          setHistoryError(error instanceof Error ? error.message : String(error))
        }
      } finally {
        if (!silent) setHistoryLoading(false)
      }
    },
    [applyHistory],
  )

  useEffect(() => {
    let active = true
    getImageModels()
      .then((list) => {
        if (!active) return
        applyModels(list)
        setModelsError(null)
      })
      .catch((error: unknown) => {
        if (!active) return
        setModelsError(error instanceof Error ? error.message : String(error))
      })
      .finally(() => {
        if (active) setModelsLoading(false)
      })

    listTestGenerations(100)
      .then((list) => {
        if (!active) return
        applyHistory(list)
        setHistoryError(null)
      })
      .catch((error: unknown) => {
        if (!active) return
        setHistoryError(error instanceof Error ? error.message : String(error))
      })
      .finally(() => {
        if (active) setHistoryLoading(false)
      })

    return () => {
      active = false
    }
  }, [applyHistory, applyModels])

  useEffect(() => {
    if (!modelSlug) return
    const controller = new AbortController()

    getModelOptions(modelSlug, { signal: controller.signal })
      .then((next) => {
        if (controller.signal.aborted) return
        setOptionsState({ slug: modelSlug, data: next, error: null })
        const pending = pendingReuseRef.current
        if (pending && pending.modelSlug === modelSlug) {
          pendingReuseRef.current = null
          setAspectRatio(
            next.supports_aspect_ratio
              ? pickAspectRatio(pending.aspectRatio, next.aspect_ratios)
              : null,
          )
          setResolution(
            next.supports_resolution
              ? pickResolution(pending.resolution, next.resolutions)
              : null,
          )
          setQuality(
            next.supports_quality ? pickQuality(pending.quality, next.qualities) : null,
          )
        } else {
          setAspectRatio((prev) =>
            next.supports_aspect_ratio ? pickAspectRatio(prev, next.aspect_ratios) : null,
          )
          setResolution((prev) =>
            next.supports_resolution ? pickResolution(prev, next.resolutions) : null,
          )
          setQuality((prev) =>
            next.supports_quality ? pickQuality(prev, next.qualities) : null,
          )
        }
      })
      .catch((error: unknown) => {
        if (isAbortError(error) || controller.signal.aborted) return
        setOptionsState({
          slug: modelSlug,
          data: null,
          error: error instanceof Error ? error.message : String(error),
        })
      })

    return () => controller.abort()
  }, [modelSlug])

  const optionsLoading = Boolean(modelSlug && optionsState?.slug !== modelSlug)
  const options = optionsState?.slug === modelSlug ? optionsState.data : null
  const optionsError = optionsState?.slug === modelSlug ? optionsState.error : null

  const estimateQuery = useMemo(() => {
    if (!modelSlug || !options || options.model_slug !== modelSlug) return null
    const q = options.supports_quality ? quality : null
    const r = options.supports_resolution ? resolution : null
    const a = options.supports_aspect_ratio ? aspectRatio : null
    return {
      key: `${modelSlug}|${q ?? ''}|${r ?? ''}|${a ?? ''}`,
      model: modelSlug,
      quality: q,
      resolution: r,
      aspect_ratio: a,
    }
  }, [modelSlug, options, quality, resolution, aspectRatio])

  useEffect(() => {
    if (!estimateQuery) return
    const controller = new AbortController()
    const { key, model, quality: q, resolution: r, aspect_ratio: a } = estimateQuery

    getModelEstimate({ model, quality: q, resolution: r, aspect_ratio: a }, controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) {
          setEstimateState({ key, data: next, error: null })
        }
      })
      .catch((error: unknown) => {
        if (isAbortError(error) || controller.signal.aborted) return
        setEstimateState({
          key,
          data: null,
          error: error instanceof Error ? error.message : String(error),
        })
      })

    return () => controller.abort()
  }, [estimateQuery])

  const estimateLoading = Boolean(estimateQuery && estimateState?.key !== estimateQuery.key)
  const estimate =
    estimateQuery && estimateState?.key === estimateQuery.key ? estimateState.data : null
  const estimateError =
    estimateQuery && estimateState?.key === estimateQuery.key ? estimateState.error : null

  const hasActive = useMemo(
    () => history.some((row) => row.status === 'queued' || row.status === 'running'),
    [history],
  )

  useEffect(() => {
    if (!hasActive) return
    const pollTimer = window.setInterval(() => {
      void reloadHistory(true)
    }, 2000)
    const tickTimer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => {
      window.clearInterval(pollTimer)
      window.clearInterval(tickTimer)
    }
  }, [hasActive, reloadHistory])

  const setModelSlug = useCallback((next: string | null) => {
    setModelSlugState(next)
    setModelError(null)
  }, [])

  const setPromptText = useCallback((next: string) => {
    setPromptTextState(next)
    setPromptError(null)
  }, [])

  const submit = useCallback(async () => {
    let valid = true
    if (!modelSlug) {
      setModelError('Select a model to generate with.')
      valid = false
    }
    const trimmedPrompt = promptText.trim()
    if (!trimmedPrompt) {
      setPromptError('Enter a prompt to generate.')
      valid = false
    } else if (trimmedPrompt.length > 4000) {
      setPromptError('Prompt must be 4000 characters or fewer.')
      valid = false
    }
    if (!valid || !modelSlug) return

    setSubmitting(true)
    try {
      const created = await createTestGeneration({
        model_slug: modelSlug,
        prompt_text: trimmedPrompt,
        aspect_ratio: options?.supports_aspect_ratio ? aspectRatio : null,
        resolution: options?.supports_resolution ? resolution : null,
        quality: options?.supports_quality ? quality : null,
      })
      setHistory((prev) => [created, ...prev.filter((row) => row.id !== created.id)])
      setSelectedId(created.id)
      setNowMs(Date.now())
    } catch (error) {
      notifications.show({
        title: 'Could not start generation',
        message: error instanceof Error ? error.message : String(error),
        color: 'red',
      })
    } finally {
      setSubmitting(false)
    }
  }, [aspectRatio, modelSlug, options, promptText, quality, resolution])

  const reuseSettings = useCallback(
    (item: TestGenerationResponse) => {
      setPromptTextState(item.prompt_text)
      setPromptError(null)
      setModelError(null)
      if (item.model_slug === modelSlug && options?.model_slug === item.model_slug) {
        setAspectRatio(
          options.supports_aspect_ratio
            ? pickAspectRatio(item.aspect_ratio, options.aspect_ratios)
            : null,
        )
        setResolution(
          options.supports_resolution
            ? pickResolution(item.resolution, options.resolutions)
            : null,
        )
        setQuality(
          options.supports_quality ? pickQuality(item.quality, options.qualities) : null,
        )
      } else {
        pendingReuseRef.current = {
          modelSlug: item.model_slug,
          aspectRatio: item.aspect_ratio,
          resolution: item.resolution,
          quality: item.quality,
        }
        setModelSlugState(item.model_slug)
      }
      notifications.show({
        title: 'Settings loaded',
        message: item.model_slug,
        color: 'green',
      })
    },
    [modelSlug, options],
  )

  const deleteItem = useCallback(async (id: string) => {
    setDeletingIds((prev) => ({ ...prev, [id]: true }))
    try {
      await deleteTestGeneration(id)
      setHistory((prev) => {
        const next = prev.filter((row) => row.id !== id)
        setSelectedId((cur) => (cur === id ? (next[0]?.id ?? null) : cur))
        return next
      })
    } catch (error) {
      notifications.show({
        title: 'Could not delete test image',
        message: error instanceof Error ? error.message : String(error),
        color: 'red',
      })
    } finally {
      setDeletingIds((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
    }
  }, [])

  const selectedItem = useMemo(
    () => history.find((row) => row.id === selectedId) ?? null,
    [history, selectedId],
  )

  return {
    models,
    modelsLoading,
    modelsError,
    reloadModels,
    modelSlug,
    setModelSlug,
    options,
    optionsLoading,
    optionsError,
    aspectRatio,
    setAspectRatio,
    resolution,
    setResolution,
    quality,
    setQuality,
    promptText,
    setPromptText,
    modelError,
    promptError,
    estimate,
    estimateLoading,
    estimateError,
    submitting,
    submit,
    history,
    historyLoading,
    historyError,
    reloadHistory,
    selectedItem,
    selectItem: setSelectedId,
    reuseSettings,
    deleteItem,
    deletingIds,
    nowMs,
  }
}
