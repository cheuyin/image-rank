/** Real leaderboard from decided blind votes; no fixture fallback (rankings must stay honest). */

import { useCallback, useEffect, useState } from 'react'

import { getLeaderboard } from '../api/client'
import type { LeaderboardRow } from '../types'
import { mapLeaderboard } from '../utils/mapLeaderboard'

export function useLeaderboard(): {
  rows: LeaderboardRow[]
  categoryPairs: Record<string, number>
  loading: boolean
  loadError: string | null
  refresh: () => Promise<void>
} {
  const [rows, setRows] = useState<LeaderboardRow[]>([])
  const [categoryPairs, setCategoryPairs] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const board = await getLeaderboard()
      setRows(mapLeaderboard(board.entries))
      setCategoryPairs(board.category_pairs)
      setLoadError(null)
    } catch (error) {
      setRows([])
      setLoadError(error instanceof Error ? error.message : String(error))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    getLeaderboard()
      .then((board) => {
        if (cancelled) return
        setRows(mapLeaderboard(board.entries))
        setCategoryPairs(board.category_pairs)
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

  return { rows, categoryPairs, loading, loadError, refresh }
}
