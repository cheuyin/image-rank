/**
 * Dashboard data: live catalog/prompt counts (fixture fallback via their
 * hooks), stored-generation count, per-category leaders, and recent runs
 * with a real retry (re-create the run with its frozen parameters).
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { createRun, getLeaderboard, listGenerations, listRuns } from '../api/client'
import { toaster } from '../components/ui/toaster'
import { CATEGORIES, type CategoryWinRate, type RecentRun } from '../mock/data'
import type { RunResponse } from '../types'
import { displayModelName } from '../utils/mapLeaderboard'
import { mapApiRun } from '../utils/mapRun'
import { useModelCatalog } from './useModelCatalog'
import { usePromptBank } from './usePromptBank'

const GENERATION_COUNT_LIMIT = 1000

function categoryRows(board: Awaited<ReturnType<typeof getLeaderboard>>): CategoryWinRate[] {
  const rows: CategoryWinRate[] = []
  for (const category of CATEGORIES) {
    const pairsRated = board.category_pairs[category] ?? 0
    if (pairsRated === 0) continue
    const contenders = board.entries
      .map((entry) => ({
        name: displayModelName(entry.model_slug),
        winRate: entry.categories.find((s) => s.category === category)?.win_rate ?? null,
      }))
      .filter((c) => c.winRate !== null)
      .sort((a, b) => (b.winRate ?? 0) - (a.winRate ?? 0))
    const leader = contenders[0]
    if (!leader || leader.winRate === null) continue
    const runnerUp = contenders[1]
    rows.push({
      category,
      leader: leader.name,
      winRate: leader.winRate,
      runnerUp: runnerUp?.name ?? 'no runner-up',
      runnerUpWinRate: runnerUp?.winRate ?? 0,
      pairsRated,
    })
  }
  return rows
}

export function useDashboardData() {
  const { models, live: modelsLive } = useModelCatalog()
  const { prompts, live: promptsLive } = usePromptBank()
  const [generationsCount, setGenerationsCount] = useState<number | null>(null)
  const [winRates, setWinRates] = useState<CategoryWinRate[]>([])
  const [runs, setRuns] = useState<RecentRun[]>([])
  const [offline, setOffline] = useState(false)
  const rawRuns = useRef<RunResponse[]>([])

  const loadRuns = useCallback(async () => {
    const fetched = await listRuns(10)
    rawRuns.current = fetched
    setRuns(fetched.map(mapApiRun))
  }, [])

  useEffect(() => {
    let cancelled = false
    listGenerations(undefined, GENERATION_COUNT_LIMIT)
      .then((gens) => {
        if (!cancelled) setGenerationsCount(gens.length)
      })
      .catch(() => {
        if (!cancelled) setOffline(true)
      })
    getLeaderboard()
      .then((board) => {
        if (!cancelled) setWinRates(categoryRows(board))
      })
      .catch(() => {
        if (!cancelled) setOffline(true)
      })
    listRuns(10)
      .then((fetched) => {
        if (cancelled) return
        rawRuns.current = fetched
        setRuns(fetched.map(mapApiRun))
      })
      .catch(() => {
        if (!cancelled) setOffline(true)
      })
    return () => {
      cancelled = true
    }
  }, [loadRuns])

  const retryRun = useCallback(
    async (runId: string) => {
      const original = rawRuns.current.find((r) => r.id === runId)
      if (!original) return
      try {
        await createRun({
          prompt_id: original.prompt_id,
          prompt_text: original.prompt_text,
          category: original.category,
          aspect_ratio: original.aspect_ratio,
          resolution: original.resolution,
          count: original.count,
          model_slugs: original.model_slugs,
        })
        await loadRuns()
        toaster.create({
          title: 'Retry queued',
          description: 'The run was re-created with its frozen prompt and models.',
          type: 'success',
        })
      } catch (error) {
        toaster.create({
          title: 'Retry failed',
          description: error instanceof Error ? error.message : String(error),
          type: 'error',
        })
      }
    },
    [loadRuns],
  )

  return {
    modelsCount: models.length,
    modelsLive,
    promptsCount: prompts.length,
    heldOutCount: prompts.filter((p) => p.heldOut).length,
    promptsLive,
    generationsCount,
    winRates,
    runs,
    offline,
    retryRun,
  }
}
