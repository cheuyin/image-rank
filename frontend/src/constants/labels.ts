import type { Vote } from '../types'

/** Human-readable labels for blind-eval votes: never render the raw enum. */
export const VOTE_LABELS: Record<Vote, string> = {
  A: 'Prefer A',
  B: 'Prefer B',
  tie: 'Tie',
  'both-bad': 'Both bad',
}
