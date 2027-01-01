/** Full-screen lightbox for inspecting blind-eval pair images. */

import { Group, SegmentedControl, Text } from '@mantine/core'

import Lightbox from './Lightbox'
import classes from './Lightbox.module.css'

interface Props {
  zoom: { url: string; label: 'A' | 'B' } | null
  prompt: string
  onSelectSide: (side: 'A' | 'B') => void
  onClose: () => void
}

export default function PairZoomDialog({ zoom, prompt, onSelectSide, onClose }: Props) {
  const isA = zoom?.label !== 'B'

  return (
    <Lightbox
      opened={zoom !== null}
      onClose={onClose}
      ariaLabel="Expanded image preview"
      closeLabel="Close zoomed image"
      imageUrl={zoom?.url}
      imageAlt={zoom ? `Zoomed ${zoom.label} for: ${prompt.slice(0, 80)}` : ''}
      onPrev={() => onSelectSide('A')}
      onNext={() => onSelectSide('B')}
      prevDisabled={isA}
      nextDisabled={!isA}
      prevLabel="Show image A"
      nextLabel="Show image B"
      topControls={
        <SegmentedControl
          size="xs"
          aria-label="Switch zoomed image"
          data={['A', 'B']}
          value={zoom?.label ?? 'A'}
          onChange={(value) => onSelectSide(value === 'B' ? 'B' : 'A')}
          classNames={{
            root: classes.pillToggle,
            label: classes.pillLabel,
            indicator: classes.pillIndicator,
          }}
        />
      }
      caption={
        <Group justify="space-between" gap="md" wrap="nowrap">
          <Text size="sm" className={classes.captionPrompt} lineClamp={2}>
            {prompt}
          </Text>
          <Text size="xs" className={classes.captionHint}>
            ← / → to switch · Space or Esc to close
          </Text>
        </Group>
      }
    />
  )
}
