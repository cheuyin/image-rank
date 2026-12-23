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

import { StatHelpText, StatLabel, StatRoot, StatValueText } from '../components/ui/stat'
import { CATEGORY_WIN_RATES, MOCK_MODELS, RECENT_RUNS } from '../mock/data'

const STATUS_PALETTE = { completed: 'green', running: 'blue', failed: 'red' } as const

export default function DashboardView() {
  return (
    <Stack gap={6}>
      <Box>
        <Heading size="2xl">Dashboard</Heading>
        <Text color="fg.muted">Mock overview — data wired to the API as endpoints land.</Text>
      </Box>

      <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} gap={4}>
        <Card.Root>
          <Card.Body>
            <StatRoot>
              <StatLabel>Models tracked</StatLabel>
              <StatValueText>{MOCK_MODELS.length}</StatValueText>
              <StatHelpText>
                <Badge colorPalette="green" size="sm">+2 this month</Badge>
              </StatHelpText>
            </StatRoot>
          </Card.Body>
        </Card.Root>
        <Card.Root>
          <Card.Body>
            <StatRoot>
              <StatLabel>Prompts in bank</StatLabel>
              <StatValueText>120</StatValueText>
              <StatHelpText>40 held-out · never tuned against</StatHelpText>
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
        <Card.Root>
          <Card.Body>
            <StatRoot>
              <StatLabel>Pending blind votes</StatLabel>
              <StatValueText>23</StatValueText>
              <StatHelpText>pairs awaiting your rating</StatHelpText>
            </StatRoot>
          </Card.Body>
        </Card.Root>
      </SimpleGrid>

      <SimpleGrid columns={{ base: 1, xl: 2 }} gap={4}>
        <Card.Root>
          <Card.Header>
            <Card.Title>Win rate by category</Card.Title>
            <Card.Description>Current category leader and head-to-head win rate</Card.Description>
          </Card.Header>
          <Card.Body>
            <Stack gap={4}>
              {CATEGORY_WIN_RATES.map((row) => (
                <Box key={row.category}>
                  <HStack justify="space-between" mb={1}>
                    <Text fontWeight="medium" fontSize="sm">
                      {row.category} <Text as="span" color="fg.muted">· {row.leader}</Text>
                    </Text>
                    <Text fontSize="sm" fontWeight="semibold">{row.winRate}%</Text>
                  </HStack>
                  <Progress.Root value={row.winRate} colorPalette="teal" size="sm" aria-label={`${row.category} win rate`}>
                    <Progress.Track>
                      <Progress.Range />
                    </Progress.Track>
                  </Progress.Root>
                </Box>
              ))}
            </Stack>
          </Card.Body>
        </Card.Root>

        <Card.Root>
          <Card.Header>
            <Card.Title>Recent runs</Card.Title>
            <Card.Description>Latest generation batches across models</Card.Description>
          </Card.Header>
          <Card.Body>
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
                {RECENT_RUNS.map((run) => (
                  <Table.Row key={run.id}>
                    <Table.Cell whiteSpace="nowrap">
                      <Text fontWeight="medium">{run.id}</Text>
                      <Text color="fg.muted" fontSize="xs">{run.startedAgo}</Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Text lineClamp={1}>{run.promptPreview}</Text>
                      <Text color="fg.muted" fontSize="xs">{run.models} models</Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge colorPalette={STATUS_PALETTE[run.status]}>{run.status}</Badge>
                    </Table.Cell>
                    <Table.Cell textAlign="end">${run.costUsd.toFixed(2)}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Card.Body>
        </Card.Root>
      </SimpleGrid>
    </Stack>
  )
}
