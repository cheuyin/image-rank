/**
 * Typed mock fixtures for UI-first development.
 *
 * Everything here is placeholder data shaped like the real API will be
 * (model slugs/prices mirror live OpenRouter discovery). Swap each export
 * for an api/client.ts call as backend endpoints land — views don't change.
 */

import type { Vote } from '../types'

export interface MockModel {
  id: string
  name: string
  provider: string
  pricePerImageUsd: number
  supportsSeed: boolean
  latencySeconds: number
}

export interface PromptPreset {
  id: string
  label: string
  category: Category
  prompt: string
}

export interface LeaderboardEntry extends MockModel {
  elo: number
  winRate: number
  ratedImages: number
  categoryWinRates: Partial<Record<Category, number>>
}

export interface RecentRun {
  id: string
  promptFull: string
  models: number
  status: 'completed' | 'running' | 'failed'
  costUsd: number
  startedAgo: string
  error?: string
}

/** One side of a blind pair, carrying its frozen generation snapshot (N9). */
export interface PairSide {
  model: string
  seed: string
  provider: string
  costUsd: number
  dimensions: string
  resolution: string
  runId: string
}

export interface EvalPair {
  /** Stable identity — votes key by this, never by queue position (N1). */
  id: string
  prompt: string
  category: Category
  aspect: string
  a: PairSide
  b: PairSide
}

