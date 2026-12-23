import type { Vote } from '../types'

/** Blind-eval fixtures: vote labels/reasons and mock resolution specs. */

/** Human labels for votes: never render the raw enum. */
export const VOTE_LABELS: Record<Vote, string> = {
  A: 'Prefer A',
  B: 'Prefer B',
  tie: 'Tie',
  'both-bad': 'Both bad',
}
/**
 * Optional post-vote reason chips, branched by vote type: winner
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
/** Resolution tiers actually affect mock cost + dimensions. */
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
/** Mocked output dimensions for aspect × resolution (estimate shown pre-run). */
export function mockDimensions(aspect: string, resolution: string): string {
  const [w, h] = BASE_DIMENSIONS[aspect] ?? BASE_DIMENSIONS['16:9']
  const scale = RESOLUTION_SPECS[resolution]?.scale ?? 1
  const round16 = (n: number) => Math.round((n * scale) / 16) * 16
  return `${round16(w)}×${round16(h)}`
}
export function mockResolutionCostMultiplier(resolution: string): number {
  return RESOLUTION_SPECS[resolution]?.costMultiplier ?? 1
}
