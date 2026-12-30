/** Shared API types: mirror backend/src/evalrig/api/schemas.py. */

export interface HealthResponse {
  status: string
  service: string
}

export interface PromptResponse {
  id: string
  label: string
  tag: string | null
  prompt: string
  version: number
  sample_image_url: string | null
  sample_model_slug: string | null
  sample_provider_name: string | null
  sample_cost_usd: number | null
  sample_prompt_version: number | null
}

/** Prompt bank row as rendered by the Prompts view. */
export interface PromptEntry {
  id: string
  label: string
  tag: string | null
  prompt: string
  version: number
  sampleImageUrl: string | null
  sampleModelSlug: string | null
  sampleProviderName: string | null
  sampleCostUsd: number | null
  samplePromptVersion: number | null
}

export interface PromptCreatePayload {
  id?: string | null
  label: string
  tag?: string | null
  prompt: string
}

export interface PromptUpdatePayload {
  label?: string
  tag?: string | null
  prompt?: string
}

/** Blind-eval vote values (UI labels live in mock/data.ts VOTE_LABELS). */
export type Vote = 'A' | 'B' | 'tie' | 'both-bad'

/** One recorded vote, keyed by stable pair ID in the session. (Reasons/notes were cut for speed.) */
export interface VoteRecord {
  vote: Vote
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
  refusals?: number
  refused_prompts?: string[]
}

export interface LeaderboardResponse {
  entries: LeaderboardEntryResponse[]
}

export interface ImageModel {
  id: string
  name: string
  input_modalities: string[]
}

/** One lab present in the live catalog, with its model count and watch state. */
export interface CatalogLab {
  lab: string
  modelCount: number
  watched: boolean
}

export interface RosterEntryResponse {
  id: string
  model_slug: string
  lab: string
  status: string
  seated_at: string | null
  created_at: string
}

export interface RosterSettingsResponse {
  target_size: number
  require_2k: boolean
  max_price_usd: number | null
}

export interface RosterSettingsUpdatePayload {
  target_size?: number
  require_2k?: boolean
  max_price_usd?: number | null
}

export interface CatalogModelResponse {
  id: string
  name: string
  lab: string
  input_modalities: string[]
  supported_resolutions: string[]
  supports_2k: boolean
  price_2k_usd: number | null
  is_token_billed: boolean
  roster_status: string | null
  matches_filter: boolean
}

export interface RosterResponse {
  entries: RosterEntryResponse[]
  labs: string[]
  target_size: number
  settings?: RosterSettingsResponse
}

export interface RosterProposalResponse {
  id: string
  kind: string
  status: string
  model_slug: string
  lab: string
  payload: Record<string, unknown>
  created_at: string
  decided_at: string | null
}

export interface RosterSyncResponse {
  discovered: number
  proposals_created: number
  retired: string[]
}

export interface QualifyPreviewResponse {
  proposal_id: string
  model_slug: string
  champion_slug: string | null
  median_slug: string | null
  prompt_ids: string[]
  prompt_labels: string[]
  generations: number
  est_cost_usd: number
  expected_votes: number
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
  refusals: number
  refusedPrompts: string[]
}
