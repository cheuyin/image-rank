/** Frozen generation snapshots grouped by batch, with bulk rate-blind. */

import { useMemo, useState } from 'react'
import { HStack, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { LuEye, LuSparkles } from 'react-icons/lu'

import GenerationCard from './GenerationCard'
import { Button } from './ui/button'
import { EmptyState } from './ui/empty-state'
import type { MockGeneration } from '../types'

interface Props {
  generations: MockGeneration[]
  onClear: () => void
  onDelete: (id: string) => void
  onRateGeneration: (gen: MockGeneration) => void
  onRateBatch: (gens: MockGeneration[]) => void
  onFocusPrompt: () => void
}

export default function GenerationResults(props: Props) {
  const [confirmClear, setConfirmClear] = useState(false)

  const batches = useMemo(() => {
    const grouped = new Map<string, MockGeneration[]>()
    for (const gen of props.generations) {
      const key = gen.batchId ?? 'batch-legacy'
      grouped.set(key, [...(grouped.get(key) ?? []), gen])
    }
    return [...grouped.entries()]
  }, [props.generations])

  if (props.generations.length === 0) {
    return (
      <EmptyState
        title="No generations yet"
        description="Pick a preset, tweak the params, and run a generation: results land here as frozen snapshots with provider, cost, latency and dimensions recorded (server-persisted)."
        icon={<LuSparkles aria-hidden="true" />}
      >
        <Button size="sm" variant="outline" onClick={props.onFocusPrompt}>
          Write a prompt
        </Button>
      </EmptyState>
    )
  }

  return (
    <Stack gap={3}>
      <HStack justify="space-between">
        <Text color="fg.muted" fontSize="sm">
          {props.generations.length} snapshot(s): editing the form never changes these
        </Text>
        {confirmClear ? (
          <HStack gap={2}>
            <Button
              size="xs"
              colorPalette="red"
              variant="solid"
              onClick={() => {
                props.onClear()
                setConfirmClear(false)
              }}
            >
              Confirm clear view
            </Button>
            <Button size="xs" variant="outline" onClick={() => setConfirmClear(false)}>
              Keep
            </Button>
          </HStack>
        ) : (
          <Button size="xs" variant="ghost" colorPalette="red" onClick={() => setConfirmClear(true)}>
            Clear view
          </Button>
        )}
      </HStack>

      {batches.map(([batchId, batchGens]) => (
        <Stack key={batchId} gap={3}>
          <HStack justify="space-between" flexWrap="wrap" gap={2}>
            <Text fontSize="sm" minWidth={0}>
              <Text as="span" fontWeight="medium" lineClamp={1}>{batchGens[0]?.prompt}</Text>{' '}
              <Text as="span" color="fg.muted">
                · {batchGens[0]?.resolution} · {batchGens[0]?.aspect} · {batchGens.length} image(s)
              </Text>
            </Text>
            <Button
              size="xs"
              variant="outline"
              colorPalette="brand"
              aria-label={`Send all ${batchGens.length} generations in this batch to blind eval`}
              onClick={() => props.onRateBatch(batchGens)}
            >
              <LuEye aria-hidden="true" /> Rate all blind
            </Button>
          </HStack>
          <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
            {batchGens.map((gen) => (
              <GenerationCard key={gen.id} gen={gen} onRate={props.onRateGeneration} onDelete={props.onDelete} />
            ))}
          </SimpleGrid>
        </Stack>
      ))}
    </Stack>
  )
}
