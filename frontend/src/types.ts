import type { Category } from './mock/data'

/** Shared API types: mirror backend/src/evalrig/api/schemas.py. */

export interface HealthResponse {
  status: string
  service: string
}

export interface ImageModel {
  id: string
  name: string
  input_modalities: string[]
}

export interface PromptResponse {
  id: string
  label: string
  category: string
  prompt: string
  held_out: boolean
  version: number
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
  category: Category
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

/**
 * A generation frozen at creation time (provenance snapshot). Rendered
 * verbatim forever: later form edits must never rewrite these fields.
 */
export interface MockGeneration {
  id: string
  /** Batch/job that produced this snapshot (grouping + bulk rate-blind). */
  batchId: string
  imageUrl: string
  modelId: string
  modelName: string
  provider: string
  prompt: string
  category: Category
  aspect: string
  resolution: string
  dimensions: string
  costUsd: number
  latencySeconds: number
}

/** Backend generation-run DTOs: mirror backend api/schemas.py. */

export interface RunCreatePayload {
  prompt_id?: string | null
  prompt_text?: string | null
  category?: string | null
  aspect_ratio: string
  resolution: string
  count: number
  model_slugs: string[]
}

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

export interface GenerationResponse {
  id: string
  run_id: string
  model_slug: string
  provider_name: string | null
  prompt_text: string
  category: string
  aspect_ratio: string | null
  resolution: string | null
  width: number | null
  height: number | null
  media_type: string | null
  cost_usd: number
  latency_ms: number | null
  image_url: string
  created_at: string
}

export interface CategoryStandingResponse {
  category: string
  elo: number | null
  win_rate: number | null
  pairs_rated: number
  wins: number
  losses: number
  ties: number
}

export interface LeaderboardEntryResponse {
  model_slug: string
  provider_name: string | null
  elo: number | null
  win_rate: number | null
  pairs_rated: number
  rated_images: number
  avg_cost_usd: number | null
  avg_latency_ms: number | null
  categories: CategoryStandingResponse[]
}

export interface LeaderboardResponse {
  entries: LeaderboardEntryResponse[]
  category_pairs: Record<string, number>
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
  categoryWinRates: Partial<Record<Category, number>>
  categoryPairs: Partial<Record<Category, number>>
}

/** Generate-form draft, owned by the App shell so it survives navigation. */
export interface GenerateDraft {
  presetId: string
  prompt: string
  modelIds: string[]
  aspect: string
  resolution: string
  count: string
}
