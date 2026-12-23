/** Map a backend generation row to the card snapshot model. */

import { MOCK_MODELS } from '../mock/data'
import type { GenerationResponse, MockGeneration } from '../types'

export function mapApiGeneration(gen: GenerationResponse): MockGeneration {
  const known = MOCK_MODELS.find((m) => m.id === gen.model_slug)
  return {
    id: gen.id,
    batchId: gen.run_id,
    imageUrl: gen.image_url,
    modelId: gen.model_slug,
    modelName: known?.name ?? gen.model_slug.split('/').pop() ?? gen.model_slug,
    provider: gen.provider_name ?? 'unknown',
    prompt: gen.prompt_text,
    category: gen.category as MockGeneration['category'],
    aspect: gen.aspect_ratio ?? (gen.width && gen.height ? `${gen.width}:${gen.height}` : '16:9'),
    resolution: gen.resolution ?? 'unknown',
    dimensions: gen.width && gen.height ? `${gen.width}×${gen.height}` : 'unknown',
    costUsd: gen.cost_usd,
    latencySeconds: gen.latency_ms ? Math.round(gen.latency_ms / 1000) : 0,
    seedUsed: gen.seed_used,
  }
}
