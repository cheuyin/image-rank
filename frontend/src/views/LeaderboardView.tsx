import { Fragment, useMemo, useState } from 'react'
import {
  Badge,
  Box,
  Heading,
  HStack,
  Input,
  Stack,
  Table,
  Text,
} from '@chakra-ui/react'

import { Button } from '../components/ui/button'
import QualityCostCard from '../components/QualityCostCard'
import { EmptyState } from '../components/ui/empty-state'
import { Tooltip } from '../components/ui/tooltip'
import { useLeaderboard } from '../hooks/useLeaderboard'
import type { LeaderboardRow } from '../types'
import { formatLatency, formatPerImage } from '../utils/format'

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
    <Button
      size="xs"
      variant="ghost"
      px={1}
      h="auto"
      fontWeight="semibold"
      textTransform="none"
      aria-label={`Sort by ${label}${sortKey === key ? `, currently ${descending ? 'descending' : 'ascending'}` : ''}`}
      onClick={() => toggleSort(key)}
    >
      {label} {sortKey === key ? (descending ? '↓' : '↑') : ''}
    </Button>
  )

  return (
    <Stack gap={6}>
      <Box>
        <Heading as="h1" size="xl" tabIndex={-1} _focus={{ outline: 'none' }}>Leaderboard</Heading>
        <Text color="fg.muted">
          Computed from decided blind votes. Elo is Bradley–Terry strength; Win % is the head-to-head
          record (ties count half). Below 50 rated pairs a rank is provisional.
        </Text>
      </Box>

      <HStack gap={3} flexWrap="wrap" align="end">
        <Input
          aria-label="Search models"
          placeholder="Search model, provider…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          width={{ base: '100%', md: '260px' }}
        />
      </HStack>

      <Box borderTopWidth="1px" borderColor="border.subtle" pt={2}>
          {loading ? (
            <Text color="fg.muted">Loading leaderboard…</Text>
          ) : loadError ? (
            <EmptyState
              title="Couldn't load the leaderboard"
              description={`The backend did not answer: ${loadError}`}
            >
              <Button size="sm" variant="outline" colorPalette="brand" onClick={() => void refresh()}>
                Reload leaderboard
              </Button>
            </EmptyState>
          ) : ranked.length === 0 ? (
            <EmptyState
              title={rows.length === 0 ? 'No ratings yet' : 'No models match that search'}
              description={
                rows.length === 0
                  ? 'Generate images from at least two models and blind-rate them; rankings appear here.'
                  : 'Try a model name or provider (e.g. “flux”, “google”).'
              }
            >
              {rows.length > 0 && (
                <Button size="sm" variant="outline" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              )}
            </EmptyState>
          ) : (
            <Box overflowX="auto">
              <Table.Root>
                <Table.Header>
                  <Table.Row>
                    <Table.ColumnHeader color="fg.muted" fontSize="xs" textTransform="uppercase" letterSpacing="wide" width="48px">#</Table.ColumnHeader>
                    <Table.ColumnHeader color="fg.muted" fontSize="xs" textTransform="uppercase" letterSpacing="wide">Model</Table.ColumnHeader>
                    <Table.ColumnHeader color="fg.muted" fontSize="xs" textTransform="uppercase" letterSpacing="wide" textAlign="end" display={{ base: 'none', md: 'table-cell' }}>
                      <Tooltip content="Bradley–Terry strength, centered at 1500.">
                        {sortButton('elo', 'Elo')}
                      </Tooltip>
                    </Table.ColumnHeader>
                    <Table.ColumnHeader color="fg.muted" fontSize="xs" textTransform="uppercase" letterSpacing="wide" textAlign="end" display={{ base: 'none', md: 'table-cell' }}>{sortButton('winRate', 'Win %')}</Table.ColumnHeader>
                    <Table.ColumnHeader color="fg.muted" fontSize="xs" textTransform="uppercase" letterSpacing="wide" textAlign="end" display={{ base: 'none', md: 'table-cell' }}>
                      <Tooltip content="Pairs rated. Below 50 pairs a rank is provisional.">
                        <Text
                          as="span"
                          tabIndex={0}
                          aria-label="Pairs rated. Below 50 pairs a rank is provisional."
                        >
                          Pairs
                        </Text>
                      </Tooltip>
                    </Table.ColumnHeader>
                    <Table.ColumnHeader color="fg.muted" fontSize="xs" textTransform="uppercase" letterSpacing="wide" textAlign="end" display={{ base: 'none', md: 'table-cell' }}>
                      <Tooltip content="Average recorded cost per image across all generations.">
                        {sortButton('price', '$/img')}
                      </Tooltip>
                    </Table.ColumnHeader>
                    <Table.ColumnHeader color="fg.muted" fontSize="xs" textTransform="uppercase" letterSpacing="wide" textAlign="end" display={{ base: 'none', md: 'table-cell' }}>
                      {sortButton('latency', 'Latency')}
                    </Table.ColumnHeader>
                    <Table.ColumnHeader color="fg.muted" fontSize="xs" textTransform="uppercase" letterSpacing="wide" aria-label="Actions" />
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {ranked.map((entry, i) => {
                    const n = entry.pairsRated
                    const winRate = entry.winRate
                    const expanded = expandedId === entry.id
                    return (
                      <Fragment key={entry.id}>
                        <Table.Row background={i === 0 && sortKey === 'winRate' ? 'bg.subtle' : undefined} _hover={{ bg: 'bg.subtle' }}>
                          <Table.Cell fontWeight="semibold" fontVariantNumeric="tabular-nums">{i + 1}</Table.Cell>
                          <Table.Cell minWidth={0}>
                            <HStack gap={2} flexWrap="wrap">
                              <Text fontWeight="medium">{entry.name}</Text>
                              {i === 0 && sortKey === 'winRate' && winRate !== null && (
                                <Badge colorPalette="brand">Top rated</Badge>
                              )}
                              {n < 50 && (
                                <Badge colorPalette="orange" variant="subtle">provisional</Badge>
                              )}
                            </HStack>
                            <Text color="fg.muted" fontSize="xs" fontFamily="mono" overflowWrap="anywhere">
                              <Text as="span" display={{ base: 'inline', md: 'none' }}>{winRate === null ? '–' : `${winRate}%`} · </Text>
                              {entry.id} · {entry.provider}
                            </Text>
                          </Table.Cell>
                          <Table.Cell textAlign="end" fontWeight="semibold" fontVariantNumeric="tabular-nums" display={{ base: 'none', md: 'table-cell' }}>
                            {entry.elo === null ? '–' : Math.round(entry.elo)}
                          </Table.Cell>
                          <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums" display={{ base: 'none', md: 'table-cell' }}>
                            {winRate === null ? '–' : `${winRate}%`}
                          </Table.Cell>
                          <Table.Cell textAlign="end" color="fg.muted" fontVariantNumeric="tabular-nums" display={{ base: 'none', md: 'table-cell' }}>{n}</Table.Cell>
                          <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums" display={{ base: 'none', md: 'table-cell' }}>
                            {entry.pricePerImageUsd === null ? '–' : formatPerImage(entry.pricePerImageUsd)}
                          </Table.Cell>
                          <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums" display={{ base: 'none', md: 'table-cell' }}>
                            {entry.latencySeconds === null ? '–' : formatLatency(entry.latencySeconds)}
                          </Table.Cell>
                          <Table.Cell whiteSpace="nowrap">
                            <HStack gap={2}>
                              <Button
                                size="xs"
                                variant="ghost"
                                aria-expanded={expanded}
                                aria-label={`${expanded ? 'Hide' : 'Show'} details for ${entry.name}`}
                                onClick={() => setExpandedId(expanded ? null : entry.id)}
                              >
                                {expanded ? 'Less' : 'Details'}
                              </Button>
                            </HStack>
                          </Table.Cell>
                        </Table.Row>
                        {expanded && (
                          <Table.Row key={`${entry.id}-detail`}>
                            <Table.Cell colSpan={8}>
                              <Text fontSize="sm" color="fg.muted">
                                {entry.provider} ·{' '}
                                {entry.pricePerImageUsd === null ? 'no cost data' : `${formatPerImage(entry.pricePerImageUsd)}/img`} ·{' '}
                                {entry.latencySeconds === null ? 'no latency data' : `~${formatLatency(entry.latencySeconds)}`} ·{' '}
                                {entry.wins}W · {entry.losses}L · {entry.ties}T · {entry.ratedImages} image(s) rated
                              </Text>
                            </Table.Cell>
                          </Table.Row>
                        )}
                      </Fragment>
                    )
                  })}
                </Table.Body>
              </Table.Root>
            </Box>
          )}
      </Box>

      <QualityCostCard entries={rows} />
    </Stack>
  )
}
