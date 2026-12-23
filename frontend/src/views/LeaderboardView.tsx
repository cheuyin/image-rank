import { useMemo, useState } from 'react'
import {
  Badge,
  Box,
  Card,
  Heading,
  HStack,
  Progress,
  Stack,
  Table,
  Text,
} from '@chakra-ui/react'

import { SegmentedControl } from '../components/ui/segmented-control'
import { MOCK_MODELS } from '../mock/data'

const CATEGORIES = ['Overall', 'Portraits', 'Text rendering', 'Landscapes'] as const

export default function LeaderboardView() {
  const [category, setCategory] = useState<string>('Overall')

  const ranked = useMemo(() => {
    const score = (e: (typeof MOCK_MODELS)[number]) =>
      category === 'Overall' ? e.elo : (e.categoryWinRates[category] ?? 0) * 10 + e.elo / 100
    return [...MOCK_MODELS].sort((a, b) => score(b) - score(a))
  }, [category])

  const winRateOf = (e: (typeof MOCK_MODELS)[number]) =>
    category === 'Overall' ? e.winRate : (e.categoryWinRates[category] ?? 0)

  return (
    <Stack gap={6}>
      <Box>
        <Heading size="2xl">Leaderboard</Heading>
        <Text color="fg.muted">
          Bradley–Terry/Elo from blind pairwise votes (mock). Switch category to see per-task strengths.
        </Text>
      </Box>

      <SegmentedControl
        items={[...CATEGORIES]}
        value={category}
        onValueChange={(e) => e.value && setCategory(e.value)}
        width={{ base: '100%', md: 'fit-content' }}
      />

      <Card.Root>
        <Card.Body>
          <Table.Root>
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeader width="64px">#</Table.ColumnHeader>
                <Table.ColumnHeader>Model</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="end">Elo</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="end">Win %</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="end">$/img</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="end">Latency</Table.ColumnHeader>
                <Table.ColumnHeader>Seed</Table.ColumnHeader>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {ranked.map((entry, i) => (
                <Table.Row key={entry.id} background={i === 0 ? 'bg.subtle' : undefined}>
                  <Table.Cell fontWeight="semibold">{i + 1}</Table.Cell>
                  <Table.Cell>
                    <HStack gap={2}>
                      <Text fontWeight="medium">{entry.name}</Text>
                      {i === 0 && <Badge colorPalette="teal">Leader</Badge>}
                    </HStack>
                    <Text color="fg.muted" fontSize="xs">{entry.id} · {entry.provider} · {entry.ratedImages} rated</Text>
                  </Table.Cell>
                  <Table.Cell textAlign="end" fontWeight="semibold">{entry.elo}</Table.Cell>
                  <Table.Cell textAlign="end">{winRateOf(entry)}%</Table.Cell>
                  <Table.Cell textAlign="end">${entry.pricePerImageUsd.toFixed(3)}</Table.Cell>
                  <Table.Cell textAlign="end">{entry.latencySeconds}s</Table.Cell>
                  <Table.Cell>
                    {entry.supportsSeed ? (
                      <Badge colorPalette="purple" variant="subtle">seed</Badge>
                    ) : (
                      <Text color="fg.muted">—</Text>
                    )}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Card.Body>
      </Card.Root>

      <Card.Root>
        <Card.Header>
          <Card.Title>{category} win rates</Card.Title>
        </Card.Header>
        <Card.Body>
          <Stack gap={4}>
            {ranked.slice(0, 5).map((entry) => (
              <Box key={entry.id}>
                <HStack justify="space-between" mb={1}>
                  <Text fontSize="sm" fontWeight="medium">{entry.name}</Text>
                  <Text fontSize="sm" fontWeight="semibold">{winRateOf(entry)}%</Text>
                </HStack>
                <Progress.Root value={winRateOf(entry)} colorPalette="teal" size="sm" aria-label={`${entry.name} ${category} win rate`}>
                  <Progress.Track>
                    <Progress.Range />
                  </Progress.Track>
                </Progress.Root>
              </Box>
            ))}
          </Stack>
        </Card.Body>
      </Card.Root>
    </Stack>
  )
}
