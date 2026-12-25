/** Rating controls: symmetric A/B primary row matching the image grid, balanced utility bar below. */

import type { RefObject } from 'react'
import { Button, Kbd, SimpleGrid, Stack } from '@mantine/core'

import type { Vote } from '../types'
import classes from './VoteControls.module.css'

interface Props {
  vote: Vote | null
  index: number
  total: number
  nextRef: RefObject<HTMLButtonElement | null>
  onVote: (vote: Vote) => void
  onVoid: () => void
  onSkip: () => void
  onNext: () => void
}

export default function VoteControls(props: Props) {
  const { vote, index, total } = props
  const locked = vote !== null
  return (
    <Stack gap="sm">
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        <Button
          fullWidth
          size="lg"
          variant={vote === 'A' ? 'filled' : 'default'}
          aria-pressed={vote === 'A'}
          disabled={locked && vote !== 'A'}
          onClick={() => props.onVote('A')}
        >
          Prefer A <Kbd ml="xs">A</Kbd>
        </Button>
        <Button
          fullWidth
          size="lg"
          variant={vote === 'B' ? 'filled' : 'default'}
          aria-pressed={vote === 'B'}
          disabled={locked && vote !== 'B'}
          onClick={() => props.onVote('B')}
        >
          Prefer B <Kbd ml="xs">B</Kbd>
        </Button>
      </SimpleGrid>

      <div className={classes.utilityBar}>
        <div className={classes.leftSlot}>
          {locked && (
            <Button
              variant="default"
              c="red"
              size="sm"
              aria-label="Void this pair as a misclick"
              onClick={props.onVoid}
            >
              Void pair
            </Button>
          )}
        </div>

        <div className={classes.centerSlot}>
          <Button
            size="sm"
            variant={vote === 'tie' ? 'filled' : 'default'}
            aria-pressed={vote === 'tie'}
            disabled={locked && vote !== 'tie'}
            onClick={() => props.onVote('tie')}
          >
            Tie <Kbd ml={6}>T</Kbd>
          </Button>
          <Button
            size="sm"
            variant={vote === 'both-bad' ? 'filled' : 'default'}
            color={vote === 'both-bad' ? 'red' : undefined}
            c={vote === 'both-bad' ? undefined : 'red'}
            aria-pressed={vote === 'both-bad'}
            disabled={locked && vote !== 'both-bad'}
            onClick={() => props.onVote('both-bad')}
          >
            Both bad <Kbd ml={6}>X</Kbd>
          </Button>
          <Button size="sm" variant="default" disabled={locked} onClick={props.onSkip}>
            Skip <Kbd ml={6}>S</Kbd>
          </Button>
        </div>

        <div className={classes.rightSlot}>
          {locked && (
            <Button
              ref={props.nextRef}
              size="sm"
              disabled={index >= total - 1}
              onClick={props.onNext}
            >
              Next pair <Kbd ml={6}>Enter</Kbd>
            </Button>
          )}
        </div>
      </div>
    </Stack>
  )
}
