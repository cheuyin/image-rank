/**
 * Typed mock fixtures for UI-first development.
 *
 * Everything here is placeholder data shaped like the real API will be
 * (model slugs/prices mirror live OpenRouter discovery). Swap each export
 * for an api/client.ts call as backend endpoints land — views don't change.
 */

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
  category: string
  prompt: string
}

export interface LeaderboardEntry extends MockModel {
  elo: number
  winRate: number
  ratedImages: number
  categoryWinRates: Record<string, number>
}

export interface RecentRun {
  id: string
  promptPreview: string
  models: number
  status: 'completed' | 'running' | 'failed'
  costUsd: number
  startedAgo: string
}

export interface EvalPair {
  prompt: string
  category: string
  a: { model: string; seed: string }
  b: { model: string; seed: string }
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

export const PROMPT_PRESETS: PromptPreset[] = [
  {
    id: 'portrait-1',
    label: 'Portrait — golden hour',
    category: 'Portraits',
    prompt:
      'Editorial portrait of a fisherwoman in her 60s, golden-hour harbour light, weathered hands mending a net, shallow depth of field, photorealistic',
  },
  {
    id: 'text-1',
    label: 'Text rendering — café sign',
    category: 'Text rendering',
    prompt:
      'Street photograph of a café storefront at dusk, hand-painted sign reading exactly "True North Coffee — est. 2016", warm window glow, wet pavement reflections',
  },
  {
    id: 'landscape-1',
    label: 'Landscape — Banff dawn',
    category: 'Landscapes',
    prompt:
      'Wide alpine landscape at dawn, Moraine Lake turquoise water, snow-capped peaks with alpenglow, pine forest foreground, crisp air, photorealistic',
  },
  {
    id: 'product-1',
    label: 'Product — watch flat lay',
    category: 'Products',
    prompt:
      'Minimal product flat lay of a matte-black chronograph watch on slate, soft directional light, subtle shadow, studio photography',
  },
]

export const RECENT_RUNS: RecentRun[] = [
  { id: 'run_8f2c', promptPreview: 'Editorial portrait of a fisherwoman…', models: 7, status: 'completed', costUsd: 3.42, startedAgo: '12 min ago' },
  { id: 'run_8f1a', promptPreview: 'Street photograph of a café storefront…', models: 7, status: 'completed', costUsd: 3.42, startedAgo: '38 min ago' },
  { id: 'run_8ee9', promptPreview: 'Wide alpine landscape at dawn…', models: 4, status: 'running', costUsd: 1.18, startedAgo: 'running now' },
  { id: 'run_8ed4', promptPreview: 'Minimal product flat lay of a watch…', models: 5, status: 'completed', costUsd: 2.05, startedAgo: '2 h ago' },
  { id: 'run_8ec0', promptPreview: 'Isometric illustration of a tiny library', models: 6, status: 'failed', costUsd: 0, startedAgo: '3 h ago' },
]

export const CATEGORY_WIN_RATES: { category: string; leader: string; winRate: number }[] = [
  { category: 'Portraits', leader: 'Nano Banana Pro', winRate: 78 },
  { category: 'Text rendering', leader: 'GPT Image 2', winRate: 91 },
  { category: 'Landscapes', leader: 'FLUX.2 Pro', winRate: 74 },
  { category: 'Products', leader: 'GPT Image 2', winRate: 69 },
  { category: 'Illustration', leader: 'Recraft V4.1 Flash', winRate: 64 },
]

export const EVAL_PAIRS: EvalPair[] = [
  {
    prompt:
      'Editorial portrait of a fisherwoman in her 60s, golden-hour harbour light, weathered hands mending a net, shallow depth of field, photorealistic',
    category: 'Portraits',
    a: { model: 'gpt-image-2', seed: 'eval-p1-a' },
    b: { model: 'flux.2-pro', seed: 'eval-p1-b' },
  },
  {
    prompt:
      'Street photograph of a café storefront at dusk, hand-painted sign reading exactly "True North Coffee — est. 2016", warm window glow, wet pavement reflections',
    category: 'Text rendering',
    a: { model: 'seedream-4.5', seed: 'eval-p2-a' },
    b: { model: 'gpt-image-2', seed: 'eval-p2-b' },
  },
  {
    prompt:
      'Wide alpine landscape at dawn, Moraine Lake turquoise water, snow-capped peaks with alpenglow, pine forest foreground, crisp air, photorealistic',
    category: 'Landscapes',
    a: { model: 'flux.2-pro', seed: 'eval-p3-a' },
    b: { model: 'gemini-3-pro-image', seed: 'eval-p3-b' },
  },
  {
    prompt:
      'Minimal product flat lay of a matte-black chronograph watch on slate, soft directional light, subtle shadow, studio photography',
    category: 'Products',
    a: { model: 'qwen-image-3-pro', seed: 'eval-p4-a' },
    b: { model: 'recraft-v4.1-flash', seed: 'eval-p4-b' },
  },
]

/**
 * Optional post-vote reason chips for blind eval. Diagnostics without rubric
 * burden: one tap after voting, captures *why* the winner won.
 */
export const EVAL_REASON_OPTIONS: { id: string; label: string }[] = [
  { id: 'adherence', label: 'Better prompt adherence' },
  { id: 'composition', label: 'Better composition' },
  { id: 'faces', label: 'Cleaner faces / hands' },
  { id: 'text', label: 'Text rendered correctly' },
  { id: 'artifacts', label: 'Fewer artifacts' },
  { id: 'style', label: 'Stronger style' },
]

export const ASPECT_DIMENSIONS: Record<string, string> = {
  '1:1': '2048×2048',
  '16:9': '2048×1152',
  '9:16': '1152×2048',
  '4:3': '2048×1536',
  '3:2': '2048×1365',
}
