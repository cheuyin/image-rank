import { useMemo, useState } from 'react'
import {
  Badge,
  Box,
  Card,
  Grid,
  GridItem,
  HStack,
  Heading,
  Image,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
} from '@chakra-ui/react'

import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { Field } from '../components/ui/field'
import { NativeSelectField, NativeSelectRoot } from '../components/ui/native-select'
import {
  NumberInputField,
  NumberInputRoot,
} from '../components/ui/number-input'
import { SegmentedControl } from '../components/ui/segmented-control'
import { toaster } from '../components/ui/toaster'
import {
  ASPECT_DIMENSIONS,
  MOCK_MODELS,
  PROMPT_PRESETS,
  mockImageUrl,
  type MockModel,
} from '../mock/data'

interface MockGeneration {
  id: string
  imageUrl: string
  model: MockModel
  costUsd: number
  dimensions: string
  seedUsed: number | null
}

function buildGeneration(model: MockModel, prompt: string, aspect: string, seed: number | null, index: number): MockGeneration {
  const size = aspect === '9:16' ? [420, 640] : aspect === '1:1' ? [560, 560] : [800, 450]
  return {
    id: `${model.id}-${Date.now()}-${index}`,
    imageUrl: mockImageUrl(`${model.id}-${prompt.slice(0, 24)}-${index}`, size[0], size[1]),
    model,
    costUsd: model.pricePerImageUsd,
    dimensions: ASPECT_DIMENSIONS[aspect] ?? '2048×1152',
    seedUsed: seed,
  }
}

export default function GenerateView() {
  const [prompt, setPrompt] = useState(PROMPT_PRESETS[0].prompt)
  const [modelId, setModelId] = useState(MOCK_MODELS[0].id)
  const [aspect, setAspect] = useState('16:9')
  const [resolution, setResolution] = useState('2K')
  const [seed, setSeed] = useState('42')
  const [count, setCount] = useState('2')
  const [results, setResults] = useState<MockGeneration[]>([])

  const model = useMemo(
    () => MOCK_MODELS.find((m) => m.id === modelId) ?? MOCK_MODELS[0],
    [modelId],
  )
  const batchCost = model.pricePerImageUsd * Number(count)

  function handlePresetChange(presetId: string) {
    const preset = PROMPT_PRESETS.find((p) => p.id === presetId)
    if (preset) setPrompt(preset.prompt)
  }

  function handleGenerate() {
    const seedValue = model.supportsSeed && seed ? Number(seed) : null
    const fresh = Array.from({ length: Number(count) }, (_, i) =>
      buildGeneration(model, prompt, aspect, seedValue, i),
    )
    setResults((prev) => [...fresh, ...prev])
    toaster.create({
      title: 'Mock generation complete',
      description: `${count} image(s) from ${model.name} · $${batchCost.toFixed(2)} (mock — no API spend)`,
      type: 'success',
    })
  }

  return (
    <Stack gap={6}>
      <Box>
        <Heading size="2xl">Generate</Heading>
        <Text color="fg.muted">
          Queue a prompt against a model. Mock mode: placeholder images, no credits spent.
        </Text>
      </Box>

      <Grid templateColumns={{ base: '1fr', lg: '340px 1fr' }} gap={6} alignItems="start">
        <GridItem>
          <Card.Root position={{ lg: 'sticky' }} top={0}>
            <Card.Body>
              <Stack gap={4}>
                <Field label="Preset prompt">
                  <NativeSelectRoot>
                    <NativeSelectField
                      aria-label="Preset prompt"
                      items={PROMPT_PRESETS.map((p) => ({ value: p.id, label: `${p.label} · ${p.category}` }))}
                      onChange={(e) => handlePresetChange(e.target.value)}
                    />
                  </NativeSelectRoot>
                </Field>

                <Field label="Prompt" required>
                  <Textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    rows={4}
                    placeholder="Describe the image…"
                  />
                </Field>

                <Field label="Model">
                  <NativeSelectRoot>
                    <NativeSelectField
                      aria-label="Model"
                      value={modelId}
                      onChange={(e) => setModelId(e.target.value)}
                      items={MOCK_MODELS.map((m) => ({
                        value: m.id,
                        label: `${m.name} · $${m.pricePerImageUsd}/img`,
                      }))}
                    />
                  </NativeSelectRoot>
                </Field>

                <Field label="Aspect ratio">
                  <SegmentedControl
                    items={['1:1', '16:9', '4:3', '3:2', '9:16']}
                    value={aspect}
                    onValueChange={(e) => e.value && setAspect(e.value)}
                  />
                </Field>

                <Field label="Resolution">
                  <SegmentedControl
                    items={['1K', '2K', '4K']}
                    value={resolution}
                    onValueChange={(e) => e.value && setResolution(e.value)}
                  />
                </Field>

                <Field
                  label="Seed"
                  helperText={
                    model.supportsSeed
                      ? `Endpoint supports seed · output ≈ ${ASPECT_DIMENSIONS[aspect]}`
                      : `This model's endpoints don't support seed (checked live via discovery API in the real rig)`
                  }
                >
                  <NumberInputRoot
                    value={seed}
                    disabled={!model.supportsSeed}
                    onValueChange={(e) => setSeed(e.value)}
                  >
                    <NumberInputField placeholder="42" />
                  </NumberInputRoot>
                </Field>

                <Field label="Images">
                  <SegmentedControl
                    items={['1', '2', '4']}
                    value={count}
                    onValueChange={(e) => e.value && setCount(e.value)}
                  />
                </Field>

                <HStack justify="space-between">
                  <Text color="fg.muted" fontSize="sm">Estimated batch</Text>
                  <Text fontWeight="semibold">${batchCost.toFixed(2)}</Text>
                </HStack>

                <Button colorPalette="teal" size="lg" width="100%" onClick={handleGenerate}>
                  Run generation (mock)
                </Button>
              </Stack>
            </Card.Body>
          </Card.Root>
        </GridItem>

        <GridItem>
          {results.length === 0 ? (
            <EmptyState
              title="No generations yet"
              description="Pick a preset, tweak the params, and run a mock generation — results land here with provider, cost, latency and dimensions recorded."
            />
          ) : (
            <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
              {results.map((gen) => (
                <Card.Root key={gen.id} overflow="hidden">
                  <Image
                    src={gen.imageUrl}
                    alt={`Mock generation from ${gen.model.name} for prompt: ${prompt.slice(0, 60)}`}
                    width="100%"
                    aspectRatio="16/9"
                    objectFit="cover"
                  />
                  <Card.Body>
                    <Stack gap={2}>
                      <HStack justify="space-between">
                        <Text fontWeight="semibold">{gen.model.name}</Text>
                        <Text color="fg.muted" fontSize="sm">${gen.costUsd.toFixed(3)}</Text>
                      </HStack>
                      <HStack gap={2} flexWrap="wrap">
                        <Badge colorPalette="teal" variant="subtle">{gen.model.provider}</Badge>
                        <Badge colorPalette="gray" variant="outline">{resolution} · {gen.dimensions}</Badge>
                        <Badge colorPalette="gray" variant="outline">{gen.model.latencySeconds}s</Badge>
                        {gen.seedUsed !== null && (
                          <Badge colorPalette="purple" variant="subtle">seed {gen.seedUsed}</Badge>
                        )}
                      </HStack>
                      <Text color="fg.muted" fontSize="xs" lineClamp={2}>{prompt}</Text>
                    </Stack>
                  </Card.Body>
                </Card.Root>
              ))}
            </SimpleGrid>
          )}
        </GridItem>
      </Grid>
    </Stack>
  )
}
