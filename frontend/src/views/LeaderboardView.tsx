import { Fragment, useMemo, useState } from 'react'
import {
  Badge,
  Box,
  Button,
  CloseButton,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  Tooltip,
  UnstyledButton,
} from '@mantine/core'
import { LuSearch } from 'react-icons/lu'

import { EmptyState } from '../components/EmptyState'
import QualityCostCard from '../components/QualityCostCard'
import { useLeaderboard } from '../hooks/useLeaderboard'
import type { LeaderboardRow } from '../types'
import { formatLatency, formatPerImage } from '../utils/format'
import classes from './LeaderboardView.module.css'

type SortKey = 'winRate' | 'elo' | 'price' | 'latency'

export default function LeaderboardView() {
  const { rows, loading, loadError, refresh } = useLeaderboard()
  const [sortKey, setSortKey] = useState<SortKey>('winRate')
  const [descending, setDescending] = useState(true)
  const [search, setSearch] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const ranked = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = rows.filter(
      (m) => !q || `${m.name} ${m.id} ${m.provider}`.toLowerCase().includes(q),
    )
    const value = (m: LeaderboardRow) =>
      sortKey === 'winRate'
        ? (m.winRate ?? -1)
        : sortKey === 'elo'
          ? (m.elo ?? Number.NEGATIVE_INFINITY)
          : sortKey === 'price'
            ? (m.pricePerImageUsd ?? Number.POSITIVE_INFINITY)
            : (m.latencySeconds ?? Number.POSITIVE_INFINITY)
    return [...filtered].sort((a, b) => (descending ? value(b) - value(a) : value(a) - value(b)))
  }, [rows, search, sortKey, descending])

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
        <Title order={1} tabIndex={-1}>
          Leaderboard
        </Title>
        <Text size="sm">
          Computed from decided blind votes. Elo is Bradley-Terry strength; Win % is the head-to-head
          record (ties count half). Below 50 rated pairs a rank is provisional.
        </Text>
      </Box>

      <TextInput
        aria-label="Search models"
        placeholder="Search model, provider..."
        leftSection={<LuSearch size={16} aria-hidden="true" />}
        rightSection={
          search ? (
            <CloseButton
              size="sm"
              aria-label="Clear search"
              onClick={() => setSearch('')}
            />
          ) : null
        }
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
        className={classes.searchInput}
      />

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
          title={rows.length === 0 ? 'No ratings yet' : 'No models match that search'}
          description={
            rows.length === 0
              ? 'Generate images from at least two models and blind-rate them; rankings appear here.'
              : 'Try a model name or provider (e.g. "flux", "google").'
          }
        >
          {rows.length > 0 && (
            <Button size="sm" variant="default" onClick={() => setSearch('')}>
              Clear search
            </Button>
          )}
        </EmptyState>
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
                    <Tooltip label="Pairs rated. Below 50 pairs a rank is provisional.">
                      <span tabIndex={0}>Pairs</span>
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
                            {n < 50 && (
                              <Badge variant="dot" color="yellow" size="sm">
                                Provisional
                              </Badge>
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
