/** Map a backend run to the dashboard RecentRun view model. */

import type { RecentRun } from '../mock/data'
import type { RunResponse } from '../types'

function relativeTime(iso: string): string {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  return `${Math.floor(hours / 24)} d ago`
}

export function mapApiRun(run: RunResponse): RecentRun {
  return {
    id: run.id,
    promptFull: run.prompt_text,
    models: run.model_slugs.length,
    status: run.status as RecentRun['status'],
    costUsd: run.total_cost_usd,
    startedAgo: relativeTime(run.created_at),
    error: run.error ?? undefined,
  }
}
