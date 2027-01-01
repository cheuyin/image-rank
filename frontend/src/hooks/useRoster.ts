/**
 * Roster league state, owned by the shell so the sidebar badge is live.
 * Mount renders immediately from local SQLite; catalog discovery runs in the
 * background and reloads only if new candidates or retirements appear.
 */

import { useCallback, useEffect, useState } from 'react'
import { notifications } from '@mantine/notifications'

import {
  approveQualify,
  dismissProposal,
  getRoster,
  getRosterCatalog,
  listProposals,
  previewQualify,
  refreshRoster,
  retireRosterEntry,
  updateRosterSettings,
} from '../api/client'
import type {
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
  retireEntry: (entryId: string) => Promise<void>
}

const DEFAULT_SETTINGS: RosterSettingsResponse = {
  target_size: 9,
  require_2k: true,
  max_price_usd: 0.03,
}

export function useRoster(): RosterState {
  const [entries, setEntries] = useState<RosterEntryResponse[]>([])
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
    setSettings(
      roster.settings ?? {
        target_size: roster.target_size,
        require_2k: true,
        max_price_usd: 0.03,
      },
    )
    setProposals(props)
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
    Promise.all([getRoster(), listProposals()])
      .then(([roster, props]) => {
        if (cancelled) return
        setEntries(roster.entries)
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

  const retireEntry = useCallback(
    async (entryId: string) => {
      await retireRosterEntry(entryId)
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
    retireEntry,
  }
}
