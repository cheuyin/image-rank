import type { Vote } from '../types'

/** Blind-eval fixtures: vote labels. */

/** Human labels for votes: never render the raw enum. */
export const VOTE_LABELS: Record<Vote, string> = {
  A: 'Prefer A',
  B: 'Prefer B',
  tie: 'Tie',
  'both-bad': 'Both bad',
}