export function mockImageUrl(seed: string, width = 800, height = 520): string {
  return `https://picsum.photos/seed/${encodeURIComponent(seed)}/${width}/${height}`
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

export interface BankPrompt extends PromptPreset {
  /** Held-out prompts are never tuned against — generation is allowed, tuning comparisons are not. */
  heldOut: boolean
}

export const PROMPT_PRESETS: BankPrompt[] = [
  {
    id: 'portrait-1',
    label: 'Portrait — golden hour',
    category: 'Portraits',
    heldOut: false,
    prompt:
      'Editorial portrait of a fisherwoman in her 60s, golden-hour harbour light, weathered hands mending a net, shallow depth of field, photorealistic',
  },
  {
    id: 'text-1',
    label: 'Text rendering — café sign',
    category: 'Text rendering',
    heldOut: true,
    prompt:
      'Street photograph of a café storefront at dusk, hand-painted sign reading exactly "True North Coffee — est. 2016", warm window glow, wet pavement reflections',
  },
  {
    id: 'landscape-1',
    label: 'Landscape — Banff dawn',
    category: 'Landscapes',
    heldOut: false,
    prompt:
      'Wide alpine landscape at dawn, Moraine Lake turquoise water, snow-capped peaks with alpenglow, pine forest foreground, crisp air, photorealistic',
  },
  {
    id: 'product-1',
    label: 'Product — watch flat lay',
    category: 'Products',
    heldOut: false,
    prompt:
      'Minimal product flat lay of a matte-black chronograph watch on slate, soft directional light, subtle shadow, studio photography',
  },
  {
    id: 'portrait-2',
    label: 'Portrait — studio',
    category: 'Portraits',
    heldOut: true,
    prompt:
      'Studio portrait of a cellist holding her instrument, Rembrandt lighting, deep charcoal backdrop, editorial magazine quality',
  },
  {
    id: 'landscape-2',
    label: 'Landscape — desert road',
    category: 'Landscapes',
    heldOut: false,
    prompt:
      'Empty desert highway at blue hour, single car with headlights, mesas silhouetted, long shadows, cinematic wide shot',
  },
  {
    id: 'illustration-1',
    label: 'Illustration — tiny library',
    category: 'Illustration',
    heldOut: false,
    prompt:
      'Isometric illustration of a tiny library built inside a hollow oak tree, warm lantern light, miniature details, storybook style',
  },
  {
    id: 'text-2',
    label: 'Text rendering — poster',
    category: 'Text rendering',
    heldOut: false,
    prompt:
      'Bauhaus exhibition poster with large headline text "FORM FOLLOWS FUNCTION", red black and cream geometric shapes, print texture',
  },
]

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

export const RECENT_RUNS: RecentRun[] = [
  { id: 'run_8f2c', promptFull: 'Editorial portrait of a fisherwoman in her 60s, golden-hour harbour light, weathered hands mending a net, shallow depth of field, photorealistic', models: 7, status: 'completed', costUsd: 3.42, startedAgo: '12 min ago' },
  { id: 'run_8f1a', promptFull: 'Street photograph of a café storefront at dusk, hand-painted sign reading exactly "True North Coffee — est. 2016", warm window glow, wet pavement reflections', models: 7, status: 'completed', costUsd: 3.42, startedAgo: '38 min ago' },
  { id: 'run_8ee9', promptFull: 'Wide alpine landscape at dawn, Moraine Lake turquoise water, snow-capped peaks with alpenglow, pine forest foreground, crisp air, photorealistic', models: 4, status: 'running', costUsd: 1.18, startedAgo: '2m elapsed' },
  { id: 'run_8ed4', promptFull: 'Minimal product flat lay of a matte-black chronograph watch on slate, soft directional light, subtle shadow, studio photography', models: 5, status: 'completed', costUsd: 2.05, startedAgo: '2 h ago' },
  { id: 'run_8ec0', promptFull: 'Isometric illustration of a tiny library built inside a hollow oak tree, warm lantern light, miniature details, storybook style', models: 6, status: 'failed', costUsd: 0, startedAgo: '3 h ago', error: 'Provider timeout after 120s on 2 of 6 models (mock)' },
]

export interface CategoryWinRate {
  category: Category
  leader: string
  winRate: number
  runnerUp: string
  runnerUpWinRate: number
  pairsRated: number
}

export const CATEGORY_WIN_RATES: CategoryWinRate[] = [
  { category: 'Portraits', leader: 'Nano Banana Pro', winRate: 78, runnerUp: 'GPT Image 2', runnerUpWinRate: 66, pairsRated: 214 },
  { category: 'Text rendering', leader: 'GPT Image 2', winRate: 91, runnerUp: 'Recraft V4.1 Flash', runnerUpWinRate: 68, pairsRated: 156 },
  { category: 'Landscapes', leader: 'FLUX.2 Pro', winRate: 74, runnerUp: 'Nano Banana Pro', runnerUpWinRate: 68, pairsRated: 171 },
  { category: 'Products', leader: 'GPT Image 2', winRate: 88, runnerUp: 'Recraft V4.1 Flash', runnerUpWinRate: 73, pairsRated: 99 },
  { category: 'Illustration', leader: 'Recraft V4.1 Flash', winRate: 79, runnerUp: 'Nano Banana Pro', runnerUpWinRate: 66, pairsRated: 71 },
]

export const EVAL_PAIRS: EvalPair[] = [
  {
    id: 'pair-p1',
    prompt:
      'Editorial portrait of a fisherwoman in her 60s, golden-hour harbour light, weathered hands mending a net, shallow depth of field, photorealistic',
    category: 'Portraits',
    aspect: '4:3',
    a: { model: 'gpt-image-2', seed: 'eval-p1-a', provider: 'OpenAI', costUsd: 0.13, dimensions: '1728×1296', resolution: '2K', runId: 'run_mock_p1a' },
    b: { model: 'flux.2-pro', seed: 'eval-p1-b', provider: 'Black Forest Labs', costUsd: 0.05, dimensions: '1728×1296', resolution: '2K', runId: 'run_mock_p1b' },
  },
  {
    id: 'pair-p2',
    prompt:
      'Street photograph of a café storefront at dusk, hand-painted sign reading exactly "True North Coffee — est. 2016", warm window glow, wet pavement reflections',
    category: 'Text rendering',
    aspect: '16:9',
    a: { model: 'seedream-4.5', seed: 'eval-p2-a', provider: 'ByteDance', costUsd: 0.046, dimensions: '2064×1152', resolution: '2K', runId: 'run_mock_p2a' },
    b: { model: 'gpt-image-2', seed: 'eval-p2-b', provider: 'OpenAI', costUsd: 0.13, dimensions: '2064×1152', resolution: '2K', runId: 'run_mock_p2b' },
  },
  {
    id: 'pair-p3',
    prompt:
      'Wide alpine landscape at dawn, Moraine Lake turquoise water, snow-capped peaks with alpenglow, pine forest foreground, crisp air, photorealistic',
    category: 'Landscapes',
    aspect: '16:9',
    a: { model: 'flux.2-pro', seed: 'eval-p3-a', provider: 'Black Forest Labs', costUsd: 0.05, dimensions: '2064×1152', resolution: '2K', runId: 'run_mock_p3a' },
    b: { model: 'gemini-3-pro-image', seed: 'eval-p3-b', provider: 'Google', costUsd: 0.09, dimensions: '2064×1152', resolution: '2K', runId: 'run_mock_p3b' },
  },
  {
    id: 'pair-p4',
    prompt:
      'Minimal product flat lay of a matte-black chronograph watch on slate, soft directional light, subtle shadow, studio photography',
    category: 'Products',
    aspect: '1:1',
    a: { model: 'qwen-image-3-pro', seed: 'eval-p4-a', provider: 'Qwen', costUsd: 0.04, dimensions: '1536×1536', resolution: '2K', runId: 'run_mock_p4a' },
    b: { model: 'recraft-v4.1-flash', seed: 'eval-p4-b', provider: 'Recraft', costUsd: 0.04, dimensions: '1536×1536', resolution: '2K', runId: 'run_mock_p4b' },
  },
]

/** Human labels for votes — never render the raw enum (F41). */
export const VOTE_LABELS: Record<Vote, string> = {
  A: 'Prefer A',
  B: 'Prefer B',
  tie: 'Tie',
  'both-bad': 'Both bad',
}

/**
 * Optional post-vote reason chips, branched by vote type (F39): winner
 * reasons describe what the winner did better; tie/both-bad sets say why
 * neither won. Diagnostics without rubric burden.
 */
export const EVAL_REASONS_BY_VOTE: Record<Vote, { id: string; label: string }[]> = {
  A: [
    { id: 'adherence', label: 'Winner followed the prompt better' },
    { id: 'composition', label: 'Winner: better composition' },
    { id: 'faces', label: 'Winner: cleaner faces / hands' },
    { id: 'text', label: 'Winner: text rendered correctly' },
    { id: 'artifacts', label: 'Winner: fewer artifacts' },
    { id: 'style', label: 'Winner: stronger style' },
  ],
  B: [
    { id: 'adherence', label: 'Winner followed the prompt better' },
    { id: 'composition', label: 'Winner: better composition' },
    { id: 'faces', label: 'Winner: cleaner faces / hands' },
    { id: 'text', label: 'Winner: text rendered correctly' },
    { id: 'artifacts', label: 'Winner: fewer artifacts' },
    { id: 'style', label: 'Winner: stronger style' },
  ],
  tie: [
    { id: 'equal-adherence', label: 'Both follow the prompt equally' },
    { id: 'too-close', label: 'Too close to call' },
    { id: 'tradeoff', label: 'Different strengths cancel out' },
  ],
  'both-bad': [
    { id: 'missed-prompt', label: 'Both missed the prompt' },
    { id: 'artifact-heavy', label: 'Both artifact-heavy' },
    { id: 'text-failed', label: 'Text unreadable in both' },
  ],
}

/** Resolution tiers actually affect mock cost + dimensions (F21). */
export const RESOLUTION_SPECS: Record<string, { scale: number; costMultiplier: number }> = {
  '1K': { scale: 1, costMultiplier: 1 },
  '2K': { scale: 1.5, costMultiplier: 1.6 },
  '4K': { scale: 2.2, costMultiplier: 2.6 },
}

const BASE_DIMENSIONS: Record<string, [number, number]> = {
  '1:1': [1024, 1024],
  '16:9': [1376, 768],
  '9:16': [768, 1376],
  '4:3': [1152, 864],
  '3:2': [1280, 854],
}

/** Mocked output dimensions for aspect × resolution (recorded on the snapshot). */
export function mockDimensions(aspect: string, resolution: string): string {
  const [w, h] = BASE_DIMENSIONS[aspect] ?? BASE_DIMENSIONS['16:9']
  const scale = RESOLUTION_SPECS[resolution]?.scale ?? 1
  const round16 = (n: number) => Math.round((n * scale) / 16) * 16
  return `${round16(w)}×${round16(h)}`
}

export function mockResolutionCostMultiplier(resolution: string): number {
  return RESOLUTION_SPECS[resolution]?.costMultiplier ?? 1
}

/** Fixed session size: progress is decided/23, clamped, with a completion state (F36). */
export const EVAL_QUEUE_TOTAL = 23

/**
 * Deterministic mock queue: fixtures cycle, sides swap on odd cycles so
 * position bias can't be learned from repetition. Real rig builds this from
 * stored generations + a seeded shuffle.
 */
export function buildMockEvalQueue(): EvalPair[] {
  return Array.from({ length: EVAL_QUEUE_TOTAL }, (_, i) => {
    const base = EVAL_PAIRS[i % EVAL_PAIRS.length]
    const cycle = Math.floor(i / EVAL_PAIRS.length)
    const swapped = cycle % 2 === 1 ? { ...base, a: base.b, b: base.a } : base
    return { ...swapped, id: `${base.id}#${i}` }
  })
}

export const ASPECT_DIMENSIONS: Record<string, string> = {
  '1:1': '2048×2048',
  '16:9': '2048×1152',
  '9:16': '1152×2048',
  '4:3': '2048×1536',
  '3:2': '2048×1365',
}
