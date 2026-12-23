/**
 * Blind-eval session over server-persisted pairs and votes.
 *
 * The server is the source of truth: the queue is the open (unvoted)
 * pairs, every vote/reason/note change is persisted immediately, and a
 * successful save reveals model identity on that pair. Local state only
 * mirrors the queue position and this visit's edits.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import {
  createPairsFromRun,
  deleteVote,
  listOpenPairs,
  listRuns,
  submitVote,
} from '../api/client'
import { toaster } from '../components/ui/toaster'
import { EVAL_REASONS_BY_VOTE } from '../mock/data'
import type { EvalPair, EvalPairResponse, MockGeneration, Vote, VoteRecord } from '../types'
import { mapApiPair } from '../utils/mapEvalPair'
import type { ViewId } from './useHashView'

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function useEvalSession(navigate: (view: ViewId) => void) {
  const [queue, setQueue] = useState<EvalPair[]>([])
  const [index, setIndexState] = useState(0)
  const [votes, setVotes] = useState<Record<string, VoteRecord>>({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [exhausted, setExhausted] = useState(false)
  const votesRef = useRef(votes)
  const queueRef = useRef(queue)
  const votedIdsRef = useRef<Set<string>>(new Set())
  const refillingRef = useRef(false)
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    votesRef.current = votes
  }, [votes])

  useEffect(() => {
    queueRef.current = queue
  }, [queue])

  function applyPairs(pairs: EvalPair[]) {
    setQueue(pairs)
    setVotes({})
    setIndexState(0)
    setLoadError(null)
    setExhausted(false)
  }

  function applyLoadError(error: unknown) {
    setQueue([])
    setLoadError(errorText(error))
  }

  /**
   * Infinite-feed refill: walk completed runs newest-first and queue the
   * first run's open pairs. Exhausted only when no run has any left.
   */
  const refill = useCallback(async () => {
    if (refillingRef.current) return
    refillingRef.current = true
    try {
      const runs = await listRuns(20)
      for (const run of runs) {
        if (run.status !== 'completed') continue
        const pairs = await createPairsFromRun(run.id)
        const fresh = pairs.filter((pair) => !votedIdsRef.current.has(pair.id))
        if (fresh.length > 0) {
          applyPairs(fresh.map(mapApiPair))
          return
        }
      }
      setExhausted(true)
    } catch (error) {
      toaster.create({
        title: 'Could not look for more pairs',
        description: errorText(error),
        type: 'error',
      })
      setExhausted(true)
    } finally {
      refillingRef.current = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    listOpenPairs()
      .then((pairs) => {
        if (cancelled) return
        applyPairs(pairs.map(mapApiPair))
        if (pairs.length === 0) void refill()
      })
      .catch((error) => {
        if (!cancelled) applyLoadError(error)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refill])

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const pairs = await listOpenPairs()
      applyPairs(pairs.map(mapApiPair))
      if (pairs.length === 0) void refill()
    } catch (error) {
      applyLoadError(error)
    } finally {
      setLoading(false)
    }
  }, [refill])

  const decidedCount = Object.keys(votes).length
  const pendingCount = Math.max(0, queue.length - decidedCount)
  const currentPair = queue[index]

  /** Persist one record; on failure roll this pair back and say so. */
  const persistVote = useCallback(
    async (pairId: string, record: VoteRecord, previous: VoteRecord | undefined) => {
      try {
        const reveal = await submitVote(pairId, record)
        setQueue((prev) =>
          prev.map((pair) =>
            pair.id !== pairId
              ? pair
              : {
                  ...pair,
                  a: {
                    ...pair.a,
                    model: reveal.left.model_slug,
                    provider: reveal.left.provider_name ?? '',
                    costUsd: reveal.left.cost_usd,
                  },
                  b: {
                    ...pair.b,
                    model: reveal.right.model_slug,
                    provider: reveal.right.provider_name ?? '',
                    costUsd: reveal.right.cost_usd,
                  },
                },
          ),
        )
        // Queue just drained: pull the next batch automatically.
        const decidedIds = new Set(Object.keys(votesRef.current))
        decidedIds.add(pairId)
        if (queueRef.current.length > 0 && decidedIds.size >= queueRef.current.length) {
          void refill()
        }
      } catch (error) {
        toaster.create({
          title: 'Vote could not be saved',
          description: errorText(error),
          type: 'error',
        })
        setVotes((prev) => {
          const next = { ...prev }
          if (previous) next[pairId] = previous
          else delete next[pairId]
          return next
        })
      }
    },
    [refill],
  )

  const applyRecord = useCallback(
    (pairId: string, record: VoteRecord) => {
      const previous = votesRef.current[pairId]
      votedIdsRef.current.add(pairId)
      setVotes((prev) => ({ ...prev, [pairId]: record }))
      void persistVote(pairId, record, previous)
    },
    [persistVote],
  )

  const setIndex = useCallback((next: number) => {
    setIndexState(next)
  }, [])

  const vote = useCallback(
    (value: Vote) => {
      if (!currentPair) return
      const existing = votes[currentPair.id]
      const reasons = (existing?.reasons ?? []).filter((id) =>
        EVAL_REASONS_BY_VOTE[value].some((option) => option.id === id),
      )
      applyRecord(currentPair.id, { vote: value, reasons, note: existing?.note ?? '' })
    },
    [applyRecord, currentPair, votes],
  )

  const clearVote = useCallback(() => {
    if (!currentPair) return
    const pairId = currentPair.id
    const previous = votes[pairId]
    if (!previous) return
    votedIdsRef.current.delete(pairId)
    setVotes((prev) => {
      const next = { ...prev }
      delete next[pairId]
      return next
    })
    void deleteVote(pairId).catch((error) => {
      toaster.create({
        title: 'Vote could not be cleared',
        description: errorText(error),
        type: 'error',
      })
      votedIdsRef.current.add(pairId)
      setVotes((prev) => ({ ...prev, [pairId]: previous }))
    })
  }, [currentPair, votes])

  const toggleReason = useCallback(
    (id: string) => {
      if (!currentPair) return
      const rec = votes[currentPair.id]
      if (!rec) return
      const reasons = rec.reasons.includes(id)
        ? rec.reasons.filter((r) => r !== id)
        : [...rec.reasons, id]
      applyRecord(currentPair.id, { ...rec, reasons })
    },
    [applyRecord, currentPair, votes],
  )

  const noteChange = useCallback(
    (note: string) => {
      if (!currentPair) return
      const pairId = currentPair.id
      const rec = votesRef.current[pairId]
      if (!rec) return
      setVotes((prev) => ({ ...prev, [pairId]: { ...rec, note } }))
      // Notes persist debounced (one save per pause in typing, not per keystroke).
      if (noteTimer.current) clearTimeout(noteTimer.current)
      noteTimer.current = setTimeout(() => {
        const latest = votesRef.current[pairId]
        if (latest) void persistVote(pairId, latest, undefined)
      }, 600)
    },
    [currentPair, persistVote],
  )

  const skip = useCallback(() => {
    setQueue((prev) => {
      if (prev.length < 2) return prev
      const next = [...prev]
      const [skipped] = next.splice(index, 1)
      next.push(skipped)
      return next
    })
  }, [index])

  const prependPairs = useCallback((pairs: EvalPairResponse[]) => {
    const mapped = pairs.map(mapApiPair)
    setQueue((prev) => {
      const known = new Set(prev.map((p) => p.id))
      return [...mapped.filter((p) => !known.has(p.id)), ...prev]
    })
    setIndexState(0)
    return mapped.length
  }, [])

  const buildPairsFromRun = useCallback(
    async (runId: string) => {
      try {
        const pairs = await createPairsFromRun(runId)
        if (pairs.length === 0) {
          toaster.create({
            title: 'No open blind pairs in this run',
            description: 'It needs generations from at least two different models, or all its pairs are already rated.',
            type: 'info',
          })
          return
        }
        prependPairs(pairs)
        toaster.create({
          title: `${pairs.length} blind pair(s) ready`,
          description: 'Model identity stays hidden until you vote.',
          type: 'success',
        })
        navigate('eval')
      } catch (error) {
        toaster.create({
          title: 'Could not build blind pairs',
          description: errorText(error),
          type: 'error',
        })
      }
    },
    [navigate, prependPairs],
  )

  const rateGeneration = useCallback(
    (gen: MockGeneration) => {
      void buildPairsFromRun(gen.batchId)
    },
    [buildPairsFromRun],
  )

  const rateBatch = useCallback(
    (gens: MockGeneration[]) => {
      if (gens.length > 0) void buildPairsFromRun(gens[0].batchId)
    },
    [buildPairsFromRun],
  )

  const restart = useCallback(() => {
    void refresh()
  }, [refresh])

  return {
    queue,
    index,
    votes,
    loading,
    loadError,
    exhausted,
    decidedCount,
    pendingCount,
    setIndex,
    vote,
    clearVote,
    toggleReason,
    noteChange,
    skip,
    restart,
    rateGeneration,
    rateBatch,
  }
}
