/** Quality (Elo) vs cost dual bars for the top 5 models, anchored scale. */

import { Box, Group, Paper, Progress, Stack, Text, Title } from '@mantine/core'

import type { LeaderboardRow } from '../types'
import { formatPerImage } from '../utils/format'
import classes from './QualityCostCard.module.css'

interface Props {
  entries: LeaderboardRow[]
}

export default function QualityCostCard({ entries }: Props) {
  const byElo = [...entries]
    .filter((e) => e.elo !== null)
    .sort((a, b) => (b.elo ?? 0) - (a.elo ?? 0))
    .slice(0, 5)
  const maxPrice = Math.max(0, ...byElo.map((m) => m.pricePerImageUsd ?? 0))
  // Anchored absolute scale (1200-1800) so bar lengths stay honest.
  const eloBarValue = (m: LeaderboardRow) =>
    Math.min(100, Math.max(0, (((m.elo ?? 1500) - 1200) / 600) * 100))

  return (
    <Paper withBorder p="lg">
      <Stack gap="md">
        <Box>
          <Title order={2} size="h3">
            Quality vs cost: top 5 by Elo
          </Title>
          <Text size="sm">
            Solid bar = quality (Elo, anchored 1200-1800), muted bar = price per image. Shorter
            price bar is cheaper.
          </Text>
        </Box>

        {byElo.length === 0 ? (
          <Text size="sm">No rated models yet: blind-rate some pairs first.</Text>
        ) : (
          <Stack gap="md">
            {byElo.map((entry) => (
              <Box key={entry.id}>
                <Group justify="space-between" mb={4} gap="xs">
                  <Text size="sm" fw={500}>
                    {entry.name}
                  </Text>
                  <Text size="sm" className="tabular-nums">
                    Elo {entry.elo === null ? '–' : Math.round(entry.elo)} ·{' '}
                    {entry.pricePerImageUsd === null
                      ? 'no cost data'
                      : `${formatPerImage(entry.pricePerImageUsd)}/img`}
                  </Text>
                </Group>
                <Stack gap={4}>
                  <Progress
                    value={eloBarValue(entry)}
                    size="sm"
                    classNames={{ root: classes.progressRoot }}
                    aria-label={`${entry.name} quality (Elo)`}
                  />
                  <Progress
                    value={maxPrice > 0 ? ((entry.pricePerImageUsd ?? 0) / maxPrice) * 100 : 0}
                    color="gray"
                    size="sm"
                    classNames={{ root: classes.progressRoot }}
                    aria-label={`${entry.name} price per image`}
                  />
                </Stack>
              </Box>
            ))}
          </Stack>
        )}

        <Group justify="space-between" className="tabular-nums" aria-hidden="true">
          <Text size="xs">Elo 1200</Text>
          <Text size="xs">1500</Text>
          <Text size="xs">1800</Text>
        </Group>
      </Stack>
    </Paper>
  )
}
