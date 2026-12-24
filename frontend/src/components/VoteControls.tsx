/** Rating controls: primary Prefer A/B row, secondary Tie/Both bad/Skip row. */

import type { RefObject } from 'react'
import { HStack, Kbd, Stack } from '@chakra-ui/react'

import { Button } from './ui/button'
import type { Vote } from '../types'

interface Props {
  vote: Vote | null
  index: number
  total: number
  nextRef: RefObject<HTMLButtonElement | null>
  onVote: (vote: Vote) => void
  onUndo: () => void
  onSkip: () => void
  onBack: () => void
  onNext: () => void
}

export default function VoteControls(props: Props) {
  const { vote, index, total } = props
  return (
    <Stack gap={2}>
      <HStack gap={3} flexWrap="wrap">
        <Button
          variant="ghost"
          aria-label="Previous pair"
          disabled={index === 0}
          onClick={props.onBack}
        >
          ← Back
        </Button>
        <Button
          flex={{ base: '1 1 100%', md: '1' }}
          minWidth={0}
          size="lg"
          h="48px"
          bg={vote === 'A' ? 'primarySolid' : undefined}
          color={vote === 'A' ? 'white' : undefined}
          variant={vote === 'A' ? 'solid' : 'outline'}
          colorPalette="brand"
          aria-pressed={vote === 'A'}
          onClick={() => props.onVote('A')}
        >
          Prefer A <Kbd>A</Kbd>
        </Button>
        <Button
          flex={{ base: '1 1 100%', md: '1' }}
          minWidth={0}
          size="lg"
          h="48px"
          bg={vote === 'B' ? 'primarySolid' : undefined}
          color={vote === 'B' ? 'white' : undefined}
          variant={vote === 'B' ? 'solid' : 'outline'}
          colorPalette="brand"
          aria-pressed={vote === 'B'}
          onClick={() => props.onVote('B')}
        >
          Prefer B <Kbd>B</Kbd>
        </Button>
      </HStack>
      <HStack gap={3} flexWrap="wrap">
        <Button
          variant={vote === 'tie' ? 'solid' : 'outline'}
          colorPalette="brand"
          aria-pressed={vote === 'tie'}
          onClick={() => props.onVote('tie')}
        >
          Tie <Kbd>T</Kbd>
        </Button>
        <Button
          variant={vote === 'both-bad' ? 'solid' : 'outline'}
          colorPalette="red"
          aria-pressed={vote === 'both-bad'}
          onClick={() => props.onVote('both-bad')}
        >
          Both bad <Kbd>X</Kbd>
        </Button>
        <Button variant="ghost" onClick={props.onSkip}>
          Skip <Kbd>S</Kbd>
        </Button>
        {vote && (
          <>
            <Button variant="ghost" colorPalette="red" onClick={props.onUndo}>
              Undo vote
            </Button>
            <Button
              ref={props.nextRef}
              bg="primarySolid"
              color="white"
              colorPalette="brand"
              size="lg"
              flex="1"
              disabled={index >= total - 1}
              onClick={props.onNext}
            >
              Next pair <Kbd>Enter</Kbd>
            </Button>
          </>
        )}
      </HStack>
    </Stack>
  )
}
