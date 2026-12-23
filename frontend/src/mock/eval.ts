import type { Vote } from '../types'
import type { Category } from './models'

/** Blind-eval fixtures: pairs, vote labels/reasons, queue + resolution helpers. */

/** One side of a blind pair, carrying its frozen generation snapshot (N9). */
export interface PairSide {
  model: string
  imageSeed: string
  provider: string
  costUsd: number
  dimensions: string
  resolution: string
  runId: string
}
export interface EvalPair {
  /** Stable identity: votes key by this, never by queue position (N1). */
  id: string
  prompt: string
  category: Category
  aspect: string
  a: PairSide
  b: PairSide
}
export const EVAL_PAIRS: EvalPair[] = [
  {
    id: 'pair-p1',
    prompt:
      'Editorial portrait of a fisherwoman in her 60s, golden-hour harbour light, weathered hands mending a net, shallow depth of field, photorealistic',
    category: 'Portraits',
    aspect: '4:3',
    a: { model: 'gpt-image-2', imageSeed: 'eval-p1-a', provider: 'OpenAI', costUsd: 0.13, dimensions: '1728×1296', resolution: '2K', runId: 'run_mock_p1a' },
    b: { model: 'flux.2-pro', imageSeed: 'eval-p1-b', provider: 'Black Forest Labs', costUsd: 0.05, dimensions: '1728×1296', resolution: '2K', runId: 'run_mock_p1b' },
  },
  {
    id: 'pair-p2',
    prompt:
      'Street photograph of a café storefront at dusk, hand-painted sign reading exactly "True North Coffee: est. 2016", warm window glow, wet pavement reflections',
    category: 'Text rendering',
    aspect: '16:9',
    a: { model: 'seedream-4.5', imageSeed: 'eval-p2-a', provider: 'ByteDance', costUsd: 0.046, dimensions: '2064×1152', resolution: '2K', runId: 'run_mock_p2a' },
    b: { model: 'gpt-image-2', imageSeed: 'eval-p2-b', provider: 'OpenAI', costUsd: 0.13, dimensions: '2064×1152', resolution: '2K', runId: 'run_mock_p2b' },
  },
  {
    id: 'pair-p3',
    prompt:
      'Wide alpine landscape at dawn, Moraine Lake turquoise water, snow-capped peaks with alpenglow, pine forest foreground, crisp air, photorealistic',
    category: 'Landscapes',
    aspect: '16:9',
    a: { model: 'flux.2-pro', imageSeed: 'eval-p3-a', provider: 'Black Forest Labs', costUsd: 0.05, dimensions: '2064×1152', resolution: '2K', runId: 'run_mock_p3a' },
    b: { model: 'gemini-3-pro-image', imageSeed: 'eval-p3-b', provider: 'Google', costUsd: 0.09, dimensions: '2064×1152', resolution: '2K', runId: 'run_mock_p3b' },
  },
  {
    id: 'pair-p4',
    prompt:
      'Minimal product flat lay of a matte-black chronograph watch on slate, soft directional light, subtle shadow, studio photography',
    category: 'Products',
    aspect: '1:1',
    a: { model: 'qwen-image-3-pro', imageSeed: 'eval-p4-a', provider: 'Qwen', costUsd: 0.04, dimensions: '1536×1536', resolution: '2K', runId: 'run_mock_p4a' },
    b: { model: 'recraft-v4.1-flash', imageSeed: 'eval-p4-b', provider: 'Recraft', costUsd: 0.04, dimensions: '1536×1536', resolution: '2K', runId: 'run_mock_p4b' },
  },
]
/** Human labels for votes: never render the raw enum (F41). */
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