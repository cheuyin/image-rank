/** Model catalog fixtures + shared category taxonomy. */

export interface MockModel {
  id: string
  name: string
  provider: string
  pricePerImageUsd: number
  supportsSeed: boolean
  latencySeconds: number
}
export interface LeaderboardEntry extends MockModel {
  elo: number
  winRate: number
  ratedImages: number
  categoryWinRates: Partial<Record<Category, number>>
}
/** The one category taxonomy every view shares (F53). */
export const CATEGORIES = ['Portraits', 'Text rendering', 'Landscapes', 'Products', 'Illustration'] as const
export type Category = (typeof CATEGORIES)[number]

const EXTRA_CATEGORY_WIN_RATES: Record<string, Record<string, number>> = {
  'openai/gpt-image-2': { Products: 88, Illustration: 52 },
  'google/gemini-3-pro-image': { Products: 71, Illustration: 66 },
  'black-forest-labs/flux.2-pro': { Products: 64, Illustration: 58 },
  'bytedance-seed/seedream-4.5': { Products: 57, Illustration: 61 },
  'qwen/qwen-image-3-pro': { Products: 62, Illustration: 54 },
  'recraft/recraft-v4.1-flash': { Products: 73, Illustration: 79 },
  'x-ai/grok-imagine-image-2.0': { Products: 49, Illustration: 57 },
}
export const MOCK_MODELS: LeaderboardEntry[] = [
  {
    id: 'openai/gpt-image-2',
    name: 'GPT Image 2',
    provider: 'OpenAI',
    pricePerImageUsd: 0.13,
    supportsSeed: false,
    latencySeconds: 42,
    elo: 1418,
    winRate: 68,
    ratedImages: 412,
    categoryWinRates: { Portraits: 66, 'Text rendering': 91, Landscapes: 63 },
  },
  {
    id: 'google/gemini-3-pro-image',
    name: 'Nano Banana Pro',
    provider: 'Google',
    pricePerImageUsd: 0.09,
    supportsSeed: false,
    latencySeconds: 18,
    elo: 1389,
    winRate: 64,
    ratedImages: 388,
    categoryWinRates: { Portraits: 78, 'Text rendering': 57, Landscapes: 68 },
  },
  {
    id: 'black-forest-labs/flux.2-pro',
    name: 'FLUX.2 Pro',
    provider: 'Black Forest Labs',
    pricePerImageUsd: 0.05,
    supportsSeed: true,
    latencySeconds: 11,
    elo: 1341,
    winRate: 59,
    ratedImages: 356,
    categoryWinRates: { Portraits: 61, 'Text rendering': 44, Landscapes: 74 },
  },
  {
    id: 'bytedance-seed/seedream-4.5',
    name: 'Seedream 4.5',
    provider: 'ByteDance',
    pricePerImageUsd: 0.046,
    supportsSeed: true,
    latencySeconds: 9,
    elo: 1302,
    winRate: 56,
    ratedImages: 301,
    categoryWinRates: { Portraits: 58, 'Text rendering': 52, Landscapes: 66 },
  },
  {
    id: 'qwen/qwen-image-3-pro',
    name: 'Qwen Image 3 Pro',
    provider: 'Qwen',
    pricePerImageUsd: 0.04,
    supportsSeed: true,
    latencySeconds: 8,
    elo: 1267,
    winRate: 53,
    ratedImages: 264,
    categoryWinRates: { Portraits: 55, 'Text rendering': 63, Landscapes: 51 },
  },
  {
    id: 'recraft/recraft-v4.1-flash',
    name: 'Recraft V4.1 Flash',
    provider: 'Recraft',
    pricePerImageUsd: 0.04,
    supportsSeed: false,
    latencySeconds: 6,
    elo: 1219,
    winRate: 49,
    ratedImages: 229,
    categoryWinRates: { Portraits: 47, 'Text rendering': 68, Landscapes: 44 },
  },
  {
    id: 'x-ai/grok-imagine-image-2.0',
    name: 'Grok Imagine 2.0',
    provider: 'xAI',
    pricePerImageUsd: 0.06,
    supportsSeed: false,
    latencySeconds: 14,
    elo: 1184,
    winRate: 46,
    ratedImages: 198,
    categoryWinRates: { Portraits: 52, 'Text rendering': 39, Landscapes: 58 },
  },
]
/** Mock models with every category populated from the shared taxonomy. */
export const MODELS_WITH_CATEGORIES: LeaderboardEntry[] = MOCK_MODELS.map((m) => ({
  ...m,
  categoryWinRates: { ...m.categoryWinRates, ...(EXTRA_CATEGORY_WIN_RATES[m.id] ?? {}) },
}))

const CATEGORY_SHARE: Record<string, number> = {
  Portraits: 0.3,
  'Text rendering': 0.22,
  Landscapes: 0.24,
  Products: 0.14,
  Illustration: 0.1,
}
/** Deterministic mock per-category rated count (provisional marker source, F47). */
export function mockCategoryN(modelId: string, category: string, ratedImages: number): number {
  const share = CATEGORY_SHARE[category] ?? 0.15
  let hash = 0
  for (const ch of modelId + category) hash = (hash * 31 + ch.charCodeAt(0)) % 997
  const jitter = 0.85 + ((hash % 30) / 100)
  return Math.max(1, Math.round(ratedImages * share * jitter))
}