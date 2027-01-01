/** End-of-session summary; loading new pairs just reloads the server queue. */

import { Badge, Button, Group, Paper, Stack, Text, Title } from '@mantine/core'

import { VOTE_LABELS } from '../constants/labels'
import type { Vote } from '../types'

interface Props {
  total: number
  counts: Record<Vote, number>
  onRestart: () => void
}

export default function EvalCompletion({ total, counts, onRestart }: Props) {
  return (
    <Paper withBorder p="lg">
      <Stack gap="sm" align="flex-start">
        <Title order={2} size="h3">
          Session complete
        </Title>
        <Text size="sm">
          All {total} pairs decided. Votes are saved on the server and feed the leaderboard.
        </Text>
        <Group gap="xs">
          {(Object.keys(VOTE_LABELS) as Vote[]).map((v) => (
            <Badge key={v} variant="default" size="sm">
              {VOTE_LABELS[v]}: {counts[v]}
            </Badge>
          ))}
        </Group>
        <Button size="md" onClick={onRestart}>
          Find new open pairs
        </Button>
      </Stack>
    </Paper>
  )
}
