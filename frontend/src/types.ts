/** Shared API types: mirror backend/src/evalrig/api/schemas.py. */

export interface HealthResponse {
  status: string
  service: string
}

export interface PromptResponse {
  id: string
  label: string
  prompt: string
  held_out: boolean
  version: number
}

/** Prompt bank row as rendered by the Prompts view (held_out camelCased at the boundary). */
export interface PromptEntry {
  id: string
  label: string
  prompt: string
  heldOut: boolean
  version: number
}

export interface PromptCreatePayload {
  id?: string | null
  label: string
  prompt: string
  held_out: boolean
}

export interface PromptUpdatePayload {
  label?: string
  prompt?: string
  held_out?: boolean
}

/** Blind-eval vote values (UI labels live in mock/data.ts VOTE_LABELS). */
export type Vote = 'A' | 'B' | 'tie' | 'both-bad'

/** One recorded vote, keyed by stable pair ID in the session, with optional reasons + note. */
export interface VoteRecord {
  vote: Vote
  reasons: string[]
  note: string
}

/**
 * One side of a blind pair. Model/provider/cost stay empty until a vote
 * reveals them; the server never sends them blind.
 */
export interface PairSide {
  generationId: string
  imageUrl: string
  model: string
  provider: string
  costUsd: number
  dimensions: string
  resolution: string
  runId: string
}

export interface EvalPair {
  /** Stable identity: votes key by this, never by queue position. */
  id: string
  prompt: string
  aspect: string
  a: PairSide
  b: PairSide
}

export interface EvalSideResponse {
  generation_id: string
  image_url: string
  width: number | null
  height: number | null
  resolution: string | null
  run_id: string
}

/** Blind: deliberately has no model/provider/cost fields. */
export interface EvalPairResponse {
  id: string
  prompt_text: string
  category: string
  aspect_ratio: string
  left: EvalSideResponse
  right: EvalSideResponse
}

export interface EvalRevealSide {
  model_slug: string
  provider_name: string | null
  cost_usd: number
}

export interface EvalVoteResponse {
  pair_id: string
  vote: string
  reason_codes: string[]
  note: string
  left: EvalRevealSide
  right: EvalRevealSide
}

/** Backend run DTO (ingestion-side; the UI only lists runs to find pairs). */
export interface RunResponse {
  id: string
  status: string
  prompt_id: string | null
  prompt_text: string
  category: string
  aspect_ratio: string
  resolution: string
  count: number
  model_slugs: string[]
  total_cost_usd: number
  error: string | null
  created_at: string
  completed_at: string | null
}

export interface LeaderboardEntryResponse {
  model_slug: string
  provider_name: string | null
  elo: number | null
  win_rate: number | null
  wins: number
  losses: number
  ties: number
  pairs_rated: number
  rated_images: number
  avg_cost_usd: number | null
  avg_latency_ms: number | null
}

export interface LeaderboardResponse {
  entries: LeaderboardEntryResponse[]
}

/** Leaderboard row view model (nulls mean "no data", rendered as an em dash). */
export interface LeaderboardRow {
  id: string
  name: string
  provider: string
  elo: number | null
  winRate: number | null
  pairsRated: number
  ratedImages: number
  pricePerImageUsd: number | null
  latencySeconds: number | null
  wins: number
  losses: number
  ties: number
}
