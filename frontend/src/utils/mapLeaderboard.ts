/** Map backend leaderboard entries to row view models. */

import { MODEL_DISPLAY_NAMES } from '../constants/models'
import type { LeaderboardEntryResponse, LeaderboardRow } from '../types'

export function displayModelName(slug: string): string {
  const known = MODEL_DISPLAY_NAMES.find((m) => m.id === slug)
  return known?.name ?? slug.split('/').pop() ?? slug
}

export function mapLeaderboard(entries: LeaderboardEntryResponse[]): LeaderboardRow[] {
  return entries.map((entry) => ({
    id: entry.model_slug,
    name: displayModelName(entry.model_slug),
    provider: entry.provider_name ?? 'unknown',
    elo: entry.elo,
    winRate: entry.win_rate,
    wins: entry.wins,
    losses: entry.losses,
    ties: entry.ties,
    pairsRated: entry.pairs_rated,
    ratedImages: entry.rated_images,
    pricePerImageUsd: entry.avg_cost_usd,
    latencySeconds: entry.avg_latency_ms === null ? null : entry.avg_latency_ms / 1000,
    refusals: entry.refusals ?? 0,
    refusedPrompts: entry.refused_prompts ?? [],
  }))
}
