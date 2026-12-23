import { Fragment, useState } from 'react'
import {
  Badge,
  Box,
  Card,
  Heading,
  HStack,
  Progress,
  SimpleGrid,
  Stack,
  Table,
  Text,
} from '@chakra-ui/react'

import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { StatHelpText, StatLabel, StatRoot, StatValueText } from '../components/ui/stat'
import { toaster } from '../components/ui/toaster'
import { CATEGORY_WIN_RATES, MOCK_MODELS, PROMPT_PRESETS, RECENT_RUNS, type RecentRun } from '../mock/data'
import { formatMoney } from '../utils/format'

const STATUS_PALETTE = { completed: 'green', running: 'blue', failed: 'red' } as const

interface Props {
  pendingCount: number
  onContinueRating: () => void
  onOpenLeaderboard: () => void
}

export default function DashboardView({ pendingCount, onContinueRating, onOpenLeaderboard }: Props) {
  const [runs, setRuns] = useState<RecentRun[]>(RECENT_RUNS)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const heldOutCount = PROMPT_PRESETS.filter((p) => p.heldOut).length

  function retryRun(id: string) {
    setRuns((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'running', startedAgo: 'retrying now', error: undefined } : r)),
    )
    toaster.create({ title: 'Mock retry queued', description: `Run ${id} re-queued against the same pinned endpoints.`, type: 'info' })
  }

  return (
    <Stack gap={6}>
      <Box>
        <Heading as="h1" size="2xl" tabIndex={-1} _focus={{ outline: 'none' }}>Dashboard</Heading>
        <Text color="fg.muted">Mock overview — figures are fixtures until generation/vote endpoints land.</Text>
      </Box>

      <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} gap={4}>
        <Card.Root>
          <Card.Body>
            <StatRoot>
              <StatLabel>Models tracked</StatLabel>
              <StatValueText>{MOCK_MODELS.length}</StatValueText>
              <StatHelpText>mock catalog</StatHelpText>
            </StatRoot>
          </Card.Body>
        </Card.Root>
        <Card.Root>
          <Card.Body>
            <StatRoot>
              <StatLabel>Prompt presets</StatLabel>
              <StatValueText>{PROMPT_PRESETS.length}</StatValueText>
              <StatHelpText>{heldOutCount} held-out · never tuned against (mock bank)</StatHelpText>
            </StatRoot>
          </Card.Body>
        </Card.Root>
        <Card.Root>
          <Card.Body>
            <StatRoot>
              <StatLabel>Generations (mock)</StatLabel>
              <StatValueText>1,842</StatValueText>
              <StatHelpText>
                <Badge colorPalette="green" size="sm">+312 this week</Badge>
              </StatHelpText>
            </StatRoot>
          </Card.Body>
        </Card.Root>
        <Card.Root
          onClick={onContinueRating}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onContinueRating()
            }
          }}
          tabIndex={0}
          role="button"
          aria-label={`Continue rating blind pairs, ${pendingCount} pending`}
          cursor="pointer"
          _hover={{ borderColor: 'brand.500' }}
        >
          <Card.Body>
            <StatRoot>
              <StatLabel>Pending blind votes</StatLabel>
              <StatValueText>{pendingCount}</StatValueText>
              <StatHelpText textWrap="pretty">{pendingCount > 0 ? 'pairs awaiting your rating — continue →' : 'session complete'}</StatHelpText>
            </StatRoot>
          </Card.Body>
        </Card.Root>
      </SimpleGrid>

      <SimpleGrid columns={{ base: 1, xl: 2 }} gap={4}>
        <Card.Root>
          <Card.Header>
            <Card.Title as="h2">Win rate by category</Card.Title>
            <Card.Description>Mock votes · computed just now · leader, margin over runner-up, and pairs rated</Card.Description>
            <Button size="xs" variant="ghost" colorPalette="brand" px={0} mt={1} onClick={onOpenLeaderboard}>
              Open leaderboard →
            </Button>
          </Card.Header>
          <Card.Body>
            {CATEGORY_WIN_RATES.length === 0 ? (
              <EmptyState title="No rated categories yet" description="Win rates appear after blind votes are cast." />
            ) : (
              <Stack gap={4}>
                {CATEGORY_WIN_RATES.map((row) => (
                  <Box key={row.category}>
                    <HStack justify="space-between" mb={1}>
                      <Text fontWeight="medium" fontSize="sm" textWrap="pretty">
                        {row.category}{' '}
                        <Text as="span" color="fg.muted">
                          · {row.leader} (+{row.winRate - row.runnerUpWinRate} over {row.runnerUp}) · {row.pairsRated} pairs
                        </Text>
                      </Text>
                      <Text fontSize="sm" fontWeight="semibold" fontVariantNumeric="tabular-nums">{row.winRate}%</Text>
                    </HStack>
                    <Progress.Root value={row.winRate} colorPalette="brand" size="sm" aria-label={`${row.category} win rate`}>
                      <Progress.Track>
                        <Progress.Range />
                      </Progress.Track>
                    </Progress.Root>
                  </Box>
                ))}
              </Stack>
            )}
          </Card.Body>
        </Card.Root>

        <Card.Root>
          <Card.Header>
            <Card.Title as="h2">Recent runs</Card.Title>
            <Card.Description textWrap="pretty">Latest generation batches across models — click a prompt to expand</Card.Description>
          </Card.Header>
          <Card.Body>
            {runs.length === 0 ? (
              <EmptyState title="No runs yet" description="Generate a batch and it will appear here with its frozen parameters." />
            ) : (
              <Box overflowX="auto">
                <Table.Root size="sm">
                  <Table.Header>
                    <Table.Row>
                      <Table.ColumnHeader>Run</Table.ColumnHeader>
                      <Table.ColumnHeader>Prompt</Table.ColumnHeader>
                      <Table.ColumnHeader>Status</Table.ColumnHeader>
                      <Table.ColumnHeader textAlign="end">Cost</Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {runs.map((run) => {
                      const expanded = expandedId === run.id
                      return (
                        <Fragment key={run.id}>
                          <Table.Row>
                            <Table.Cell whiteSpace="nowrap">
                              <Text fontWeight="medium" fontFamily="mono">{run.id}</Text>
                              <Text color="fg.muted" fontSize="xs">{run.startedAgo}</Text>
                            </Table.Cell>
                            <Table.Cell>
                              <Button
                                variant="ghost"
                                size="xs"
                                px={0}
                                h="auto"
                                justifyContent="flex-start"
                                aria-expanded={expanded}
                                aria-label={`${expanded ? 'Collapse' : 'Expand'} full prompt for ${run.id}`}
                                onClick={() => setExpandedId(expanded ? null : run.id)}
                              >
                                <Text lineClamp={1}>{run.promptFull}</Text>
                              </Button>
                              <Text color="fg.muted" fontSize="xs">{run.models} models</Text>
                            </Table.Cell>
                            <Table.Cell>
                              <Stack gap={1}>
                                <HStack gap={2}>
                                  <Badge colorPalette={STATUS_PALETTE[run.status]}>{run.status}</Badge>
                                    {run.status === 'failed' && (
                                    <Button size="xs" variant="outline" colorPalette="red" onClick={() => retryRun(run.id)}>
                                      Retry
                                    </Button>
                                  )}
                                </HStack>
                                {run.status === 'running' && (
                                  <Progress.Root value={60} colorPalette="brand" size="xs" width="90px" aria-label="Run progress (mock)">
                                    <Progress.Track>
                                      <Progress.Range />
                                    </Progress.Track>
                                  </Progress.Root>
                                )}
                              </Stack>
                            </Table.Cell>
                            <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums">
                              {run.status === 'running' ? `${formatMoney(run.costUsd)} so far` : formatMoney(run.costUsd)}
                            </Table.Cell>
                          </Table.Row>
                          {expanded && (
                            <Table.Row key={`${run.id}-detail`}>
                              <Table.Cell colSpan={4}>
                                <Text fontSize="sm">{run.promptFull}</Text>
                                {run.error && (
                                  <Text fontSize="sm" color="dangerText" mt={1}>{run.error}</Text>
                                )}
                              </Table.Cell>
                            </Table.Row>
                          )}
                          {!expanded && run.error && (
                            <Table.Row key={`${run.id}-error`}>
                              <Table.Cell colSpan={4}>
                                <Text fontSize="xs" color="dangerText">{run.error}</Text>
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
      </SimpleGrid>
    </Stack>
  )
}
