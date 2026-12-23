/**
 * Generation form, controlled by the shell draft (survives navigation).
 * Submits real runs to the backend and polls to completion; result cards
 * render server snapshots (actual provider/cost/dims), never live form state.
 */

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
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

import { createRun, listGenerations } from '../api/client'
import GenerationResults from '../components/GenerationResults'
import SeedField from '../components/SeedField'
import SizeFields from '../components/SizeFields'
import ModelChecklist from '../components/ModelChecklist'
import PresetPromptFields from '../components/PresetPromptFields'
import { Button } from '../components/ui/button'
import { Field } from '../components/ui/field'
import { SegmentedControl } from '../components/ui/segmented-control'
import { toaster } from '../components/ui/toaster'
import { useGenerateJob } from '../hooks/useGenerateJob'
import { useModelCatalog } from '../hooks/useModelCatalog'
import {
  MOCK_MODELS,
  PROMPT_PRESETS,
  mockDimensions,
  mockResolutionCostMultiplier,
} from '../mock/data'
import type { GenerateDraft, MockGeneration, RunResponse } from '../types'
import { formatMoney } from '../utils/format'
import { mapApiGeneration } from '../utils/mapGeneration'

interface Props {
  draft: GenerateDraft
  onDraftChange: (patch: Partial<GenerateDraft>) => void
  generations: MockGeneration[]
  onGenerationsChange: Dispatch<SetStateAction<MockGeneration[]>>
  onRateGeneration: (gen: MockGeneration) => void
  onRateBatch: (gens: MockGeneration[]) => void
}

