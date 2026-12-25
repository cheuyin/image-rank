/** One side of a blind pair: stored generation image, click to zoom, post-vote provenance. */

import { Image, Stack, Text } from '@mantine/core'

import type { PairSide } from '../types'
import { formatPerImage } from '../utils/format'
import classes from './PairImageCard.module.css'

interface Props {
  sideKey: 'A' | 'B'
  side: PairSide
  prompt: string
  aspect: string
  /** This side is the user's pick (outlined). */
  voted: boolean
  /** Any vote cast: both sides reveal provenance, not just the winner. */
  revealed: boolean
  onZoom: (imageUrl: string) => void
}

export default function PairImageCard({
  sideKey,
  side,
  prompt,
  aspect,
  voted,
  revealed,
  onZoom,
}: Props) {
  const showProvenance = revealed && side.model !== ''
  return (
    <Stack gap="xs">
      <button
        type="button"
        className={`${classes.frame}${voted ? ` ${classes.voted}` : ''}`}
        aria-label={`Inspect ${sideKey}`}
        onClick={() => onZoom(side.imageUrl)}
      >
        <Image
          src={side.imageUrl}
          alt={`${sideKey}: ${aspect} generation (${side.dimensions} at ${side.resolution}) for prompt "${prompt.slice(0, 60)}..."`}
          className={classes.image}
        />
      </button>
      <Text size="sm" fw={500}>
        {sideKey}
      </Text>
      {showProvenance && (
        <Text size="xs" ff="monospace" className={classes.provenance}>
          {side.model} · {side.provider} · {side.dimensions} ({side.resolution}) · run {side.runId} ·{' '}
          {formatPerImage(side.costUsd)}
        </Text>
      )}
    </Stack>
  )
}
