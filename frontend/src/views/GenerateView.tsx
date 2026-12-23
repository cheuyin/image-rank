/**
 * Generation form + results, controlled by the App shell draft/generations
 * state (survives navigation). Every result card is a frozen snapshot:
 * prompt, params, cost and dimensions are captured at submit time and never
 * re-read from the live form.
 */

import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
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
import { LuDownload, LuEye, LuSparkles, LuTrash2 } from 'react-icons/lu'

import { Button } from '../components/ui/button'
import { Checkbox } from '../components/ui/checkbox'
import { EmptyState } from '../components/ui/empty-state'
import { Field } from '../components/ui/field'
import { IconButton } from '@chakra-ui/react'
import { NativeSelectField, NativeSelectRoot } from '../components/ui/native-select'
import {
  NumberInputField,
  NumberInputRoot,
} from '../components/ui/number-input'
import { SegmentedControl } from '../components/ui/segmented-control'
import { toaster } from '../components/ui/toaster'
import {
  MOCK_MODELS,
  PROMPT_PRESETS,
  mockDimensions,
  mockImageUrl,
  mockResolutionCostMultiplier,
  type MockModel,
} from '../mock/data'
import type { GenerateDraft, MockGeneration } from '../types'
import { formatMoney, formatPerImage } from '../utils/format'

interface Props {
  draft: GenerateDraft
  onDraftChange: (patch: Partial<GenerateDraft>) => void
  generations: MockGeneration[]
  onGenerationsChange: Dispatch<SetStateAction<MockGeneration[]>>
  onRateGeneration: (gen: MockGeneration) => void
  onRateBatch: (gens: MockGeneration[]) => void
}

function requestSize(dimensions: string): [number, number] {
  const [w, h] = dimensions.split('×').map(Number)
  return [Math.max(320, Math.round((w || 1024) / 2)), Math.max(240, Math.round((h || 640) / 2))]
}

