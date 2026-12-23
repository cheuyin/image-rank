/** Quality (Elo) vs cost dual bars for the top 5 models, anchored scale. */

import { Box, Card, HStack, Progress, Stack, Text } from '@chakra-ui/react'

import { MODELS_WITH_CATEGORIES, type LeaderboardEntry } from '../mock/data'
import { formatPerImage } from '../utils/format'

interface Props {
  eloOf: (model: LeaderboardEntry) => number
}

export default function QualityCostCard({ eloOf }: Props) {
  const byElo = [...MODELS_WITH_CATEGORIES].sort((a, b) => eloOf(b) - eloOf(a)).slice(0, 5)
  const maxPrice = Math.max(...byElo.map((m) => m.pricePerImageUsd))
  // Anchored absolute scale (1000-1500) so bar lengths stay honest (N12).
  const eloBarValue = (m: LeaderboardEntry) => Math.min(100, Math.max(0, ((eloOf(m) - 1000) / 500) * 100))

  return (
    <Card.Root>
      <Card.Header>
        <Card.Title as="h2">Quality vs cost: top 5 by Elo</Card.Title>
        <Card.Description>Teal = quality (Elo, anchored 1000-1500), orange = price per image. Shorter orange is cheaper.</Card.Description>
      </Card.Header>
      <Card.Body>
        <Stack gap={4}>
          {byElo.map((entry) => (
            <Box key={entry.id}>
              <HStack justify="space-between" mb={1}>
                <Text fontSize="sm" fontWeight="medium">{entry.name}</Text>
                <Text fontSize="sm" color="fg.muted" fontVariantNumeric="tabular-nums">
                  Elo {eloOf(entry)} · {formatPerImage(entry.pricePerImageUsd)}/img
                </Text>
              </HStack>
              <Stack gap={1}>
                <Progress.Root
                  value={eloBarValue(entry)}
                  colorPalette="brand"
                  size="sm"
                  aria-label={`${entry.name} quality (Elo)`}
                >
                  <Progress.Track><Progress.Range /></Progress.Track>
                </Progress.Root>
                <Progress.Root
                  value={(entry.pricePerImageUsd / maxPrice) * 100}
                  colorPalette="orange"
                  size="sm"
                  aria-label={`${entry.name} price per image`}
                >
                  <Progress.Track><Progress.Range /></Progress.Track>
                </Progress.Root>
              </Stack>
            </Box>
          ))}
        </Stack>
        <HStack justify="space-between" mt={2} fontSize="xs" color="fg.muted" fontVariantNumeric="tabular-nums" aria-hidden="true">
          <Text>Elo 1000</Text>
          <Text>1250</Text>
          <Text>1500</Text>
        </HStack>
      </Card.Body>
    </Card.Root>
  )
}