export default function GenerateView(props: Props) {
  const { draft, generations, onGenerationsChange } = props
  const [promptError, setPromptError] = useState<string | null>(null)
  const [seedError, setSeedError] = useState<string | null>(null)
  const [pendingPresetId, setPendingPresetId] = useState<string | null>(null)
  const { models: checklistModels } = useModelCatalog()
  const promptRef = useRef<HTMLTextAreaElement>(null)
  const job = useGenerateJob()

  // Hydrate cards from server-persisted generations.
  useEffect(() => {
    let cancelled = false
    listGenerations()
      .then((gens) => {
        if (!cancelled && gens.length) {
          onGenerationsChange(gens.map(mapApiGeneration))
        }
      })
      .catch(() => {
        /* backend offline: empty state explains, mock fallback not used for results */
      })
    return () => {
      cancelled = true
    }
  }, [onGenerationsChange])

  const activePreset = PROMPT_PRESETS.find((p) => p.id === draft.presetId)
  const promptDirty = activePreset ? draft.prompt !== activePreset.prompt : false
  const selectedModels = checklistModels.filter((m) => draft.modelIds.includes(m.id))
  const seedCapable = selectedModels.filter((m) => m.supportsSeed)
  const seedUnsupported = selectedModels.filter((m) => !m.supportsSeed)
  const priceOf = (id: string) => MOCK_MODELS.find((m) => m.id === id)?.pricePerImageUsd
  const resMult = mockResolutionCostMultiplier(draft.resolution)
  const count = Number(draft.count) || 1
  const allPriced = selectedModels.length > 0 && selectedModels.every((m) => priceOf(m.id) !== undefined)
  const batchCost = selectedModels.reduce((sum, m) => sum + (priceOf(m.id) ?? 0) * resMult, 0) * count
  const seedNumber = draft.seed.trim() === '' ? null : Number(draft.seed)
  const pendingPreset = pendingPresetId ? PROMPT_PRESETS.find((p) => p.id === pendingPresetId) : undefined
  const dimensions = mockDimensions(draft.aspect, draft.resolution)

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

  function toggleModel(modelId: string, checked: boolean) {
    if (!checked && draft.modelIds.length === 1) return
    const modelIds = checked
      ? [...draft.modelIds, modelId]
      : draft.modelIds.filter((id) => id !== modelId)
    props.onDraftChange({ modelIds })
  }

  async function handleGenerate() {
    if (!draft.prompt.trim()) {
      setPromptError('Describe the image first: the prompt cannot be empty.')
      promptRef.current?.focus()
      return
    }
    if (seedNumber !== null && (!Number.isInteger(seedNumber) || seedNumber < 0)) {
      setSeedError('Seed must be a whole number >= 0 (or empty for no seed).')
      return
    }
    const untouchedPreset = activePreset && draft.prompt === activePreset.prompt
    try {
      const run = await createRun({
        prompt_id: untouchedPreset ? activePreset.id : null,
        prompt_text: draft.prompt,
        category: activePreset?.category ?? 'Products',
        aspect_ratio: draft.aspect,
        resolution: draft.resolution,
        seed: seedNumber,
        count,
        model_slugs: draft.modelIds,
      })
      job.poll(
        run.id,
        (finished: RunResponse) => {
          void (async () => {
            const gens = await listGenerations(finished.id).catch(() => [])
            if (gens.length) {
              props.onGenerationsChange((prev) => [...gens.map(mapApiGeneration), ...prev])
            }
            if (finished.status === 'completed') {
              toaster.create({
                title: 'Generation complete',
                description: `${gens.length} image(s) · ${formatMoney(finished.total_cost_usd)} actual cost`,
                type: 'success',
              })
            } else {
              toaster.create({
                title: 'Generation failed',
                description: finished.error ?? 'The provider returned an error.',
                type: 'error',
              })
            }
          })()
        },
        (error) => {
          toaster.create({
            title: 'Lost touch with the run',
            description: error instanceof Error ? error.message : String(error),
            type: 'error',
          })
        },
      )
    } catch (error) {
      toaster.create({
        title: 'Could not start the run',
        description: error instanceof Error ? error.message : String(error),
        type: 'error',
      })
    }
  }

  function handleCancel() {
    job.cancel()
    toaster.create({
      title: 'Stopped waiting',
      description: 'The run keeps going on the server; refresh or reopen Generate to see its results.',
      type: 'info',
    })
  }

  return (
    <Stack gap={6}>
      <Box>
        <Heading as="h1" size="2xl" tabIndex={-1} _focus={{ outline: 'none' }}>Generate</Heading>
        <Text color="fg.muted">
          Real runs via OpenRouter (pinned endpoints, actual cost recorded). Results persist on the server.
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
                  <ModelChecklist models={checklistModels} selectedIds={draft.modelIds} onToggle={toggleModel} />
                </Field>

                <SizeFields
                  aspect={draft.aspect}
                  resolution={draft.resolution}
                  dimensions={dimensions}
                  onAspectChange={(aspect) => props.onDraftChange({ aspect })}
                  onResolutionChange={(resolution) => props.onDraftChange({ resolution })}
                />

                <SeedField
                  value={draft.seed}
                  disabled={seedCapable.length === 0}
                  error={seedError}
                  helperText={
                    seedCapable.length === 0
                      ? 'No selected model supports seed: none will be sent'
                      : seedNumber === null
                        ? 'Empty = no seed sent (provider picks)'
                        : `Per-image seeds: ${seedNumber}, ${seedNumber + 1}, …`
                  }
                  onChange={(value) => {
                    props.onDraftChange({ seed: value })
                    setSeedError(null)
                  }}
                />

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
                    Estimated {selectedModels.length} model(s) × {count} · via OpenRouter, pinned endpoint per model
                  </Text>
                  <Text fontWeight="semibold">{allPriced ? formatMoney(batchCost) : 'actuals after run'}</Text>
                </HStack>

                {job.generating ? (
                  <HStack gap={2}>
                    <Button flex="1" loading loadingText="Generating…" bg="primarySolid" color="white" colorPalette="brand" size="lg">
                      Generating
                    </Button>
                    <Button variant="outline" colorPalette="red" size="lg" onClick={handleCancel}>
                      Stop waiting
                    </Button>
                  </HStack>
                ) : (
                  <Button bg="primarySolid" color="white" colorPalette="brand" size="lg" width="100%" onClick={() => void handleGenerate()}>
                    Run generation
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
