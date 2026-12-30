import { Fragment, useMemo, useState } from 'react'
import {
  Badge,
  Box,
  Button,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  Title,
  Tooltip,
  UnstyledButton,
} from '@mantine/core'

import { EmptyState } from '../components/EmptyState'
import QualityCostCard from '../components/QualityCostCard'
import { useLeaderboard } from '../hooks/useLeaderboard'
import type { LeaderboardRow } from '../types'
import { formatLatency, formatPerImage } from '../utils/format'
import classes from './LeaderboardView.module.css'

type SortKey = 'winRate' | 'elo' | 'price' | 'latency'

const PROVISIONAL_VOTE_THRESHOLD = 25

export default function LeaderboardView() {
  const { rows, loading, loadError, refresh } = useLeaderboard()
  const [sortKey, setSortKey] = useState<SortKey>('winRate')
  const [descending, setDescending] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const totalVotes = useMemo(
    () => Math.round(rows.reduce((sum, m) => sum + m.pairsRated, 0) / 2),
    [rows],
  )

  const ranked = useMemo(() => {
    const value = (m: LeaderboardRow) =>
      sortKey === 'winRate'
        ? (m.winRate ?? -1)
        : sortKey === 'elo'
          ? (m.elo ?? Number.NEGATIVE_INFINITY)
          : sortKey === 'price'
            ? (m.pricePerImageUsd ?? Number.POSITIVE_INFINITY)
            : (m.latencySeconds ?? Number.POSITIVE_INFINITY)
    return [...rows].sort((a, b) => (descending ? value(b) - value(a) : value(a) - value(b)))
  }, [rows, sortKey, descending])

  function toggleSort(key: SortKey) {
    if (key === sortKey) setDescending((d) => !d)
    else {
      setSortKey(key)
      setDescending(key !== 'price' && key !== 'latency')
    }
  }

  const sortButton = (key: SortKey, label: string) => (
    <UnstyledButton
      aria-label={`Sort by ${label}${sortKey === key ? `, currently ${descending ? 'descending' : 'ascending'}` : ''}`}
      fw={600}
      fz="xs"
      onClick={() => toggleSort(key)}
    >
      {label} {sortKey === key ? (descending ? '↓' : '↑') : ''}
    </UnstyledButton>
  )

  return (
    <Stack gap="lg">
      <Box>
        <Group gap="sm" align="baseline" wrap="wrap">
          <Title order={1} tabIndex={-1}>
            Leaderboard
          </Title>
          {totalVotes > 0 && (
            <Tooltip label="Unique decided blind votes (each vote involves two models, so the Votes column sums to twice this number).">
              <Badge variant="default" size="md" className="tabular-nums">
                {totalVotes} total {totalVotes === 1 ? 'vote' : 'votes'}
              </Badge>
            </Tooltip>
          )}
        </Group>
        <Text size="sm">
          Computed from decided blind votes. Elo is Bradley-Terry strength; Win % is the head-to-head
          record (ties count half). Below {PROVISIONAL_VOTE_THRESHOLD} votes a rank is provisional.
        </Text>
      </Box>

      {loading ? (
        <Text size="sm">Loading leaderboard...</Text>
      ) : loadError ? (
        <EmptyState
          title="Couldn't load the leaderboard"
          description={`The backend did not answer: ${loadError}`}
        >
          <Button size="sm" variant="default" onClick={() => void refresh()}>
            Reload leaderboard
          </Button>
        </EmptyState>
      ) : ranked.length === 0 ? (
        <EmptyState
          title="No ratings yet"
          description="Generate images from at least two models and blind-rate them; rankings appear here."
        />
      ) : (
        <Paper withBorder>
          <Table.ScrollContainer minWidth={600}>
            <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th className={classes.headerCell} w={48}>
                    #
                  </Table.Th>
                  <Table.Th className={classes.headerCell}>Model</Table.Th>
                  <Table.Th className={`${classes.headerCell} ${classes.numericCell}`}>
                    <Tooltip label="Bradley-Terry strength, centered at 1500.">
                      <span>{sortButton('elo', 'Elo')}</span>
                    </Tooltip>
                  </Table.Th>
                  <Table.Th className={`${classes.headerCell} ${classes.numericCell}`}>
                    {sortButton('winRate', 'Win %')}
                  </Table.Th>
                  <Table.Th className={`${classes.headerCell} ${classes.numericCell}`}>
                    <Tooltip label={`Head-to-head votes involving this model (including ties and both-bad). Below ${PROVISIONAL_VOTE_THRESHOLD} votes a rank is provisional.`}>
                      <span tabIndex={0}>Votes</span>
                    </Tooltip>
                  </Table.Th>
                  <Table.Th className={`${classes.headerCell} ${classes.numericCell}`}>
                    <Tooltip label="Average recorded cost per image across all generations.">
                      <span>{sortButton('price', '$/img')}</span>
                    </Tooltip>
                  </Table.Th>
                  <Table.Th className={`${classes.headerCell} ${classes.numericCell}`}>
                    {sortButton('latency', 'Latency')}
                  </Table.Th>
                  <Table.Th className={classes.headerCell} aria-label="Actions" />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {ranked.map((entry, i) => {
                  const n = entry.pairsRated
                  const winRate = entry.winRate
                  const expanded = expandedId === entry.id
                  return (
                    <Fragment key={entry.id}>
                      <Table.Tr className={i === 0 && sortKey === 'winRate' ? classes.topRow : undefined}>
                        <Table.Td fw={600} className="tabular-nums">
                          {i + 1}
                        </Table.Td>
                        <Table.Td miw={0}>
                          <Group gap="xs">
                            <Text fw={500} size="sm">
                              {entry.name}
                            </Text>
                            {i === 0 && sortKey === 'winRate' && winRate !== null && (
                              <Badge size="sm">Top rated</Badge>
                            )}
                            {n < PROVISIONAL_VOTE_THRESHOLD && (
                              <Badge variant="dot" color="yellow" size="sm">
                                Provisional
                              </Badge>
                            )}
                            {entry.refusals > 0 && (
                              <Tooltip
                                label={`Blocked by moderation on: ${entry.refusedPrompts.join(', ')}`}
                              >
                                <Badge variant="light" color="red" size="sm">
                                  {entry.refusals} refused
                                </Badge>
                              </Tooltip>
                            )}
                          </Group>
                          <Text size="xs" ff="monospace" className={classes.slugLine}>
                            {entry.id} · {entry.provider}
                          </Text>
                        </Table.Td>
                        <Table.Td fw={600} className={classes.numericCell}>
                          {entry.elo === null ? '–' : Math.round(entry.elo)}
                        </Table.Td>
                        <Table.Td className={classes.numericCell}>
                          {winRate === null ? '–' : `${winRate}%`}
                        </Table.Td>
                        <Table.Td className={classes.numericCell}>{n}</Table.Td>
                        <Table.Td className={classes.numericCell}>
                          {entry.pricePerImageUsd === null ? '–' : formatPerImage(entry.pricePerImageUsd)}
                        </Table.Td>
                        <Table.Td className={classes.numericCell}>
                          {entry.latencySeconds === null ? '–' : formatLatency(entry.latencySeconds)}
                        </Table.Td>
                        <Table.Td className={classes.actionsCell}>
                          <Button
                            size="compact-xs"
                            variant="default"
                            aria-expanded={expanded}
                            aria-label={`${expanded ? 'Hide' : 'Show'} details for ${entry.name}`}
                            onClick={() => setExpandedId(expanded ? null : entry.id)}
                          >
                            {expanded ? 'Less' : 'Details'}
                          </Button>
                        </Table.Td>
                      </Table.Tr>
                      {expanded && (
                        <Table.Tr>
                          <Table.Td colSpan={8}>
                            <Text size="sm">
                              {entry.provider} ·{' '}
                              {entry.pricePerImageUsd === null
                                ? 'no cost data'
                                : `${formatPerImage(entry.pricePerImageUsd)}/img`}{' '}
                              ·{' '}
                              {entry.latencySeconds === null
                                ? 'no latency data'
                                : `~${formatLatency(entry.latencySeconds)}`}{' '}
                              · {entry.wins}W · {entry.losses}L · {entry.ties}T · {entry.ratedImages}{' '}
                              image(s) rated
                              {entry.refusals > 0 &&
                                ` · ${entry.refusals} refused (${entry.refusedPrompts.join(', ')})`}
                            </Text>
                          </Table.Td>
                        </Table.Tr>
                      )}
                    </Fragment>
                  )
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Paper>
      )}

      <QualityCostCard entries={rows} />
    </Stack>
  )
}
