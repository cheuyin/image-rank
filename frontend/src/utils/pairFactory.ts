/** Build blind-eval pairs from frozen generation snapshots + mock rivals. */

import {
  MOCK_MODELS,
  mockResolutionCostMultiplier,
  type EvalPair,
  type PairSide,
} from '../mock/data'
import type { MockGeneration } from '../types'

export function generationSide(gen: MockGeneration): PairSide {
  return {
    model: gen.modelId,
    seed: gen.seedUsed !== null ? String(gen.seedUsed) : gen.id,
    provider: gen.provider,
    costUsd: gen.costUsd,
    dimensions: gen.dimensions,
    resolution: gen.resolution,
    runId: gen.batchId,
  }
}

export function rivalSide(gen: MockGeneration, rival: (typeof MOCK_MODELS)[number]): PairSide {
  return {
    model: rival.id,
    seed: `${gen.id}-rival`,
    provider: rival.provider,
    costUsd: rival.pricePerImageUsd * mockResolutionCostMultiplier(gen.resolution),
    dimensions: gen.dimensions,
    resolution: gen.resolution,
    runId: 'run_mock_rival',
  }
}

export function pairFromGeneration(gen: MockGeneration, rivalIndex = 0): EvalPair {
  const rivals = MOCK_MODELS.filter((m) => m.id !== gen.modelId)
  const rival = rivals[rivalIndex % rivals.length] ?? MOCK_MODELS[0]
  return {
    id: `rate-${gen.id}`,
    prompt: gen.prompt,
    category: gen.category,
    aspect: gen.aspect,
    a: generationSide(gen),
    b: rivalSide(gen, rival),
  }
}
