/** End-of-session summary with two-step restart guard (N6). */

import { useState } from 'react'
import { Badge, Card, HStack, Stack, Text } from '@chakra-ui/react'

import { Button } from './ui/button'
import { VOTE_LABELS } from '../mock/data'
import type { Vote } from '../types'

interface Props {
  total: number
  counts: Record<Vote, number>
  frozenVotes: number
  onRestart: () => void
}

export default function EvalCompletion({ total, counts, frozenVotes, onRestart }: Props) {
  const [confirmRestart, setConfirmRestart] = useState(false)
  return (
    <Card.Root>
      <Card.Body>
        <Stack gap={3}>
          <Text fontWeight="semibold" fontSize="lg">Session complete</Text>
          <Text color="fg.muted">
            All {total} pairs decided (mock session: votes persist in this browser only).
          </Text>
          <HStack gap={2} flexWrap="wrap">
            {(Object.keys(VOTE_LABELS) as Vote[]).map((v) => (
              <Badge key={v} colorPalette="brand" variant="subtle">
                {VOTE_LABELS[v]}: {counts[v]}
              </Badge>
            ))}
          </HStack>
          {confirmRestart ? (
            <HStack gap={2} flexWrap="wrap">
              <Button bg="primarySolid" color="white" colorPalette="red" size="lg" width="fit-content" onClick={onRestart}>
                Confirm restart: clears {frozenVotes} votes
              </Button>
              <Button variant="outline" size="lg" onClick={() => setConfirmRestart(false)}>
                Keep session
              </Button>
            </HStack>
          ) : (
            <Button bg="primarySolid" color="white" size="lg" width="fit-content" onClick={() => setConfirmRestart(true)}>
              Start a new session
            </Button>
          )}
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}
