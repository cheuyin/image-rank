import type { Category } from './mock/data'

/** Shared API types — mirror backend/src/evalrig/api/schemas.py. */

export interface HealthResponse {
  status: string
  service: string
}

export interface ImageModel {
  id: string
  name: string
  supports_seed: boolean
  input_modalities: string[]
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
 * verbatim forever — later form edits must never rewrite these fields.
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
  seedUsed: number | null
}

/** Generate-form draft, owned by the App shell so it survives navigation. */
export interface GenerateDraft {
  presetId: string
  prompt: string
  modelIds: string[]
  aspect: string
  resolution: string
  seed: string
  count: string
}
