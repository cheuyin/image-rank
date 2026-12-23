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

/** Generate-form draft, owned by the App shell so it survives navigation. */
export interface GenerateDraft {
  presetId: string
  prompt: string
  modelIds: string[]
  aspect: string
  resolution: string
  count: string
}
