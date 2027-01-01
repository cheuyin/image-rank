/** Direct image generation view: ad-hoc testing separate from blind eval. */

import { useMemo, useState } from 'react'
import { Box, Stack, Text, Title } from '@mantine/core'

import GenerateControls from '../components/GenerateControls'
import GenerateHistory from '../components/GenerateHistory'
import GenerateResult from '../components/GenerateResult'
import GenerateZoomDialog from '../components/GenerateZoomDialog'
import { useGenerate } from '../hooks/useGenerate'
import classes from './GenerateView.module.css'

export default function GenerateView() {
  const gen = useGenerate()
  const [zoomOpen, setZoomOpen] = useState(false)

  const zoomableItems = useMemo(
    () => gen.history.filter((row) => row.status === 'completed' && row.image_url !== null),
    [gen.history],
  )

  const activeZoomId =
    zoomOpen && gen.selectedItem?.status === 'completed' && gen.selectedItem.image_url !== null
      ? gen.selectedItem.id
      : null

  return (
    <Stack gap="xl">
      <Stack gap="md">
        <Box>
          <Title order={1} tabIndex={-1}>
            Generate
          </Title>
          <Text size="sm">
            Test any OpenRouter image model directly. Images stay separate from blind eval and
            expire after 7 days.
          </Text>
        </Box>

        <div className={classes.workspace}>
          <GenerateControls
            models={gen.models}
            modelsLoading={gen.modelsLoading}
            modelsError={gen.modelsError}
            onReloadModels={() => void gen.reloadModels()}
            modelSlug={gen.modelSlug}
            onModelChange={gen.setModelSlug}
            options={gen.options}
            optionsLoading={gen.optionsLoading}
            optionsError={gen.optionsError}
            aspectRatio={gen.aspectRatio}
            onAspectRatioChange={gen.setAspectRatio}
            quality={gen.quality}
            onQualityChange={gen.setQuality}
            resolution={gen.resolution}
            onResolutionChange={gen.setResolution}
            promptText={gen.promptText}
            onPromptChange={gen.setPromptText}
            modelError={gen.modelError}
            promptError={gen.promptError}
            estimate={gen.estimate}
            estimateLoading={gen.estimateLoading}
            estimateError={gen.estimateError}
            submitting={gen.submitting}
            onSubmit={() => void gen.submit()}
          />

          <GenerateResult
            item={gen.selectedItem}
            deleting={gen.selectedItem ? Boolean(gen.deletingIds[gen.selectedItem.id]) : false}
            nowMs={gen.nowMs}
            onZoom={() => setZoomOpen(true)}
            onReuseSettings={gen.reuseSettings}
            onDelete={(id) => void gen.deleteItem(id)}
          />
        </div>
      </Stack>

      <GenerateHistory
        items={gen.history}
        loading={gen.historyLoading}
        error={gen.historyError}
        selectedId={gen.selectedItem?.id ?? null}
        deletingIds={gen.deletingIds}
        nowMs={gen.nowMs}
        onRetry={() => void gen.reloadHistory()}
        onSelect={gen.selectItem}
        onZoom={(id) => {
          gen.selectItem(id)
          setZoomOpen(true)
        }}
        onDelete={(id) => void gen.deleteItem(id)}
      />

      <GenerateZoomDialog
        items={zoomableItems}
        activeId={activeZoomId}
        onSelect={gen.selectItem}
        onClose={() => setZoomOpen(false)}
      />
    </Stack>
  )
}
