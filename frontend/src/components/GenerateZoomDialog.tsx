/** Full-screen lightbox for stepping through completed Generate page images. */

import { Group, Stack, Text } from '@mantine/core'

import type { TestGenerationResponse } from '../types'
import { formatPerImage } from '../utils/format'
import Lightbox from './Lightbox'
import classes from './Lightbox.module.css'

interface Props {
  items: TestGenerationResponse[]
  activeId: string | null
  onSelect: (id: string) => void
  onClose: () => void
}

export default function GenerateZoomDialog({ items, activeId, onSelect, onClose }: Props) {
  const index = activeId ? items.findIndex((row) => row.id === activeId) : -1
  const active = index >= 0 ? items[index] : null
  const hasMultiple = items.length > 1
  const canPrev = index > 0
  const canNext = index >= 0 && index < items.length - 1

  const metaParts: string[] = []
  if (active) {
    metaParts.push(active.model_slug)
    if (active.aspect_ratio) metaParts.push(active.aspect_ratio)
    if (active.quality) metaParts.push(active.quality)
    if (active.resolution) metaParts.push(active.resolution)
    if (active.width && active.height) metaParts.push(`${active.width}x${active.height}`)
    if (active.cost_usd !== null) metaParts.push(formatPerImage(active.cost_usd))
  }

  return (
    <Lightbox
      opened={active !== null}
      onClose={onClose}
      ariaLabel="Expanded generated image preview"
      imageUrl={active?.image_url}
      imageAlt={active ? active.prompt_text.slice(0, 120) : ''}
      topControls={
        hasMultiple &&
        index >= 0 && (
          <Text size="xs" ff="monospace" className={classes.captionMeta}>
            {index + 1} / {items.length}
          </Text>
        )
      }
      onPrev={hasMultiple ? () => canPrev && onSelect(items[index - 1].id) : undefined}
      onNext={hasMultiple ? () => canNext && onSelect(items[index + 1].id) : undefined}
      prevDisabled={!canPrev}
      nextDisabled={!canNext}
      caption={
        active && (
          <Group justify="space-between" gap="md" wrap="nowrap">
            <Stack gap={2} miw={0}>
              <Text size="xs" ff="monospace" className={classes.captionMeta} truncate>
                {metaParts.join(' · ')}
              </Text>
              <Text size="sm" className={classes.captionPrompt} lineClamp={2}>
                {active.prompt_text}
              </Text>
            </Stack>
            <Text size="xs" className={classes.captionHint}>
              {hasMultiple
                ? '← / → to switch · Space or Esc to close'
                : 'Space or Esc to close'}
            </Text>
          </Group>
        )
      }
    />
  )
}
