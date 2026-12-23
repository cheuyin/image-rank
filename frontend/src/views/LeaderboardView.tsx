import { Fragment, useMemo, useState } from 'react'
import {
  Badge,
  Box,
  Card,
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
import { SegmentedControl } from '../components/ui/segmented-control'
import { Tooltip } from '../components/ui/tooltip'
import { useLeaderboard } from '../hooks/useLeaderboard'
import { CATEGORIES, type Category } from '../mock/data'
import type { LeaderboardRow } from '../types'
import { formatLatency, formatPerImage } from '../utils/format'

type SortKey = 'winRate' | 'elo' | 'price' | 'latency'

interface Props {
  onUseInGenerate: (modelId: string) => void
}

function categoryWinRate(entry: LeaderboardRow, category: Category): number | undefined {
  return entry.categoryWinRates[category]
}

export default function LeaderboardView({ onUseInGenerate }: Props) {
  const { rows, loading, loadError, refresh } = useLeaderboard()
  // No global winner by design (PRODUCT.md): a category is always selected.
  const [category, setCategory] = useState<Category>('Portraits')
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
        ? (categoryWinRate(m, category) ?? -1)
        : sortKey === 'elo'
          ? (m.elo ?? Number.NEGATIVE_INFINITY)
          : sortKey === 'price'
            ? (m.pricePerImageUsd ?? Number.POSITIVE_INFINITY)
            : (m.latencySeconds ?? Number.POSITIVE_INFINITY)
    return [...filtered].sort((a, b) => (descending ? value(b) - value(a) : value(a) - value(b)))
  }, [category, rows, search, sortKey, descending])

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
        <Heading as="h1" size="2xl" tabIndex={-1} _focus={{ outline: 'none' }}>Leaderboard</Heading>
        <Text color="fg.muted">
          No overall winner by design: rankings are per category, computed from decided blind votes.
          Elo is cross-category Bradley–Terry strength; Win % counts head-to-head results within the
          selected category (ties count half).
        </Text>
      </Box>

      <HStack gap={3} flexWrap="wrap" align="end">
        <SegmentedControl
          aria-label="Leaderboard category"
          items={[...CATEGORIES]}
          value={category}
          onValueChange={(e) => e.value && setCategory(e.value as Category)}
          width={{ base: '100%', md: 'fit-content' }}
        />
        <Input
          aria-label="Search models"
          placeholder="Search model, provider…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          width={{ base: '100%', md: '260px' }}
        />
      </HStack>

      <Card.Root>
        <Card.Body>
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
                    <Table.ColumnHeader width="48px">#</Table.ColumnHeader>
                    <Table.ColumnHeader>Model</Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="end" display={{ base: 'none', md: 'table-cell' }}>
                      <Tooltip content="Bradley–Terry strength across all categories, centered at 1500.">
                        {sortButton('elo', 'Elo')}
                      </Tooltip>
                    </Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="end">{sortButton('winRate', `Win % (${category})`)}</Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="end" display={{ base: 'none', md: 'table-cell' }}>
                      <Tooltip content="Category pairs rated. Below 50 pairs a rank is provisional.">
                        <Text
                          as="span"
                          tabIndex={0}
                          aria-label="Pairs rated in this category. Below 50 pairs a rank is provisional."
                        >
                          Pairs
                        </Text>
                      </Tooltip>
                    </Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="end">
                      <Tooltip content="Average recorded cost per image across all generations.">
                        {sortButton('price', '$/img')}
                      </Tooltip>
                    </Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="end" display={{ base: 'none', md: 'table-cell' }}>
                      {sortButton('latency', 'Latency')}
                    </Table.ColumnHeader>
                    <Table.ColumnHeader aria-label="Actions" />
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {ranked.map((entry, i) => {
                    const n = entry.categoryPairs[category] ?? 0
                    const winRate = categoryWinRate(entry, category)
                    const expanded = expandedId === entry.id
                    return (
                      <Fragment key={entry.id}>
                        <Table.Row background={i === 0 && sortKey === 'winRate' ? 'bg.subtle' : undefined}>
                          <Table.Cell fontWeight="semibold" fontVariantNumeric="tabular-nums">{i + 1}</Table.Cell>
                          <Table.Cell>
                            <HStack gap={2}>
                              <Text fontWeight="medium">{entry.name}</Text>
                              {i === 0 && sortKey === 'winRate' && winRate !== undefined && (
                                <Badge colorPalette="brand">Top in {category}</Badge>
                              )}
                              {n < 50 && (
                                <Badge colorPalette="orange" variant="subtle">provisional</Badge>
                              )}
                            </HStack>
                            <Text color="fg.muted" fontSize="xs" fontFamily="mono">{entry.id} · {entry.provider}</Text>
                          </Table.Cell>
                          <Table.Cell textAlign="end" fontWeight="semibold" fontVariantNumeric="tabular-nums" display={{ base: 'none', md: 'table-cell' }}>
                            {entry.elo === null ? '—' : Math.round(entry.elo)}
                          </Table.Cell>
                          <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums">
                            {winRate === undefined ? '—' : `${winRate}%`}
                          </Table.Cell>
                          <Table.Cell textAlign="end" color="fg.muted" fontVariantNumeric="tabular-nums" display={{ base: 'none', md: 'table-cell' }}>{n}</Table.Cell>
                          <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums">
                            {entry.pricePerImageUsd === null ? '—' : formatPerImage(entry.pricePerImageUsd)}
                          </Table.Cell>
                          <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums" display={{ base: 'none', md: 'table-cell' }}>
                            {entry.latencySeconds === null ? '—' : formatLatency(entry.latencySeconds)}
                          </Table.Cell>
                          <Table.Cell whiteSpace="nowrap">
                            <HStack gap={2}>
                              <Button size="xs" variant="outline" colorPalette="brand" onClick={() => onUseInGenerate(entry.id)}>
                                Use in Generate
                              </Button>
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
                                {entry.ratedImages} image(s) rated overall
                              </Text>
                              <HStack gap={2} mt={2} flexWrap="wrap">
                                {CATEGORIES.map((c) => (
                                  <Badge key={c} colorPalette={c === category ? 'brand' : 'gray'} variant="subtle">
                                    {c}: {entry.categoryWinRates[c] === undefined ? '—' : `${entry.categoryWinRates[c]}%`} ({entry.categoryPairs[c] ?? 0} pairs)
                                  </Badge>
                                ))}
                              </HStack>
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
        </Card.Body>
      </Card.Root>

      <QualityCostCard entries={rows} />
    </Stack>
  )
}
