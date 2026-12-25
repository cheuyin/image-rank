/** Quality (Elo) vs cost dual bars for the top 5 models, anchored scale. */

import { Box, Card, HStack, Progress, Stack, Text } from '@chakra-ui/react'

import type { LeaderboardRow } from '../types'
import { formatPerImage } from '../utils/format'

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
    <Card.Root>
      <Card.Header>
        <Card.Title as="h2">Quality vs cost: top 5 by Elo</Card.Title>
        <Card.Description>Solid bar = quality (Elo, anchored 1200-1800), muted bar = price per image. Shorter price bar is cheaper.</Card.Description>
      </Card.Header>
      <Card.Body>
        {byElo.length === 0 ? (
          <Text color="fg.muted" fontSize="sm">No rated models yet: blind-rate some pairs first.</Text>
        ) : (
          <Stack gap={4}>
            {byElo.map((entry) => (
              <Box key={entry.id}>
                <HStack justify="space-between" mb={1}>
                  <Text fontSize="sm" fontWeight="medium">{entry.name}</Text>
                  <Text fontSize="sm" color="fg.muted" fontVariantNumeric="tabular-nums">
                    Elo {entry.elo === null ? '–' : Math.round(entry.elo)} ·{' '}
                    {entry.pricePerImageUsd === null ? 'no cost data' : `${formatPerImage(entry.pricePerImageUsd)}/img`}
                  </Text>
                </HStack>
                <Stack gap={1}>
                  <Progress.Root
                    value={eloBarValue(entry)}
                    size="sm"
                    aria-label={`${entry.name} quality (Elo)`}
                  >
                    <Progress.Track>
                      <Progress.Range bg={{ base: '#09090b', _dark: '#fafafa' }} />
                    </Progress.Track>
                  </Progress.Root>
                  <Progress.Root
                    value={maxPrice > 0 ? ((entry.pricePerImageUsd ?? 0) / maxPrice) * 100 : 0}
                    size="sm"
                    aria-label={`${entry.name} price per image`}
                  >
                    <Progress.Track>
                      <Progress.Range bg={{ base: '#a1a1aa', _dark: '#52525b' }} />
                    </Progress.Track>
                  </Progress.Root>
                </Stack>
              </Box>
            ))}
          </Stack>
        )}
        <HStack justify="space-between" mt={2} fontSize="xs" color="fg.muted" fontVariantNumeric="tabular-nums" aria-hidden="true">
          <Text>Elo 1200</Text>
          <Text>1500</Text>
          <Text>1800</Text>
        </HStack>
      </Card.Body>
    </Card.Root>
  )
}
