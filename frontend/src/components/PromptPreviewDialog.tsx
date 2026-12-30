/** Full-screen Wikipedia-style lightbox for inspecting a prompt sample image. */

import { ActionIcon, Badge, Group, Modal, Stack, Text } from '@mantine/core'
import { LuX } from 'react-icons/lu'

import type { PromptEntry } from '../types'
import { formatPerImage } from '../utils/format'
import classes from './Lightbox.module.css'

interface Props {
  prompt: PromptEntry | null
  onClose: () => void
}

export default function PromptPreviewDialog({ prompt, onClose }: Props) {
  return (
    <Modal
      opened={prompt !== null}
      onClose={onClose}
      fullScreen
      withCloseButton={false}
      padding={0}
      transitionProps={{ duration: 120 }}
      aria-label="Full prompt preview"
      classNames={{
        content: classes.modalContent,
        body: classes.modalBody,
      }}
    >
      <div className={classes.stage} onClick={onClose}>
        <div className={classes.topControls} onClick={(e) => e.stopPropagation()}>
          <ActionIcon
            size="lg"
            variant="subtle"
            aria-label="Close preview"
            className={classes.floatingButton}
            onClick={onClose}
          >
            <LuX size={18} aria-hidden="true" />
          </ActionIcon>
        </div>

        {prompt?.sampleImageUrl && (
          <img
            src={prompt.sampleImageUrl}
            alt={`Full sample image for prompt "${prompt.label}"`}
            className={classes.image}
            onClick={(e) => e.stopPropagation()}
          />
        )}
      </div>

      {prompt && (
        <div className={classes.captionBar}>
          <Stack gap={4}>
            <Group gap="xs" align="center" wrap="wrap">
              <Text fw={600} size="sm" className={classes.captionPrompt}>
                {prompt.label}
              </Text>
              {prompt.tag && (
                <Badge variant="outline" color="gray" size="xs">
                  {prompt.tag}
                </Badge>
              )}
              <Text size="xs" ff="monospace" className={classes.captionMeta}>
                {prompt.id} · v{prompt.version}
              </Text>
              {prompt.sampleModelSlug && (
                <Text size="xs" ff="monospace" className={classes.captionMeta}>
                  · {prompt.sampleModelSlug}
                  {prompt.sampleProviderName ? ` · ${prompt.sampleProviderName}` : ''}
                  {prompt.sampleCostUsd !== null ? ` · ${formatPerImage(prompt.sampleCostUsd)}` : ''}
                </Text>
              )}
            </Group>
            <Text size="sm" className={classes.captionPrompt}>
              {prompt.prompt}
            </Text>
          </Stack>
        </div>
      )}
    </Modal>
  )
}
