/**
 * Roster league state, owned by the shell so the sidebar badge is live.
 * Mounting syncs the catalog (discovery diff → suggestions, auto-retires),
 * then loads entries/proposals. Actions reload after mutating.
 */

import { useCallback, useEffect, useState } from 'react'

import {
  addLab,
  approveQualify,
  dismissProposal,
  getImageModels,
  getRoster,
  getRosterCatalog,
  listProposals,
  previewQualify,
  refreshRoster,
  removeLab,
  updateRosterSettings,
} from '../api/client'
import { notifications } from '@mantine/notifications'
import type {
  CatalogLab,
  CatalogModelResponse,
  QualifyPreviewResponse,
  RosterEntryResponse,
  RosterProposalResponse,
  RosterSettingsResponse,
  RosterSettingsUpdatePayload,
} from '../types'

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export interface RosterState {
  entries: RosterEntryResponse[]
  labs: string[]
  catalogLabs: CatalogLab[]
  catalogEntries: CatalogModelResponse[]
  catalogLoading: boolean
  catalogError: string | null
  proposals: RosterProposalResponse[]
  targetSize: number
  settings: RosterSettingsResponse
  loading: boolean
  loadError: string | null
  pendingCount: number
  refresh: () => Promise<void>
  updateSettings: (patch: RosterSettingsUpdatePayload) => Promise<void>
  loadCatalog: (options?: { require_2k?: boolean; max_price_usd?: number | null }) => Promise<void>
  previewQualify: (proposalId: string) => Promise<QualifyPreviewResponse>
  approveQualify: (proposalId: string) => Promise<void>
  dismissProposal: (proposalId: string) => Promise<void>
  dismissMany: (proposalIds: string[]) => Promise<void>
  addLab: (lab: string) => Promise<void>
  removeLab: (lab: string) => Promise<void>
}

const DEFAULT_SETTINGS: RosterSettingsResponse = {
  target_size: 9,
  require_2k: true,
  max_price_usd: 0.03,
}

export function useRoster(): RosterState {
  const [entries, setEntries] = useState<RosterEntryResponse[]>([])
  const [labs, setLabs] = useState<string[]>([])
  const [catalogLabs, setCatalogLabs] = useState<CatalogLab[]>([])
  const [catalogEntries, setCatalogEntries] = useState<CatalogModelResponse[]>([])
  const [catalogLoading, setCatalogLoading] = useState(false)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [proposals, setProposals] = useState<RosterProposalResponse[]>([])
  const [settings, setSettings] = useState<RosterSettingsResponse>(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const loadAll = useCallback(async () => {
    const [roster, props] = await Promise.all([getRoster(), listProposals()])
    setEntries(roster.entries)
    setLabs(roster.labs)
    setSettings(
      roster.settings ?? {
        target_size: roster.target_size,
        require_2k: true,
        max_price_usd: 0.03,
      },
    )
    setProposals(props)
    // Catalog labs for the picker: derivation failure must not break the roster.
    try {
      const models = await getImageModels()
      const counts = new Map<string, number>()
      for (const model of models) {
        const lab = model.id.split('/')[0]
        counts.set(lab, (counts.get(lab) ?? 0) + 1)
      }
      const watched = new Set(roster.labs)
      setCatalogLabs(
        [...counts.entries()]
          .map(([lab, modelCount]) => ({ lab, modelCount, watched: watched.has(lab) }))
          .sort((a, b) => b.modelCount - a.modelCount || a.lab.localeCompare(b.lab)),
      )
    } catch {
      setCatalogLabs([])
    }
  }, [])

  function notifySync(sync: Awaited<ReturnType<typeof refreshRoster>>) {
    if (sync.proposals_created > 0) {
      notifications.show({
        title: `${sync.proposals_created} new qualifying candidate(s)`,
        message: 'Review them in the Roster inbox.',
      })
    }
    if (sync.retired.length > 0) {
      notifications.show({
        title: 'Auto-retired from roster',
        message: sync.retired.join(', '),
        color: 'yellow',
      })
    }
  }

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      notifySync(await refreshRoster())
      await loadAll()
      setLoadError(null)
    } catch (error) {
      setLoadError(errorText(error))
    } finally {
      setLoading(false)
    }
  }, [loadAll])

  useEffect(() => {
    let cancelled = false
    // Render local roster immediately; check OpenRouter for new models in the background.
    Promise.all([getRoster(), listProposals()])
      .then(([roster, props]) => {
        if (cancelled) return
        setEntries(roster.entries)
        setLabs(roster.labs)
        setSettings(
          roster.settings ?? {
            target_size: roster.target_size,
            require_2k: true,
            max_price_usd: 0.03,
          },
        )
        setProposals(props)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(errorText(error))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    refreshRoster()
      .then(async (sync) => {
        if (cancelled) return
        notifySync(sync)
        if (sync.proposals_created > 0 || sync.retired.length > 0) {
          await loadAll()
        }
      })
      .catch(() => {
        // Background discovery failure must not hide the local roster.
      })

    return () => {
      cancelled = true
    }
  }, [loadAll])

  const preview = useCallback(async (proposalId: string) => {
    return previewQualify(proposalId)
  }, [])

  const approve = useCallback(
    async (proposalId: string) => {
      await approveQualify(proposalId)
      await loadAll()
    },
    [loadAll],
  )

  const dismiss = useCallback(
    async (proposalId: string) => {
      await dismissProposal(proposalId)
      await loadAll()
    },
    [loadAll],
  )

  const dismissMany = useCallback(
    async (proposalIds: string[]) => {
      await Promise.all(proposalIds.map((id) => dismissProposal(id)))
      await loadAll()
    },
    [loadAll],
  )

  const addLabAction = useCallback(
    async (lab: string) => {
      await addLab(lab)
      await loadAll()
    },
    [loadAll],
  )

  const removeLabAction = useCallback(
    async (lab: string) => {
      await removeLab(lab)
      await loadAll()
    },
    [loadAll],
  )

  const updateSettingsAction = useCallback(async (patch: RosterSettingsUpdatePayload) => {
    const updated = await updateRosterSettings(patch)
    setSettings(updated)
  }, [])

  const loadCatalog = useCallback(
    async (options?: { require_2k?: boolean; max_price_usd?: number | null }) => {
      setCatalogLoading(true)
      try {
        const items = await getRosterCatalog(options)
        setCatalogEntries(items)
        setCatalogError(null)
      } catch (error) {
        setCatalogError(errorText(error))
      } finally {
        setCatalogLoading(false)
      }
    },
    [],
  )

  const pendingCount = proposals.filter(
    (p) => p.kind === 'candidate' && p.status === 'pending',
  ).length

  return {
    entries,
    labs,
    catalogLabs,
    catalogEntries,
    catalogLoading,
    catalogError,
    proposals,
    targetSize: settings.target_size,
    settings,
    loading,
    loadError,
    pendingCount,
    refresh,
    updateSettings: updateSettingsAction,
    loadCatalog,
    previewQualify: preview,
    approveQualify: approve,
    dismissProposal: dismiss,
    dismissMany,
    addLab: addLabAction,
    removeLab: removeLabAction,
  }
}
