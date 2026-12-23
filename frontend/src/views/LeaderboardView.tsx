import { Fragment, useMemo, useState } from 'react'
import {
  Badge,
  Box,
  Card,
  Heading,
  HStack,
  Input,
  Progress,
  Stack,
  Table,
  Text,
} from '@chakra-ui/react'

import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { SegmentedControl } from '../components/ui/segmented-control'
import { Tooltip } from '../components/ui/tooltip'
import {
  CATEGORIES,
  MODELS_WITH_CATEGORIES,
  mockCategoryN,
  type Category,
  type LeaderboardEntry,
} from '../mock/data'
import { formatLatency, formatPerImage } from '../utils/format'

type SortKey = 'winRate' | 'elo' | 'price' | 'latency'

interface Props {
  onUseInGenerate: (modelId: string) => void
  /** Session vote deltas from the shell (F58): Elo shown includes ±8/win-loss. */
  voteStats?: Record<string, { wins: number; losses: number; delta: number }>
}

function winRateOf(entry: LeaderboardEntry, category: Category): number {
  // Data is complete for every shared category (F53) — no silent fallback.
  return entry.categoryWinRates[category] ?? 0
}

export default function LeaderboardView({ onUseInGenerate, voteStats }: Props) {
  const eloOf = (m: LeaderboardEntry) => m.elo + (voteStats?.[m.id]?.delta ?? 0)
  const hasSessionVotes = voteStats ? Object.keys(voteStats).length > 0 : false
  // No global winner by design (PRODUCT.md): a category is always selected.
  const [category, setCategory] = useState<Category>('Portraits')
  const [sortKey, setSortKey] = useState<SortKey>('winRate')
  const [descending, setDescending] = useState(true)
  const [search, setSearch] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const ranked = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = MODELS_WITH_CATEGORIES.filter(
      (m) => !q || `${m.name} ${m.id} ${m.provider}`.toLowerCase().includes(q),
    )
    const value = (m: LeaderboardEntry) =>
      sortKey === 'winRate'
        ? winRateOf(m, category)
        : sortKey === 'elo'
          ? eloOf(m)
          : sortKey === 'price'
            ? m.pricePerImageUsd
            : m.latencySeconds
    return [...filtered].sort((a, b) => (descending ? value(b) - value(a) : value(a) - value(b)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, search, sortKey, descending, voteStats])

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

  const byElo = [...MODELS_WITH_CATEGORIES].sort((a, b) => eloOf(b) - eloOf(a)).slice(0, 5)
  // Anchored absolute scale (1000–1500) so bar lengths stay honest (N12).
  const eloBarValue = (m: LeaderboardEntry) => Math.min(100, Math.max(0, ((eloOf(m) - 1000) / 500) * 100))
  const maxPrice = Math.max(...byElo.map((m) => m.pricePerImageUsd))

  return (
    <Stack gap={6}>
      <Box>
        <Heading as="h1" size="2xl" tabIndex={-1} _focus={{ outline: 'none' }}>Leaderboard</Heading>
        <Text color="fg.muted">
          No overall winner by design — rankings are per category. Ranked by category win rate (mock);
          Elo is cross-category strength; Win % counts head-to-head wins within the selected category.
          {hasSessionVotes && ' Elo shown includes this browser session (±8 per win/loss).'}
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
          {ranked.length === 0 ? (
            <EmptyState
              title="No models match that search"
              description="Try a model name or provider (e.g. “flux”, “google”)."
            >
              <Button size="sm" variant="outline" onClick={() => setSearch('')}>
                Clear search
              </Button>
            </EmptyState>
          ) : (
            <Box overflowX="auto">
              <Table.Root>
                <Table.Header>
                  <Table.Row>
                    <Table.ColumnHeader width="48px">#</Table.ColumnHeader>
                    <Table.ColumnHeader>Model</Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="end" display={{ base: 'none', md: 'table-cell' }}>
                      <Tooltip content="Bradley–Terry strength across all categories (mock).">
                        {sortButton('elo', 'Elo')}
                      </Tooltip>
                    </Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="end">{sortButton('winRate', `Win % (${category})`)}</Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="end" display={{ base: 'none', md: 'table-cell' }}>
                      <Tooltip content="Category pairs rated (mock). Below 50 pairs a rank is provisional.">
                        <Text
                          as="span"
                          tabIndex={0}
                          aria-label="Pairs rated in this category (mock). Below 50 pairs a rank is provisional."
                        >
                          Pairs
                        </Text>
                      </Tooltip>
                    </Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="end">
                      <Tooltip content="Estimated cost per image at 1K (mock).">
                        {sortButton('price', '$/img')}
                      </Tooltip>
                    </Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="end" display={{ base: 'none', md: 'table-cell' }}>
                      {sortButton('latency', 'Latency')}
                    </Table.ColumnHeader>
                    <Table.ColumnHeader>
                      <Tooltip content="Seed supported by this model's endpoints (discovered live in the real rig).">
                        <Text
                          as="span"
                          tabIndex={0}
                          aria-label="Seed supported by this model's endpoints (discovered live in the real rig)."
                        >
                          Seed
                        </Text>
                      </Tooltip>
                    </Table.ColumnHeader>
                    <Table.ColumnHeader aria-label="Actions" />
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {ranked.map((entry, i) => {
                    const n = mockCategoryN(entry.id, category, entry.ratedImages)
                    const expanded = expandedId === entry.id
                    return (
                      <Fragment key={entry.id}>
                        <Table.Row background={i === 0 && sortKey === 'winRate' ? 'bg.subtle' : undefined}>
                          <Table.Cell fontWeight="semibold" fontVariantNumeric="tabular-nums">{i + 1}</Table.Cell>
                          <Table.Cell>
                            <HStack gap={2}>
                              <Text fontWeight="medium">{entry.name}</Text>
                              {i === 0 && sortKey === 'winRate' && (
                                <Badge colorPalette="brand">Top in {category}</Badge>
                              )}
                              {n < 50 && (
                                <Badge colorPalette="orange" variant="subtle">provisional</Badge>
                              )}
                            </HStack>
                            <Text color="fg.muted" fontSize="xs" fontFamily="mono">{entry.id} · {entry.provider}</Text>
                          </Table.Cell>
                          <Table.Cell textAlign="end" fontWeight="semibold" fontVariantNumeric="tabular-nums" display={{ base: 'none', md: 'table-cell' }}>
                            <HStack justify="flex-end" gap={1}>
                              <Text>{eloOf(entry)}</Text>
                              {(voteStats?.[entry.id]?.delta ?? 0) !== 0 && (
                                <Badge colorPalette={(voteStats?.[entry.id]?.delta ?? 0) > 0 ? 'green' : 'red'} variant="subtle">
                                  {(voteStats?.[entry.id]?.delta ?? 0) > 0 ? '+' : ''}
                                  {voteStats?.[entry.id]?.delta}
                                </Badge>
                              )}
                            </HStack>
                          </Table.Cell>
                          <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums">{winRateOf(entry, category)}%</Table.Cell>
                          <Table.Cell textAlign="end" color="fg.muted" fontVariantNumeric="tabular-nums" display={{ base: 'none', md: 'table-cell' }}>{n}</Table.Cell>
                          <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums">{formatPerImage(entry.pricePerImageUsd)}</Table.Cell>
                          <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums" display={{ base: 'none', md: 'table-cell' }}>{formatLatency(entry.latencySeconds)}</Table.Cell>
                          <Table.Cell>{entry.supportsSeed ? 'Yes' : '—'}</Table.Cell>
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
                            <Table.Cell colSpan={9}>
                              <Text fontSize="sm" color="fg.muted">
                                {entry.provider} · {formatPerImage(entry.pricePerImageUsd)}/img · ~{formatLatency(entry.latencySeconds)} ·{' '}
                                seed {entry.supportsSeed ? 'supported' : 'not supported'} · {entry.ratedImages} images rated overall (mock)
                              </Text>
                              <HStack gap={2} mt={2} flexWrap="wrap">
                                {CATEGORIES.map((c) => (
                                  <Badge key={c} colorPalette={c === category ? 'brand' : 'gray'} variant="subtle">
                                    {c}: {entry.categoryWinRates[c] ?? entry.winRate}% ({mockCategoryN(entry.id, c, entry.ratedImages)} pairs)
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

      <Card.Root>
        <Card.Header>
          <Card.Title as="h2">Quality vs cost — top 5 by Elo</Card.Title>
          <Card.Description>Teal = quality (Elo scaled), orange = price per image. Shorter orange is cheaper.</Card.Description>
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
    </Stack>
  )
}
