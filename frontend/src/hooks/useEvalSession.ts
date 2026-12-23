/**
 * Blind-eval session: queue, position, and votes keyed by stable pair ID.
 * Owned by the shell and persisted, so navigation/reload never lose work
 * and Skip/prepend reordering can never misattach a vote (N1).
 */

import { useCallback, useEffect, useMemo, useState } from 'react'

import { toaster } from '../components/ui/toaster'
import {
  EVAL_REASONS_BY_VOTE,
  MOCK_MODELS,
  buildMockEvalQueue,
  type EvalPair,
} from '../mock/data'
import type { MockGeneration, Vote, VoteRecord } from '../types'
import { pairFromGeneration } from '../utils/pairFactory'
import { loadJson, saveJson } from '../utils/storage'
import type { ViewId } from './useHashView'

const EVAL_KEY = 'evalrig:eval-session-v2'

export interface EvalSession {
  queue: EvalPair[]
  index: number
  votes: Record<string, VoteRecord>
}

export function useEvalSession(navigate: (view: ViewId) => void) {
  const [session, setSession] = useState<EvalSession>(() =>
    loadJson<EvalSession>(EVAL_KEY, () => ({ queue: buildMockEvalQueue(), index: 0, votes: {} })),
  )

  useEffect(() => {
    saveJson(EVAL_KEY, session)
  }, [session])

  const decidedCount = Object.keys(session.votes).length
  const pendingCount = Math.max(0, session.queue.length - decidedCount)

  const currentPairId = useCallback(
    (s: EvalSession) => s.queue[s.index]?.id,
    [],
  )

  const setIndex = useCallback((index: number) => {
    setSession((prev) => ({ ...prev, index }))
  }, [])

  const vote = useCallback((vote: Vote) => {
    setSession((prev) => {
      const pairId = currentPairId(prev)
      if (!pairId) return prev
      const existing = prev.votes[pairId]
      return {
        ...prev,
        votes: {
          ...prev.votes,
          [pairId]: {
            vote,
            reasons: (existing?.reasons ?? []).filter((id) =>
              EVAL_REASONS_BY_VOTE[vote].some((o) => o.id === id),
            ),
            note: existing?.note ?? '',
          },
        },
      }
    })
  }, [currentPairId])

  const clearVote = useCallback(() => {
    setSession((prev) => {
      const pairId = currentPairId(prev)
      if (!pairId) return prev
      const votes = { ...prev.votes }
      delete votes[pairId]
      return { ...prev, votes }
    })
  }, [currentPairId])

  const toggleReason = useCallback((id: string) => {
    setSession((prev) => {
      const pairId = currentPairId(prev)
      const rec = pairId ? prev.votes[pairId] : undefined
      if (!pairId || !rec) return prev
      const reasons = rec.reasons.includes(id) ? rec.reasons.filter((r) => r !== id) : [...rec.reasons, id]
      return { ...prev, votes: { ...prev.votes, [pairId]: { ...rec, reasons } } }
    })
  }, [currentPairId])

  const noteChange = useCallback((note: string) => {
    setSession((prev) => {
      const pairId = currentPairId(prev)
      const rec = pairId ? prev.votes[pairId] : undefined
      if (!pairId || !rec) return prev
      return { ...prev, votes: { ...prev.votes, [pairId]: { ...rec, note } } }
    })
  }, [currentPairId])

  const skip = useCallback(() => {
    setSession((prev) => {
      if (prev.queue.length < 2) return prev
      const queue = [...prev.queue]
      const [skipped] = queue.splice(prev.index, 1)
      queue.push(skipped)
      return { ...prev, queue }
    })
  }, [])

  const restart = useCallback(() => {
    setSession({ queue: buildMockEvalQueue(), index: 0, votes: {} })
  }, [])

  const rateGeneration = useCallback(
    (gen: MockGeneration) => {
      const pair = pairFromGeneration(gen)
      const rivalName = MOCK_MODELS.find((m) => m.id === pair.b.model)?.name ?? pair.b.model
      setSession((prev) => ({ ...prev, queue: [pair, ...prev.queue], index: 0 }))
      toaster.create({
        title: 'Blind pair created',
        description: `Paired against ${rivalName} (mock rival): identity stays hidden until you vote.`,
        type: 'success',
      })
      navigate('eval')
    },
    [navigate],
  )

  const rateBatch = useCallback(
    (gens: MockGeneration[]) => {
      const pairs = gens.map((gen, i) => pairFromGeneration(gen, i))
      setSession((prev) => ({ ...prev, queue: [...pairs, ...prev.queue], index: 0 }))
      toaster.create({
        title: `${pairs.length} blind pair(s) queued`,
        description: 'Each generation paired against a different rival (mock).',
        type: 'success',
      })
      navigate('eval')
    },
    [navigate],
  )

  /** Per-model session W/L from pair-ID-keyed votes (F58: Elo can move). */
  const voteStats = useMemo(() => {
    const stats: Record<string, { wins: number; losses: number; delta: number }> = {}
    const keyOf = (slug: string) =>
      MOCK_MODELS.find((m) => m.id === slug || m.id.endsWith(`/${slug}`))?.id ?? slug
    for (const pair of session.queue) {
      const rec = session.votes[pair.id]
      if (!rec || rec.vote === 'tie' || rec.vote === 'both-bad') continue
      const winner = keyOf(rec.vote === 'A' ? pair.a.model : pair.b.model)
      const loser = keyOf(rec.vote === 'A' ? pair.b.model : pair.a.model)
      stats[winner] ??= { wins: 0, losses: 0, delta: 0 }
      stats[loser] ??= { wins: 0, losses: 0, delta: 0 }
      stats[winner].wins += 1
      stats[winner].delta += 8
      stats[loser].losses += 1
      stats[loser].delta -= 8
    }
    return stats
  }, [session])

  return {
    queue: session.queue,
    index: session.index,
    votes: session.votes,
    decidedCount,
    pendingCount,
    voteStats,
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
