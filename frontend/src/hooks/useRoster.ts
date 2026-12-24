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
  listProposals,
  previewQualify,
  refreshRoster,
  removeLab,
} from '../api/client'
import { toaster } from '../components/ui/toaster'
import type {
  CatalogLab,
  QualifyPreviewResponse,
  RosterEntryResponse,
  RosterProposalResponse,
} from '../types'

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export interface RosterState {
  entries: RosterEntryResponse[]
  labs: string[]
  catalogLabs: CatalogLab[]
  proposals: RosterProposalResponse[]
  targetSize: number
  loading: boolean
  loadError: string | null
  pendingCount: number
  refresh: () => Promise<void>
  previewQualify: (proposalId: string) => Promise<QualifyPreviewResponse>
  approveQualify: (proposalId: string) => Promise<void>
  dismissProposal: (proposalId: string) => Promise<void>
  dismissMany: (proposalIds: string[]) => Promise<void>
  addLab: (lab: string) => Promise<void>
  removeLab: (lab: string) => Promise<void>
}

export function useRoster(): RosterState {
  const [entries, setEntries] = useState<RosterEntryResponse[]>([])
  const [labs, setLabs] = useState<string[]>([])
  const [catalogLabs, setCatalogLabs] = useState<CatalogLab[]>([])
  const [proposals, setProposals] = useState<RosterProposalResponse[]>([])
  const [targetSize, setTargetSize] = useState(7)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const loadAll = useCallback(async () => {
    const [roster, props] = await Promise.all([getRoster(), listProposals()])
    setEntries(roster.entries)
    setLabs(roster.labs)
    setTargetSize(roster.target_size)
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
      toaster.create({
        title: `${sync.proposals_created} new qualifying candidate(s)`,
        description: 'Review them in the Roster inbox.',
        type: 'info',
      })
    }
    if (sync.retired.length > 0) {
      toaster.create({
        title: 'Auto-retired from roster',
        description: sync.retired.join(', '),
        type: 'warning',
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
    refreshRoster()
      .then(async (sync) => {
        if (cancelled) return
        notifySync(sync)
        await loadAll()
        if (!cancelled) setLoadError(null)
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(errorText(error))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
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

  const pendingCount = proposals.filter(
    (p) => p.kind === 'candidate' && p.status === 'pending',
  ).length

  return {
    entries,
    labs,
    catalogLabs,
    proposals,
    targetSize,
    loading,
    loadError,
    pendingCount,
    refresh,
    previewQualify: preview,
    approveQualify: approve,
    dismissProposal: dismiss,
    dismissMany,
    addLab: addLabAction,
    removeLab: removeLabAction,
  }
}
