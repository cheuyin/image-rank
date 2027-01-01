/** Controls panel for direct image generation. */

import { type FormEvent, type KeyboardEvent, useMemo } from 'react'
import {
  Alert,
  Button,
  Group,
  Paper,
  Select,
  type SelectProps,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
} from '@mantine/core'
import { LuSparkles } from 'react-icons/lu'

import { MODEL_DISPLAY_NAMES } from '../constants/models'
import type { CostEstimateResponse, ImageModel, ModelOptionsResponse } from '../types'
import { formatPerImage, formatTokenRate } from '../utils/format'
import classes from './GenerateControls.module.css'

const FRIENDLY_NAMES = new Map(MODEL_DISPLAY_NAMES.map((entry) => [entry.id, entry.name]))

interface Props {
  models: ImageModel[]
  modelsLoading: boolean
  modelsError: string | null
  onReloadModels: () => void
  modelSlug: string | null
  onModelChange: (value: string | null) => void
  options: ModelOptionsResponse | null
  optionsLoading: boolean
  optionsError: string | null
  aspectRatio: string | null
  onAspectRatioChange: (value: string | null) => void
  quality: string | null
  onQualityChange: (value: string | null) => void
  resolution: string | null
  onResolutionChange: (value: string | null) => void
  promptText: string
  onPromptChange: (value: string) => void
  modelError: string | null
  promptError: string | null
  estimate: CostEstimateResponse | null
  estimateLoading: boolean
  estimateError: string | null
  submitting: boolean
  onSubmit: () => void
}

function formatEstimateHeadline(estimate: CostEstimateResponse | null, loading: boolean): string {
  if (loading) return 'Estimating...'
  if (!estimate) return 'Unavailable'
  switch (estimate.estimate_kind) {
    case 'exact':
      return estimate.estimated_cost_usd !== null
        ? formatPerImage(estimate.estimated_cost_usd)
        : 'Unavailable'
    case 'range':
      if (estimate.min_cost_usd !== null && estimate.max_cost_usd !== null) {
        return `${formatPerImage(estimate.min_cost_usd)}–${formatPerImage(estimate.max_cost_usd)}`
      }
      return 'Range unavailable'
    case 'historical':
      return estimate.estimated_cost_usd !== null
        ? `~${formatPerImage(estimate.estimated_cost_usd)} avg`
        : 'Varies (token-billed)'
    case 'token_rate':
      return 'Varies (token-billed)'
    default:
      return 'Unavailable'
  }
}

