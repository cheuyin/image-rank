import type { Vote } from '../types'

/** Blind-eval fixtures: vote labels and optional reason chips. */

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
