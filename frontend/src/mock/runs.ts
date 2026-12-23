import type { Category } from './models'

/** Dashboard view-model types for real runs and per-category leaders. */

export interface RecentRun {
  id: string
  promptFull: string
  models: number
  status: 'completed' | 'running' | 'failed' | 'queued'
  costUsd: number
  startedAgo: string
  error?: string
}

export interface CategoryWinRate {
  category: Category
  leader: string
  winRate: number
  runnerUp: string
  runnerUpWinRate: number
  pairsRated: number
}
