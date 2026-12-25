/** Rating controls: symmetric A/B primary row matching the image grid, balanced utility bar below. */

import type { RefObject } from 'react'
import { Grid, HStack, Kbd, Stack } from '@chakra-ui/react'

import { Button } from './ui/button'
import type { Vote } from '../types'

interface Props {
  vote: Vote | null
  index: number
  total: number
  nextRef: RefObject<HTMLButtonElement | null>
  onVote: (vote: Vote) => void
  onVoid: () => void
  onSkip: () => void
  onBack: () => void
  onNext: () => void
}

export default function VoteControls(props: Props) {
  const { vote, index, total } = props
  const locked = vote !== null
  return (
    <Stack gap={3}>
      <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap={4}>
        <Button
          width="100%"
          size="lg"
          h="48px"
          bg={vote === 'A' ? 'primarySolid' : undefined}
          color={vote === 'A' ? 'white' : undefined}
          variant={vote === 'A' ? 'solid' : 'outline'}
          colorPalette="brand"
          aria-pressed={vote === 'A'}
          disabled={locked && vote !== 'A'}
          onClick={() => props.onVote('A')}
        >
          Prefer A <Kbd>A</Kbd>
        </Button>
        <Button
          width="100%"
          size="lg"
          h="48px"
          bg={vote === 'B' ? 'primarySolid' : undefined}
          color={vote === 'B' ? 'white' : undefined}
          variant={vote === 'B' ? 'solid' : 'outline'}
          colorPalette="brand"
          aria-pressed={vote === 'B'}
          disabled={locked && vote !== 'B'}
          onClick={() => props.onVote('B')}
        >
          Prefer B <Kbd>B</Kbd>
        </Button>
      </Grid>

      <Grid
        templateColumns={{ base: '1fr', md: '1fr auto 1fr' }}
        gap={3}
        alignItems="center"
      >
        <HStack justify={{ base: 'center', md: 'flex-start' }} gap={2}>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Previous pair"
            disabled={index === 0}
            onClick={props.onBack}
          >
            ← Back
          </Button>
          {locked && (
            <Button
              variant="ghost"
              size="sm"
              colorPalette="red"
              aria-label="Void this pair as a misclick"
              onClick={props.onVoid}
            >
              Void pair
            </Button>
          )}
        </HStack>

        <HStack justify="center" gap={2} flexWrap="wrap">
          <Button
            size="sm"
            variant={vote === 'tie' ? 'solid' : 'outline'}
            colorPalette="brand"
            aria-pressed={vote === 'tie'}
            disabled={locked && vote !== 'tie'}
            onClick={() => props.onVote('tie')}
          >
            Tie <Kbd>T</Kbd>
          </Button>
          <Button
            size="sm"
            variant={vote === 'both-bad' ? 'solid' : 'outline'}
            colorPalette="red"
            aria-pressed={vote === 'both-bad'}
            disabled={locked && vote !== 'both-bad'}
            onClick={() => props.onVote('both-bad')}
          >
            Both bad <Kbd>X</Kbd>
          </Button>
          <Button size="sm" variant="ghost" disabled={locked} onClick={props.onSkip}>
            Skip <Kbd>S</Kbd>
          </Button>
        </HStack>

        <HStack justify={{ base: 'center', md: 'flex-end' }}>
          {vote && (
            <Button
              ref={props.nextRef}
              bg="primarySolid"
              color="white"
              colorPalette="brand"
              size="sm"
              disabled={index >= total - 1}
              onClick={props.onNext}
            >
              Next pair <Kbd>Enter</Kbd>
            </Button>
          )}
        </HStack>
      </Grid>
    </Stack>
  )
}
