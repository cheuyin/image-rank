/** One side of a blind pair: stored generation image, click to zoom, post-vote provenance. */

import { Badge, Group, Image, Stack, Text, Tooltip } from '@mantine/core'
import { LuCheck, LuEqual, LuX } from 'react-icons/lu'

import type { PairSide, Vote } from '../types'
import { formatPerImage } from '../utils/format'
import classes from './PairImageCard.module.css'

interface Props {
  sideKey: 'A' | 'B'
  side: PairSide
  prompt: string
  aspect: string
  /** Current vote on this pair (null while still blind). */
  vote: Vote | null
  /** Any vote cast: both sides reveal provenance, not just the winner. */
  revealed: boolean
  onZoom: (imageUrl: string) => void
}

export default function PairImageCard({
  sideKey,
  side,
  prompt,
  aspect,
  vote,
  revealed,
  onZoom,
}: Props) {
  const showProvenance = revealed && side.model !== ''
  const isWinner = vote === sideKey
  const isLoser = (vote === 'A' || vote === 'B') && !isWinner
  const isTie = vote === 'tie'
  const isBothBad = vote === 'both-bad'

  const frameClassName = [
    classes.frame,
    isWinner && classes.winner,
    isLoser && classes.dimmed,
    isTie && classes.tie,
    isBothBad && classes.bothBad,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Stack gap="xs">
      <Tooltip label="Click or press Space to expand" openDelay={350} position="top">
        <button
          type="button"
          className={frameClassName}
          aria-label={`Inspect ${sideKey}`}
          onClick={() => onZoom(side.imageUrl)}
        >
          <Image
            src={side.imageUrl}
            alt={`${sideKey}: ${aspect} generation (${side.dimensions} at ${side.resolution}) for prompt "${prompt.slice(0, 60)}..."`}
            className={classes.image}
          />
          {isWinner && (
            <Badge
              color="indigo"
              autoContrast
              size="sm"
              leftSection={<LuCheck size={12} aria-hidden="true" />}
              className={classes.statusBadge}
            >
              Selected
            </Badge>
          )}
          {isTie && (
            <Badge
              color="indigo"
              autoContrast
              size="sm"
              leftSection={<LuEqual size={12} aria-hidden="true" />}
              className={classes.statusBadge}
            >
              Tie
            </Badge>
          )}
          {isBothBad && (
            <Badge
              color="red"
              autoContrast
              size="sm"
              leftSection={<LuX size={12} aria-hidden="true" />}
              className={classes.statusBadge}
            >
              Both bad
            </Badge>
          )}
        </button>
      </Tooltip>
      <Group gap="xs" align="center">
        <Text size="sm" fw={isWinner ? 700 : 500} className={isWinner ? classes.winnerLabel : undefined}>
          {sideKey}
        </Text>
      </Group>
      {showProvenance && (
        <Text size="xs" ff="monospace" className={classes.provenance}>
          {side.model} · {side.provider} · {side.dimensions} ({side.resolution}) · run {side.runId} ·{' '}
          {formatPerImage(side.costUsd)}
        </Text>
      )}
    </Stack>
  )
}
