/** Full-screen Wikipedia-style lightbox for inspecting blind-eval pair images. */

import { useEffect } from 'react'
import { ActionIcon, Group, Modal, SegmentedControl, Text } from '@mantine/core'
import { LuChevronLeft, LuChevronRight, LuX } from 'react-icons/lu'

import classes from './Lightbox.module.css'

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
      } else if (e.key === ' ') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [zoom, onSelectSide, onClose])

  const isA = zoom?.label !== 'B'

  return (
    <Modal
      opened={zoom !== null}
      onClose={onClose}
      fullScreen
      withCloseButton={false}
      padding={0}
      transitionProps={{ duration: 120 }}
      aria-label="Expanded image preview"
      classNames={{
        content: classes.modalContent,
        body: classes.modalBody,
      }}
    >
      <div className={classes.stage} onClick={onClose}>
        <div className={classes.topControls} onClick={(e) => e.stopPropagation()}>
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
          <ActionIcon
            size="lg"
            variant="subtle"
            aria-label="Close zoomed image"
            className={classes.floatingButton}
            onClick={onClose}
          >
            <LuX size={18} aria-hidden="true" />
          </ActionIcon>
        </div>

        <ActionIcon
          size="lg"
          variant="subtle"
          aria-label="Show image A"
          disabled={isA}
          className={`${classes.navArrow} ${classes.navPrev}`}
          onClick={(e) => {
            e.stopPropagation()
            onSelectSide('A')
          }}
        >
          <LuChevronLeft size={20} aria-hidden="true" />
        </ActionIcon>

        <ActionIcon
          size="lg"
          variant="subtle"
          aria-label="Show image B"
          disabled={!isA}
          className={`${classes.navArrow} ${classes.navNext}`}
          onClick={(e) => {
            e.stopPropagation()
            onSelectSide('B')
          }}
        >
          <LuChevronRight size={20} aria-hidden="true" />
        </ActionIcon>

        {zoom && (
          <img
            src={zoom.url}
            alt={`Zoomed ${zoom.label} for: ${prompt.slice(0, 80)}`}
            className={classes.image}
            onClick={(e) => e.stopPropagation()}
          />
        )}
      </div>

      <div className={classes.captionBar}>
        <Group justify="space-between" gap="md" wrap="nowrap">
          <Text size="sm" className={classes.captionPrompt} lineClamp={2}>
            {prompt}
          </Text>
          <Text size="xs" className={classes.captionHint}>
            ← / → to switch · Space or Esc to close
          </Text>
        </Group>
      </div>
    </Modal>
  )
}
