/** League seats: active models ranked by Elo, challengers, and former seats. */

import { Fragment } from 'react'
import { ActionIcon, Badge, Box, Divider, Group, Paper, Stack, Text, Title, Tooltip } from '@mantine/core'
import { LuArchive, LuMinus, LuPlus } from 'react-icons/lu'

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
  onChangeTargetSize?: (next: number) => void
  onRetire?: (entry: RosterEntryResponse) => void
}

export default function RosterLeague({
  entries,
  targetSize,
  rowsBySlug,
  loading = false,
  onChangeTargetSize,
  onRetire,
}: Props) {
  const actives = entries
    .filter((e) => e.status === 'active')
    .sort(
      (a, b) =>
        (rowsBySlug.get(b.model_slug)?.elo ?? -1) - (rowsBySlug.get(a.model_slug)?.elo ?? -1),
    )
  const challengers = entries.filter((e) => e.status === 'challenger')
  const former = entries.filter((e) => e.status === 'retired' || e.status === 'archived')
  const canShrink = targetSize > Math.max(1, actives.length)

  return (
    <Paper withBorder p="lg">
      <Stack gap="md">
        <Group justify="space-between" align="flex-start" gap="sm" wrap="wrap">
          <Box>
            <Title order={2} size="h3">
              League · {actives.length} of {targetSize} seats filled
            </Title>
            <Text size="sm">Ranked by current Elo from decided blind votes.</Text>
          </Box>
          {onChangeTargetSize && (
            <Group gap={6} wrap="nowrap">
              <Text size="xs" c="dimmed">
                Seats
              </Text>
              <Tooltip
                label={
                  canShrink
                    ? 'Remove one open seat'
                    : 'Cannot remove seats below active model count'
                }
              >
                <ActionIcon
                  variant="default"
                  size="sm"
                  aria-label="Remove league seat"
                  disabled={!canShrink}
                  onClick={() => onChangeTargetSize(targetSize - 1)}
                >
                  <LuMinus size={14} aria-hidden="true" />
                </ActionIcon>
              </Tooltip>
              <Text size="sm" fw={600} className="tabular-nums" w={22} ta="center">
                {targetSize}
              </Text>
              <Tooltip label="Add one seat">
                <ActionIcon
                  variant="default"
                  size="sm"
                  aria-label="Add league seat"
                  onClick={() => onChangeTargetSize(targetSize + 1)}
                >
                  <LuPlus size={14} aria-hidden="true" />
                </ActionIcon>
              </Tooltip>
            </Group>
          )}
        </Group>

        {loading ? (
          <Text size="sm">Loading league...</Text>
        ) : actives.length === 0 && challengers.length === 0 ? (
          <Text size="sm">No ranked models yet.</Text>
        ) : (
          <Stack gap={0}>
            {actives.map((entry, i) => {
              const row = rowsBySlug.get(entry.model_slug)
              return (
                <Fragment key={entry.id}>
                  {i > 0 && <Divider />}
                  <Group gap="sm" py="sm" wrap="nowrap" align="center">
                    <Text fw={600} className="tabular-nums" w={24}>
                      {i + 1}
                    </Text>
                    <Box flex={1} miw={0}>
                      <Text fw={500} size="sm">
                        {displayModelName(entry.model_slug)}
                      </Text>
                      <Text size="xs" ff="monospace" truncate>
                        {entry.model_slug} · {row?.provider ?? entry.lab}
                      </Text>
                    </Box>
                    <Text size="xs" ff="monospace" visibleFrom="sm">
                      {row ? `${row.wins}W · ${row.losses}L · ${row.ties}T` : 'no pairs yet'}
                    </Text>
                    <Text className="tabular-nums" w={60} ta="right" size="sm">
                      {row?.elo === null || row === undefined ? '–' : Math.round(row.elo)}
                    </Text>
                    <Text size="xs" w={72} ta="right" className="tabular-nums" visibleFrom="sm">
                      {row?.pricePerImageUsd === null || row === undefined
                        ? ''
                        : formatPerImage(row.pricePerImageUsd)}
                    </Text>
                    <Badge variant="default" size="sm">
                      {STATUS_LABEL[entry.status] ?? entry.status}
                    </Badge>
                    {onRetire && (
                      <Tooltip label="Retire from league">
                        <ActionIcon
                          variant="default"
                          size="sm"
                          aria-label={`Retire ${displayModelName(entry.model_slug)}`}
                          onClick={() => onRetire(entry)}
                        >
                          <LuArchive size={14} aria-hidden="true" />
                        </ActionIcon>
                      </Tooltip>
                    )}
                  </Group>
                </Fragment>
              )
            })}
            {challengers.map((entry, idx) => (
              <Fragment key={entry.id}>
                {(actives.length > 0 || idx > 0) && <Divider />}
                <Group gap="sm" py="sm" wrap="nowrap" align="center">
                  <Text w={24}>–</Text>
                  <Box flex={1} miw={0}>
                    <Text fw={500} size="sm">
                      {displayModelName(entry.model_slug)}
                    </Text>
                    <Text size="xs" ff="monospace" truncate>
                      {entry.model_slug} · qualifying vs champion + median
                    </Text>
                  </Box>
                  <Badge variant="dot" color="yellow" size="sm">
                    {STATUS_LABEL[entry.status] ?? entry.status}
                  </Badge>
                </Group>
              </Fragment>
            ))}
          </Stack>
        )}

        {former.length > 0 && (
          <Text size="xs">
            Former seats: {former.map((e) => `${displayModelName(e.model_slug)} (${e.status})`).join(' · ')}
          </Text>
        )}
      </Stack>
    </Paper>
  )
}