export default function GenerateView(props: Props) {
  const { draft, generations } = props
  const [promptError, setPromptError] = useState<string | null>(null)
  const [seedError, setSeedError] = useState<string | null>(null)
  const [pendingPresetId, setPendingPresetId] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Never let a pending mock job write into an unmounted view (N5).
  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    },
    [],
  )
  const promptRef = useRef<HTMLTextAreaElement>(null)

  const activePreset = PROMPT_PRESETS.find((p) => p.id === draft.presetId)
  const promptDirty = activePreset ? draft.prompt !== activePreset.prompt : false
  const selectedModels = useMemo(
    () => MOCK_MODELS.filter((m) => draft.modelIds.includes(m.id)),
    [draft.modelIds],
  )
  const seedCapable = selectedModels.filter((m) => m.supportsSeed)
  const seedUnsupported = selectedModels.filter((m) => !m.supportsSeed)
  const dimensions = mockDimensions(draft.aspect, draft.resolution)
  const resMult = mockResolutionCostMultiplier(draft.resolution)
  const count = Number(draft.count) || 1
  const batchCost = selectedModels.reduce((sum, m) => sum + m.pricePerImageUsd * resMult, 0) * count
  const estSeconds = selectedModels.length ? Math.max(...selectedModels.map((m) => m.latencySeconds)) * count : 0
  const seedNumber = draft.seed.trim() === '' ? null : Number(draft.seed)

  function applyPreset(presetId: string) {
    const preset = PROMPT_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    props.onDraftChange({ presetId: preset.id, prompt: preset.prompt })
    setPromptError(null)
    setPendingPresetId(null)
  }

  function handlePresetChange(presetId: string) {
    if (promptDirty && presetId !== draft.presetId) {
      setPendingPresetId(presetId)
      return
    }
    applyPreset(presetId)
  }

  function toggleModel(model: MockModel, checked: boolean) {
    if (!checked && draft.modelIds.length === 1) return // keep at least one model
    const modelIds = checked
      ? [...draft.modelIds, model.id]
      : draft.modelIds.filter((id) => id !== model.id)
    props.onDraftChange({ modelIds })
  }

  function handleGenerate() {
    if (!draft.prompt.trim()) {
      setPromptError('Describe the image first — the prompt can’t be empty.')
      promptRef.current?.focus()
      return
    }
    if (seedNumber !== null && (!Number.isInteger(seedNumber) || seedNumber < 0)) {
      setSeedError('Seed must be a whole number ≥ 0 (or empty for no seed).')
      return
    }
    // Snapshot everything now; later edits must not rewrite these cards.
    const snapshot = {
      batchId: `batch-${Date.now()}`,
      prompt: draft.prompt,
      category: activePreset?.category ?? 'Products',
      aspect: draft.aspect,
      resolution: draft.resolution,
      dimensions,
      count,
      models: selectedModels,
      baseSeed: seedCapable.length && seedNumber !== null ? seedNumber : null,
      resMult,
    }
    setGenerating(true)
    timeoutRef.current = setTimeout(() => {
      const fresh: MockGeneration[] = []
      for (const model of snapshot.models) {
        for (let i = 0; i < snapshot.count; i++) {
          const seedUsed = snapshot.baseSeed !== null && model.supportsSeed ? snapshot.baseSeed + i : null
          const [w, h] = requestSize(snapshot.dimensions)
          fresh.push({
            id: `${model.id}-${Date.now()}-${i}`,
            batchId: snapshot.batchId,
            imageUrl: mockImageUrl(`${model.id}-${snapshot.prompt.slice(0, 18)}-${i}`, w, h),
            modelId: model.id,
            modelName: model.name,
            provider: model.provider,
            prompt: snapshot.prompt,
            category: snapshot.category,
            aspect: snapshot.aspect,
            resolution: snapshot.resolution,
            dimensions: snapshot.dimensions,
            costUsd: model.pricePerImageUsd * snapshot.resMult,
            latencySeconds: model.latencySeconds,
            seedUsed,
          })
        }
      }
      props.onGenerationsChange((prev) => [...fresh, ...prev])
      setGenerating(false)
      toaster.create({
        title: 'Mock generation complete',
        description: `${fresh.length} image(s) · ${formatMoney(fresh.reduce((s, g) => s + g.costUsd, 0))} (mock — no API spend)`,
        type: 'success',
      })
    }, 900)
  }

  function handleCancel() {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    setGenerating(false)
    toaster.create({ title: 'Generation cancelled (mock)', type: 'info' })
  }

  const pendingPreset = pendingPresetId ? PROMPT_PRESETS.find((p) => p.id === pendingPresetId) : undefined

  const batches = useMemo(() => {
    const grouped = new Map<string, MockGeneration[]>()
    for (const gen of generations) {
      const key = gen.batchId ?? 'batch-legacy'
      grouped.set(key, [...(grouped.get(key) ?? []), gen])
    }
    return [...grouped.entries()]
  }, [generations])

  return (
    <Stack gap={6}>
      <Box>
        <Heading as="h1" size="2xl" tabIndex={-1} _focus={{ outline: 'none' }}>Generate</Heading>
        <Text color="fg.muted">
          Queue a prompt against one or more models. Mock mode: placeholder images, no credits spent.
        </Text>
      </Box>

      <Grid templateColumns={{ base: '1fr', lg: '360px 1fr' }} gap={6} alignItems="start">
        <GridItem>
          <Card.Root position={{ lg: 'sticky' }} top={0}>
            <Card.Body>
              <Stack gap={4}>
                <Field label="Preset prompt">
                  <NativeSelectRoot>
                    <NativeSelectField
                      aria-label="Preset prompt"
                      value={draft.presetId}
                      onChange={(e) => handlePresetChange(e.target.value)}
                      items={PROMPT_PRESETS.map((p) => ({
                        value: p.id,
                        label: `${p.label} · ${p.category} · ${p.heldOut ? 'Held-out' : 'Dev'}`,
                      }))}
                    />
                  </NativeSelectRoot>
                </Field>

                {pendingPreset && (
                  <Box bg="bg.subtle" borderWidth="1px" borderColor="border.subtle" rounded="lg" p={3}>
                    <Text fontSize="sm" fontWeight="medium">Replace your edits with “{pendingPreset.label}”?</Text>
                    <HStack mt={2} gap={2}>
                      <Button size="sm" colorPalette="red" onClick={() => applyPreset(pendingPreset.id)}>
                        Replace prompt
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setPendingPresetId(null)}>
                        Keep mine
                      </Button>
                    </HStack>
                  </Box>
                )}

                {activePreset?.heldOut && !pendingPreset && (
                  <Box bg="heldOutBg" borderWidth="1px" borderColor="heldOutBorder" color="heldOutFg" rounded="lg" p={3}>
                    <Text fontSize="sm">
                      <strong>Held-out prompt.</strong> Generation is fine; results are excluded from
                      prompt-tuning comparisons so this set stays an honest test.
                    </Text>
                  </Box>
                )}

                <Field
                  label="Prompt"
                  required
                  invalid={!!promptError}
                  errorText={promptError ?? undefined}
                >
                  <Textarea
                    ref={promptRef}
                    value={draft.prompt}
                    onChange={(e) => {
                      props.onDraftChange({ prompt: e.target.value })
                      if (promptError && e.target.value.trim()) setPromptError(null)
                    }}
                    rows={4}
                    placeholder="Describe the image…"
                    aria-invalid={!!promptError}
                  />
                </Field>

                <Field
                  label="Models"
                  helperText={
                    (seedUnsupported.length
                      ? `Seed applies only where supported — not used by: ${seedUnsupported.map((m) => m.name).join(', ')}`
                      : 'Every selected model supports seed') + ' Keep at least one model selected.'
                  }
                >
                  <Stack gap={2}>
                    {MOCK_MODELS.map((model) => (
                      <Checkbox
                        key={model.id}
                        checked={draft.modelIds.includes(model.id)}
                        disabled={draft.modelIds.includes(model.id) && draft.modelIds.length === 1}
                        onCheckedChange={(e) => toggleModel(model, e.checked === true)}
                        aria-label={`${model.name}, ${formatPerImage(model.pricePerImageUsd)} per image, provider ${model.provider}${model.supportsSeed ? ', supports seed' : ', no seed support'}`}
                      >
                        <HStack justify="space-between" width="100%">
                          <Text fontSize="sm">{model.name}</Text>
                          <Text fontSize="xs" color="fg.muted">
                            {model.provider} · {model.latencySeconds}s · {formatPerImage(model.pricePerImageUsd)}
                            {model.supportsSeed ? ' · seed' : ''}
                          </Text>
                        </HStack>
                      </Checkbox>
                    ))}
                  </Stack>
                </Field>

                <Field label="Aspect ratio" helperText={`Output ≈ ${dimensions} at ${draft.resolution} (mock)`}>
                  <SegmentedControl
                    aria-label="Aspect ratio"
                    items={['1:1', '16:9', '4:3', '3:2', '9:16']}
                    value={draft.aspect}
                    onValueChange={(e) => e.value && props.onDraftChange({ aspect: e.value })}
                  />
                </Field>

                <Field label="Resolution" helperText="4K costs more and takes longer — reflected in the estimate below">
                  <SegmentedControl
                    aria-label="Resolution"
                    items={['1K', '2K', '4K']}
                    value={draft.resolution}
                    onValueChange={(e) => e.value && props.onDraftChange({ resolution: e.value })}
                  />
                </Field>

                <Field
                  label="Seed"
                  invalid={!!seedError}
                  errorText={seedError ?? undefined}
                  helperText={
                    seedCapable.length === 0
                      ? 'No selected model supports seed — none will be sent'
                      : seedNumber === null
                        ? 'Empty = no seed sent (provider picks)'
                        : `Per-image seeds: ${seedNumber}, ${seedNumber + 1}, …`
                  }
                >
                  <NumberInputRoot
                    value={draft.seed}
                    disabled={seedCapable.length === 0}
                    min={0}
                    max={999999}
                    step={1}
                    onValueChange={(e) => {
                      props.onDraftChange({ seed: e.value })
                      setSeedError(null)
                    }}
                  >
                    <NumberInputField placeholder="42" aria-label="Seed" />
                  </NumberInputRoot>
                </Field>

                <Field label="Images per model">
                  <SegmentedControl
                    aria-label="Images per model"
                    items={['1', '2', '4']}
                    value={draft.count}
                    onValueChange={(e) => e.value && props.onDraftChange({ count: e.value })}
                  />
                </Field>

                <HStack justify="space-between">
                  <Text color="fg.muted" fontSize="sm">
                    Estimated {selectedModels.length} model(s) × {count} · ~{estSeconds}s · via OpenRouter, pinned endpoint per model (mock)
                  </Text>
                  <Text fontWeight="semibold">{formatMoney(batchCost)}</Text>
                </HStack>

                {generating ? (
                  <HStack gap={2}>
                    <Button flex="1" loading loadingText="Generating (mock)…" bg="primarySolid" color="white" colorPalette="brand" size="lg">
                      Generating
                    </Button>
                    <Button variant="outline" colorPalette="red" size="lg" onClick={handleCancel}>
                      Cancel
                    </Button>
                  </HStack>
                ) : (
                  <Button bg="primarySolid" color="white" colorPalette="brand" size="lg" width="100%" onClick={handleGenerate}>
                    Run generation (mock)
                  </Button>
                )}
              </Stack>
            </Card.Body>
          </Card.Root>
        </GridItem>

        <GridItem>
          {generations.length === 0 ? (
            <EmptyState
              title="No generations yet"
              description="Pick a preset, tweak the params, and run a mock generation — results land here as frozen snapshots with provider, cost, latency and dimensions recorded."
              icon={<LuSparkles aria-hidden="true" />}
            >
              <Button
                size="sm"
                variant="outline"
                onClick={() => promptRef.current?.focus()}
              >
                Write a prompt
              </Button>
            </EmptyState>
          ) : (
            <Stack gap={3}>
              <HStack justify="space-between">
                <Text color="fg.muted" fontSize="sm">
                  {generations.length} snapshot(s) — editing the form never changes these
                </Text>
                {confirmClear ? (
                  <HStack gap={2}>
                    <Button
                      size="xs"
                      colorPalette="red"
                      variant="solid"
                      onClick={() => {
                        props.onGenerationsChange(() => [])
                        setConfirmClear(false)
                      }}
                    >
                      Confirm clear all
                    </Button>
                    <Button size="xs" variant="outline" onClick={() => setConfirmClear(false)}>
                      Keep
                    </Button>
                  </HStack>
                ) : (
                  <Button size="xs" variant="ghost" colorPalette="red" onClick={() => setConfirmClear(true)}>
                    Clear all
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
                  <Card.Root key={gen.id} overflow="hidden">
                    <Image
                      src={gen.imageUrl}
                      alt={`Mock generation from ${gen.modelName}: ${gen.prompt.slice(0, 80)}`}
                      width="100%"
                      aspectRatio={gen.aspect.replace(':', '/')}
                      objectFit="cover"
                    />
                    <Card.Body>
                      <Stack gap={2}>
                        <HStack justify="space-between">
                          <Text fontWeight="semibold">{gen.modelName}</Text>
                          <Text color="fg.muted" fontSize="sm">{formatPerImage(gen.costUsd)}</Text>
                        </HStack>
                        <Text fontSize="sm" lineClamp={2}>{gen.prompt}</Text>
                        <Stack gap={0} fontSize="xs" color="fg.muted" fontFamily="mono">
                          <Text>model · {gen.modelId}</Text>
                          <Text>provider · {gen.provider} (pinned, mock)</Text>
                          <Text>size · {gen.dimensions} ({gen.resolution}, {gen.aspect})</Text>
                          <Text>latency · ~{gen.latencySeconds}s (est.)</Text>
                          <Text>seed · {gen.seedUsed === null ? 'none sent' : gen.seedUsed}</Text>
                        </Stack>
                        <HStack gap={2} flexWrap="wrap">
                          <Badge colorPalette="brand" variant="subtle">{gen.category}</Badge>
                        </HStack>
                        <HStack gap={2} flexWrap="wrap">
                          <Button
                            size="xs"
                            variant="outline"
                            aria-label={`Open generation from ${gen.modelName} in a new tab`}
                            onClick={() => window.open(gen.imageUrl, '_blank', 'noopener')}
                          >
                            <LuDownload aria-hidden="true" /> Open image
                          </Button>
                          <Button
                            size="xs"
                            bg="primarySolid"
                            color="white"
                            colorPalette="brand"
                            aria-label={`Send ${gen.modelName} generation to blind eval`}
                            onClick={() => props.onRateGeneration(gen)}
                          >
                            <LuEye aria-hidden="true" /> Rate blind
                          </Button>
                          {confirmDeleteId === gen.id ? (
                            <Button
                              size="xs"
                              colorPalette="red"
                              variant="solid"
                              aria-label={`Confirm delete generation from ${gen.modelName}`}
                              onClick={() => {
                                props.onGenerationsChange((prev) => prev.filter((g) => g.id !== gen.id))
                                setConfirmDeleteId(null)
                              }}
                            >
                              Confirm delete
                            </Button>
                          ) : (
                            <IconButton
                              size="xs"
                              variant="ghost"
                              colorPalette="red"
                              aria-label={`Delete generation from ${gen.modelName}`}
                              onClick={() => setConfirmDeleteId(gen.id)}
                            >
                              <LuTrash2 aria-hidden="true" />
                            </IconButton>
                          )}
                        </HStack>
                      </Stack>
                    </Card.Body>
                  </Card.Root>
                    ))}
                  </SimpleGrid>
                </Stack>
              ))}
            </Stack>
          )}
        </GridItem>
      </Grid>
    </Stack>
  )
}
