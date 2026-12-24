/** League seats: active models ranked by Elo, challengers, and former seats. */

import { Badge, Box, Card, HStack, Stack, Text } from '@chakra-ui/react'

import type { LeaderboardRow, RosterEntryResponse } from '../types'
import { formatPerImage } from '../utils/format'
import { displayModelName } from '../utils/mapLeaderboard'

const STATUS_LABEL: Record<string, string> = {
  active: 'Active',
  challenger: 'Challenging',
  retired: 'Retired',
  archived: 'Archived',
}

interface Props {
  entries: RosterEntryResponse[]
  targetSize: number
  rowsBySlug: Map<string, LeaderboardRow>
  loading?: boolean
}

export default function RosterLeague({ entries, targetSize, rowsBySlug, loading = false }: Props) {
  const actives = entries
    .filter((e) => e.status === 'active')
    .sort(
      (a, b) =>
        (rowsBySlug.get(b.model_slug)?.elo ?? -1) - (rowsBySlug.get(a.model_slug)?.elo ?? -1),
    )
  const challengers = entries.filter((e) => e.status === 'challenger')
  const former = entries.filter((e) => e.status === 'retired' || e.status === 'archived')

  return (
    <Card.Root>
      <Card.Header>
        <Card.Title as="h2">League · {actives.length} of {targetSize} seats filled</Card.Title>
        <Card.Description>Ranked by current Elo from decided blind votes.</Card.Description>
      </Card.Header>
      <Card.Body>
        {loading ? (
          <Text color="fg.muted" fontSize="sm">Loading league…</Text>
        ) : actives.length === 0 && challengers.length === 0 ? (
          <Text color="fg.muted" fontSize="sm">No ranked models yet.</Text>
        ) : (
          <Stack gap={2}>
            {actives.map((entry, i) => {
              const row = rowsBySlug.get(entry.model_slug)
              return (
                <HStack key={entry.id} gap={3} py={2} borderBottomWidth="1px" borderColor="border.subtle">
                  <Text fontWeight="semibold" fontVariantNumeric="tabular-nums" width="24px">{i + 1}</Text>
                  <Box flex="1" minWidth={0}>
                    <Text fontWeight="medium">{displayModelName(entry.model_slug)}</Text>
                    <Text color="fg.muted" fontSize="xs" fontFamily="mono" overflowWrap="anywhere">
                      {entry.model_slug} · {row?.provider ?? entry.lab}
                    </Text>
                  </Box>
                  <Text color="fg.muted" fontSize="xs" fontFamily="mono" display={{ base: 'none', md: 'block' }}>
                    {row ? `${row.wins}W · ${row.losses}L · ${row.ties}T` : 'no pairs yet'}
                  </Text>
                  <Text fontVariantNumeric="tabular-nums" width="64px" textAlign="end">
                    {row?.elo === null || row === undefined ? '–' : Math.round(row.elo)}
                  </Text>
                  <Text color="fg.muted" fontSize="xs" width="76px" textAlign="end" fontVariantNumeric="tabular-nums" display={{ base: 'none', md: 'block' }}>
                    {row?.pricePerImageUsd === null || row === undefined ? '' : formatPerImage(row.pricePerImageUsd)}
                  </Text>
                  <Badge colorPalette="brand" variant="subtle">{STATUS_LABEL[entry.status] ?? entry.status}</Badge>
                </HStack>
              )
            })}
            {challengers.map((entry) => (
              <HStack key={entry.id} gap={3} py={2} borderBottomWidth="1px" borderColor="border.subtle">
                <Text width="24px" color="fg.muted">–</Text>
                <Box flex="1" minWidth={0}>
                  <Text fontWeight="medium">{displayModelName(entry.model_slug)}</Text>
                  <Text color="fg.muted" fontSize="xs" fontFamily="mono" overflowWrap="anywhere">
                    {entry.model_slug} · qualifying vs champion + median
                  </Text>
                </Box>
                <Badge colorPalette="orange" variant="subtle">{STATUS_LABEL[entry.status] ?? entry.status}</Badge>
              </HStack>
            ))}
          </Stack>
        )}
        {former.length > 0 && (
          <Text color="fg.muted" fontSize="xs" mt={3}>
            Former seats: {former.map((e) => `${displayModelName(e.model_slug)} (${e.status})`).join(' · ')}
          </Text>
        )}
      </Card.Body>
    </Card.Root>
  )
}
