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
import { useDashboardData } from '../hooks/useDashboardData'
import { formatMoney } from '../utils/format'

const STATUS_PALETTE = { completed: 'green', running: 'blue', failed: 'red', queued: 'gray' } as const

interface Props {
  pendingCount: number
  onContinueRating: () => void
  onOpenLeaderboard: () => void
}

export default function DashboardView({ pendingCount, onContinueRating, onOpenLeaderboard }: Props) {
  const data = useDashboardData()
  const [expandedId, setExpandedId] = useState<string | null>(null)

  return (
    <Stack gap={6}>
      <Box>
        <Heading as="h1" size="2xl" tabIndex={-1} _focus={{ outline: 'none' }}>Dashboard</Heading>
        <Text color="fg.muted">
          {data.offline
            ? 'Backend unreachable: catalog counts fall back to fixtures; runs and rankings need the backend.'
            : 'Live overview from the generation and blind-rating backend.'}
        </Text>
      </Box>

      <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} gap={4}>
        <Card.Root>
          <Card.Body>
            <StatRoot>
              <StatLabel>Models tracked</StatLabel>
              <StatValueText>{data.modelsCount}</StatValueText>
              <StatHelpText>{data.modelsLive ? 'live catalog' : 'offline fixtures'}</StatHelpText>
            </StatRoot>
          </Card.Body>
        </Card.Root>
        <Card.Root>
          <Card.Body>
            <StatRoot>
              <StatLabel>Prompt presets</StatLabel>
              <StatValueText>{data.promptsCount}</StatValueText>
              <StatHelpText>
                {data.heldOutCount} held-out · never tuned against{data.promptsLive ? '' : ' (offline fixtures)'}
              </StatHelpText>
            </StatRoot>
          </Card.Body>
        </Card.Root>
        <Card.Root>
          <Card.Body>
            <StatRoot>
              <StatLabel>Generations</StatLabel>
              <StatValueText>{data.generationsCount ?? '—'}</StatValueText>
              <StatHelpText>
                stored snapshot{data.generationsCount !== null && data.generationsCount >= 1000 ? 's (first 1,000)' : 's'}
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
              <StatHelpText textWrap="pretty">{pendingCount > 0 ? 'pairs awaiting your rating: continue →' : 'session complete'}</StatHelpText>
            </StatRoot>
          </Card.Body>
        </Card.Root>
      </SimpleGrid>

      <SimpleGrid columns={{ base: 1, xl: 2 }} gap={4}>
        <Card.Root>
          <Card.Header>
            <Card.Title as="h2">Win rate by category</Card.Title>
            <Card.Description>From decided blind votes · leader, margin over runner-up, and pairs rated</Card.Description>
            <Button size="xs" variant="ghost" colorPalette="brand" px={0} mt={1} onClick={onOpenLeaderboard}>
              Open leaderboard →
            </Button>
          </Card.Header>
          <Card.Body>
            {data.winRates.length === 0 ? (
              <EmptyState title="No rated categories yet" description="Win rates appear after blind votes are cast." />
            ) : (
              <Stack gap={4}>
                {data.winRates.map((row) => (
                  <Box key={row.category}>
                    <HStack justify="space-between" mb={1}>
                      <Text fontWeight="medium" fontSize="sm" textWrap="pretty">
                        {row.category}{' '}
                        <Text as="span" color="fg.muted">
                          · {row.leader} (+{(row.winRate - row.runnerUpWinRate).toFixed(1)} over {row.runnerUp}) · {row.pairsRated} pairs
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
            <Card.Description textWrap="pretty">Latest generation batches across models: click a prompt to expand</Card.Description>
          </Card.Header>
          <Card.Body>
            {data.runs.length === 0 ? (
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
                    {data.runs.map((run) => {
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
                                    <Button size="xs" variant="outline" colorPalette="red" onClick={() => void data.retryRun(run.id)}>
                                      Retry
                                    </Button>
                                  )}
                                </HStack>
                              </Stack>
                            </Table.Cell>
                            <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums">
                              {formatMoney(run.costUsd)}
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
