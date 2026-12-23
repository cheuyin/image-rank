/** Map a blind backend pair to the view model (identity fields empty until revealed). */

import type { EvalPair, EvalPairResponse, EvalSideResponse, PairSide } from '../types'

function mapSide(side: EvalSideResponse): PairSide {
  return {
    generationId: side.generation_id,
    imageUrl: side.image_url,
    model: '',
    provider: '',
    costUsd: 0,
    dimensions: side.width && side.height ? `${side.width}×${side.height}` : 'unknown',
    resolution: side.resolution ?? 'unknown',
    runId: side.run_id,
  }
}

export function mapApiPair(pair: EvalPairResponse): EvalPair {
  return {
    id: pair.id,
    prompt: pair.prompt_text,
    category: pair.category as EvalPair['category'],
    aspect: pair.aspect_ratio,
    a: mapSide(pair.left),
    b: mapSide(pair.right),
  }
}
