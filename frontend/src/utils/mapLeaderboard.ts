/** Map backend leaderboard entries to row view models. */

import { MOCK_MODELS, type Category } from '../mock/data'
import type { LeaderboardEntryResponse, LeaderboardRow } from '../types'

export function displayModelName(slug: string): string {
  const known = MOCK_MODELS.find((m) => m.id === slug)
  return known?.name ?? slug.split('/').pop() ?? slug
}

export function mapLeaderboard(entries: LeaderboardEntryResponse[]): LeaderboardRow[] {
  return entries.map((entry) => {
    const categoryWinRates: Partial<Record<Category, number>> = {}
    const categoryPairs: Partial<Record<Category, number>> = {}
    for (const standing of entry.categories) {
      const category = standing.category as Category
      categoryPairs[category] = standing.pairs_rated
      if (standing.win_rate !== null) categoryWinRates[category] = standing.win_rate
    }
    return {
      id: entry.model_slug,
      name: displayModelName(entry.model_slug),
      provider: entry.provider_name ?? 'unknown',
      elo: entry.elo,
      winRate: entry.win_rate,
      pairsRated: entry.pairs_rated,
      ratedImages: entry.rated_images,
      pricePerImageUsd: entry.avg_cost_usd,
      latencySeconds: entry.avg_latency_ms === null ? null : entry.avg_latency_ms / 1000,
      categoryWinRates,
      categoryPairs,
    }
  })
}
