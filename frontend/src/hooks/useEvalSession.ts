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
  listOpenPairs,
  listRuns,
  submitVote,
  voidPair,
} from '../api/client'
import { notifications } from '@mantine/notifications'
import type { EvalPair, Vote, VoteRecord } from '../types'
import { mapApiPair } from '../utils/mapEvalPair'

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function useEvalSession() {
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
      notifications.show({
        title: 'Could not look for more pairs',
        message: errorText(error),
        color: 'red',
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
        notifications.show({
          title: 'Vote could not be saved',
          message: errorText(error),
          color: 'red',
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
      if (!currentPair || votesRef.current[currentPair.id]) return
      applyRecord(currentPair.id, { vote: value })
    },
    [applyRecord, currentPair],
  )

  const voidCurrentPair = useCallback(() => {
    if (!currentPair) return
    const pairId = currentPair.id
    const prevQueue = queueRef.current
    const prevVotes = votesRef.current
    const nextQueue = prevQueue.filter((pair) => pair.id !== pairId)
    const nextVotes = { ...prevVotes }
    delete nextVotes[pairId]

    votedIdsRef.current.add(pairId)
    setQueue(nextQueue)
    setVotes(nextVotes)
    setIndexState((prevIdx) => (nextQueue.length === 0 ? 0 : Math.min(prevIdx, nextQueue.length - 1)))

    void voidPair(pairId)
      .then(() => {
        if (nextQueue.length === 0) void refill()
      })
      .catch((error) => {
        notifications.show({
          title: 'Pair could not be voided',
          message: errorText(error),
          color: 'red',
        })
        votedIdsRef.current.delete(pairId)
        setQueue(prevQueue)
        setVotes(prevVotes)
      })
  }, [currentPair, refill])

  const skip = useCallback(() => {
    setQueue((prev) => {
      if (prev.length < 2) return prev
      const next = [...prev]
      const [skipped] = next.splice(index, 1)
      next.push(skipped)
      return next
    })
  }, [index])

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
    voidCurrentPair,
    skip,
    restart,
  }
}