export default function GenerateControls({
  models,
  modelsLoading,
  modelsError,
  onReloadModels,
  modelSlug,
  onModelChange,
  options,
  optionsLoading,
  optionsError,
  aspectRatio,
  onAspectRatioChange,
  quality,
  onQualityChange,
  resolution,
  onResolutionChange,
  promptText,
  onPromptChange,
  modelError,
  promptError,
  estimate,
  estimateLoading,
  estimateError,
  submitting,
  onSubmit,
}: Props) {
  const selectData = useMemo(
    () =>
      models.map((model) => ({
        value: model.id,
        label: FRIENDLY_NAMES.get(model.id) ?? model.name,
      })),
    [models],
  )

  const renderModelOption: SelectProps['renderOption'] = ({ option }) => (
    <Stack gap={0}>
      <Text size="sm" fw={500}>
        {option.label}
      </Text>
      <Text size="xs" className={classes.optionSlug}>
        {option.value}
      </Text>
    </Stack>
  )

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit()
  }

  const handlePromptKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      onSubmit()
    }
  }

  const aspectDisabled = optionsLoading || !options?.supports_aspect_ratio
  const qualityDisabled = optionsLoading || !options?.supports_quality

  return (
    <Paper withBorder p="md">
      <form onSubmit={handleFormSubmit} noValidate>
        <Stack gap="md">
          {modelsError && (
            <Alert color="red" title="Couldn't load models">
              <Stack gap="xs">
                <Text size="sm">{modelsError}</Text>
                <Group>
                  <Button size="xs" variant="default" onClick={onReloadModels}>
                    Retry
                  </Button>
                </Group>
              </Stack>
            </Alert>
          )}

          <Select
            label="Model"
            placeholder="Search image models"
            data={selectData}
            value={modelSlug}
            onChange={onModelChange}
            searchable
            allowDeselect={false}
            withAsterisk
            disabled={modelsLoading && models.length === 0}
            nothingFoundMessage="No matching models"
            renderOption={renderModelOption}
            error={modelError}
          />

          {optionsError && (
            <Alert color="red" title="Endpoint options unavailable">
              <Text size="sm">{optionsError}</Text>
            </Alert>
          )}

          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
            <Select
              label="Aspect ratio"
              placeholder={
                optionsLoading
                  ? 'Loading...'
                  : options?.supports_aspect_ratio
                    ? 'Select ratio'
                    : 'Not exposed'
              }
              data={options?.aspect_ratios ?? []}
              value={aspectRatio}
              onChange={onAspectRatioChange}
              allowDeselect={false}
              disabled={aspectDisabled}
            />

            <Select
              label="Quality"
              placeholder={
                optionsLoading
                  ? 'Loading...'
                  : options?.supports_quality
                    ? 'Model default'
                    : 'Not exposed'
              }
              data={options?.qualities ?? []}
              value={quality}
              onChange={onQualityChange}
              clearable
              disabled={qualityDisabled}
            />
          </SimpleGrid>

          {options?.supports_resolution && (
            <Select
              label="Resolution"
              placeholder="Select resolution"
              data={options.resolutions}
              value={resolution}
              onChange={onResolutionChange}
              allowDeselect={false}
            />
          )}

          <Textarea
            label="Prompt"
            placeholder="Describe the image to generate"
            autosize
            minRows={4}
            maxRows={8}
            maxLength={4000}
            withAsterisk
            value={promptText}
            onChange={(event) => onPromptChange(event.currentTarget.value)}
            onKeyDown={handlePromptKeyDown}
            error={promptError}
          />
          <Text size="xs" ta="right" c={promptText.length >= 4000 ? 'red' : undefined} mt={-10}>
            {promptText.length}/4000 · Cmd/Ctrl+Enter
          </Text>

          <div className={classes.costBox} aria-live="polite">
            <Group justify="space-between" align="baseline" gap="xs" wrap="nowrap">
              <Text size="xs" fw={600}>
                Estimated cost
              </Text>
              <Text size="md" fw={700} className={classes.costValue}>
                {estimateError ? 'Unavailable' : formatEstimateHeadline(estimate, estimateLoading)}
              </Text>
            </Group>
            <Stack gap={2} mt={4}>
              {options?.provider_name && (
                <Text size="xs">Provider: {options.provider_name}</Text>
              )}
              {estimateError ? (
                <Text size="xs">{estimateError}</Text>
              ) : (
                estimate && <Text size="xs">{estimate.note}</Text>
              )}
              {estimate?.estimate_kind === 'historical' &&
                estimate.min_cost_usd !== null &&
                estimate.max_cost_usd !== null && (
                  <Text size="xs" className={classes.monoMeta}>
                    Range: {formatPerImage(estimate.min_cost_usd)} to{' '}
                    {formatPerImage(estimate.max_cost_usd)}
                  </Text>
                )}
              {estimate?.token_rate_usd !== null && estimate?.token_rate_usd !== undefined && (
                <Text size="xs" className={classes.monoMeta}>
                  Output rate: {formatTokenRate(estimate.token_rate_usd)}
                </Text>
              )}
            </Stack>
          </div>

          <Button
            type="submit"
            fullWidth
            loading={submitting}
            leftSection={<LuSparkles size={16} aria-hidden="true" />}
          >
            Generate image
          </Button>
        </Stack>
      </form>
    </Paper>
  )
}
