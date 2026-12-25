/** End-of-session summary; loading new pairs just reloads the server queue. */

import { Badge, Card, HStack, Stack, Text } from '@chakra-ui/react'

import { Button } from './ui/button'
import { VOTE_LABELS } from '../mock/data'
import type { Vote } from '../types'

interface Props {
  total: number
  counts: Record<Vote, number>
  onRestart: () => void
}

export default function EvalCompletion({ total, counts, onRestart }: Props) {
  return (
    <Card.Root>
      <Card.Body>
        <Stack gap={3}>
          <Text fontWeight="semibold" fontSize="lg">Session complete</Text>
          <Text color="fg.muted">
            All {total} pairs decided. Votes are saved on the server and feed the leaderboard.
          </Text>
          <HStack gap={2} flexWrap="wrap">
            {(Object.keys(VOTE_LABELS) as Vote[]).map((v) => (
              <Badge key={v} colorPalette="brand" variant="subtle">
                {VOTE_LABELS[v]}: {counts[v]}
              </Badge>
            ))}
          </HStack>
          <Button
            bg="primarySolid"
            color="primarySolidFg"
            size="lg"
            width="fit-content"
            onClick={onRestart}
          >
            Find new open pairs
          </Button>
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}
