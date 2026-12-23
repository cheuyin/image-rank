import type { Category } from './models'

/** Dashboard run/category fixtures. */

export interface RecentRun {
  id: string
  promptFull: string
  models: number
  status: 'completed' | 'running' | 'failed'
  costUsd: number
  startedAgo: string
  error?: string
}
export const RECENT_RUNS: RecentRun[] = [
  { id: 'run_8f2c', promptFull: 'Editorial portrait of a fisherwoman in her 60s, golden-hour harbour light, weathered hands mending a net, shallow depth of field, photorealistic', models: 7, status: 'completed', costUsd: 3.42, startedAgo: '12 min ago' },
  { id: 'run_8f1a', promptFull: 'Street photograph of a café storefront at dusk, hand-painted sign reading exactly "True North Coffee: est. 2016", warm window glow, wet pavement reflections', models: 7, status: 'completed', costUsd: 3.42, startedAgo: '38 min ago' },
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