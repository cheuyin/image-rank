/** Live model catalog for the checklist; mock fixtures are the offline fallback. */

import { useEffect, useMemo, useState } from 'react'

import { getImageModels } from '../api/client'
import type { ChecklistModel } from '../components/ModelChecklist'
import { MOCK_MODELS } from '../mock/data'
import type { ImageModel } from '../types'

export function useModelCatalog(): { models: ChecklistModel[]; live: boolean } {
  const [liveModels, setLiveModels] = useState<ImageModel[] | null>(null)

  useEffect(() => {
    let cancelled = false
    getImageModels()
      .then((models) => {
        if (!cancelled) setLiveModels(models)
      })
      .catch(() => {
        if (!cancelled) setLiveModels(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const models = useMemo<ChecklistModel[]>(() => {
    if (liveModels) {
      return liveModels.map((m) => {
        const known = MOCK_MODELS.find((k) => k.id === m.id)
        return {
          id: m.id,
          name: known?.name ?? m.name,
          detail: known
            ? `${known.provider} · ${known.latencySeconds}s`
            : 'via OpenRouter',
        }
      })
    }
    return MOCK_MODELS.map((m) => ({
      id: m.id,
      name: m.name,
      detail: `${m.provider} · ${m.latencySeconds}s`,
    }))
  }, [liveModels])

  return { models, live: liveModels !== null }
}
