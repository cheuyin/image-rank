/** Zoom dialog for one pair image, constrained to fit inside the viewport. */

import { useEffect } from 'react'
import { Image, Modal, SegmentedControl, Stack, Text } from '@mantine/core'

interface Props {
  zoom: { url: string; label: 'A' | 'B' } | null
  prompt: string
  onSelectSide: (side: 'A' | 'B') => void
  onClose: () => void
}

export default function PairZoomDialog({ zoom, prompt, onSelectSide, onClose }: Props) {
  useEffect(() => {
    if (zoom === null) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        onSelectSide('A')
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        onSelectSide('B')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [zoom, onSelectSide])

  return (
    <Modal
      opened={zoom !== null}
      onClose={onClose}
      centered
      size="xl"
      title={
        <SegmentedControl
          size="xs"
          aria-label="Switch zoomed image"
          data={['A', 'B']}
          value={zoom?.label ?? 'A'}
          onChange={(value) => onSelectSide(value === 'B' ? 'B' : 'A')}
        />
      }
    >
      <Stack gap="xs">
        {zoom && (
          <Image
            src={zoom.url}
            alt={`Zoomed ${zoom.label} for: ${prompt.slice(0, 80)}`}
            mah="calc(90dvh - 140px)"
            maw="100%"
            w="auto"
            fit="contain"
            mx="auto"
            radius="md"
          />
        )}
        <Text size="xs" ta="center">
          Use ← and → to switch between A and B.
        </Text>
      </Stack>
    </Modal>
  )
}
