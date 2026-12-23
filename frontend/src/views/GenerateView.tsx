/**
 * Generation form, controlled by the shell draft (survives navigation).
 * Every result is a frozen snapshot captured at submit time: prompt,
 * params, cost and dimensions on the card never re-read from this form.
 */

import { useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import {
  Box,
  Card,
  Grid,
  GridItem,
  HStack,
  Heading,
  Stack,
  Text,
} from '@chakra-ui/react'

import GenerationResults from '../components/GenerationResults'
import PresetPromptFields from '../components/PresetPromptFields'
import ModelChecklist from '../components/ModelChecklist'
import { Button } from '../components/ui/button'
import { Field } from '../components/ui/field'
import {
  NumberInputField,
  NumberInputRoot,
} from '../components/ui/number-input'
import { SegmentedControl } from '../components/ui/segmented-control'
import { toaster } from '../components/ui/toaster'
import { useGenerateJob } from '../hooks/useGenerateJob'
import {
  MOCK_MODELS,
  PROMPT_PRESETS,
  mockDimensions,
  mockImageUrl,
  mockResolutionCostMultiplier,
  type MockModel,
} from '../mock/data'
import type { GenerateDraft, MockGeneration } from '../types'
import { formatMoney } from '../utils/format'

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
  const promptRef = useRef<HTMLTextAreaElement>(null)
  const job = useGenerateJob()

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
  const pendingPreset = pendingPresetId ? PROMPT_PRESETS.find((p) => p.id === pendingPresetId) : undefined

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
    if (!checked && draft.modelIds.length === 1) return
    const modelIds = checked
      ? [...draft.modelIds, model.id]
      : draft.modelIds.filter((id) => id !== model.id)
    props.onDraftChange({ modelIds })
  }

  function handleGenerate() {
    if (!draft.prompt.trim()) {
      setPromptError('Describe the image first: the prompt cannot be empty.')
      promptRef.current?.focus()
      return
    }
    if (seedNumber !== null && (!Number.isInteger(seedNumber) || seedNumber < 0)) {
      setSeedError('Seed must be a whole number >= 0 (or empty for no seed).')
      return
    }
    const snapshot = {
      batchId: `batch-${Date.now()}`,
      prompt: draft.prompt,
      category: activePreset?.category ?? ('Products' as const),
      aspect: draft.aspect,
      resolution: draft.resolution,
      dimensions,
      count,
      models: selectedModels,
      baseSeed: seedCapable.length && seedNumber !== null ? seedNumber : null,
      resMult,
    }
    job.start(900, () => {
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
      toaster.create({
        title: 'Mock generation complete',
        description: `${fresh.length} image(s) · ${formatMoney(fresh.reduce((s, g) => s + g.costUsd, 0))} (mock: no API spend)`,
        type: 'success',
      })
    })
  }

  function handleCancel() {
    job.cancel()
    toaster.create({ title: 'Generation cancelled (mock)', type: 'info' })
  }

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
                <PresetPromptFields
                  presetId={draft.presetId}
                  prompt={draft.prompt}
                  promptError={promptError}
                  pendingPreset={pendingPreset}
                  promptRef={promptRef}
                  onPresetChange={handlePresetChange}
                  onPromptChange={(prompt) => {
                    props.onDraftChange({ prompt })
                    if (promptError && prompt.trim()) setPromptError(null)
                  }}
                  onApplyPreset={applyPreset}
                  onCancelPending={() => setPendingPresetId(null)}
                />

                <Field
                  label="Models"
                  helperText={
                    (seedUnsupported.length
                      ? `Seed applies only where supported: not used by ${seedUnsupported.map((m) => m.name).join(', ')}`
                      : 'Every selected model supports seed') + ' Keep at least one model selected.'
                  }
                >
                  <ModelChecklist selectedIds={draft.modelIds} onToggle={toggleModel} />
                </Field>

                <Field label="Aspect ratio" helperText={`Output approx ${dimensions} at ${draft.resolution} (mock)`}>
                  <SegmentedControl
                    aria-label="Aspect ratio"
                    items={['1:1', '16:9', '4:3', '3:2', '9:16']}
                    value={draft.aspect}
                    onValueChange={(e) => e.value && props.onDraftChange({ aspect: e.value })}
                  />
                </Field>

                <Field label="Resolution" helperText="4K costs more and takes longer: reflected in the estimate below">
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
                      ? 'No selected model supports seed: none will be sent'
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

                {job.generating ? (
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
          <GenerationResults
            generations={generations}
            onClear={() => props.onGenerationsChange(() => [])}
            onDelete={(id) => props.onGenerationsChange((prev) => prev.filter((g) => g.id !== id))}
            onRateGeneration={props.onRateGeneration}
            onRateBatch={props.onRateBatch}
            onFocusPrompt={() => promptRef.current?.focus()}
          />
        </GridItem>
      </Grid>
    </Stack>
  )
}
