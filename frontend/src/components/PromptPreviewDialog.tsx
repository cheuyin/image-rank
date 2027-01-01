/** Full-screen lightbox for inspecting a prompt sample image. */

import { Badge, Group, Stack, Text } from '@mantine/core'

import type { PromptEntry } from '../types'
import { formatPerImage } from '../utils/format'
import Lightbox from './Lightbox'
import classes from './Lightbox.module.css'

interface Props {
  prompt: PromptEntry | null
  onClose: () => void
}

export default function PromptPreviewDialog({ prompt, onClose }: Props) {
  return (
    <Lightbox
      opened={prompt !== null}
      onClose={onClose}
      ariaLabel="Full prompt preview"
      imageUrl={prompt?.sampleImageUrl}
      imageAlt={prompt ? `Full sample image for prompt "${prompt.label}"` : ''}
      caption={
        prompt && (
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
                  {prompt.sampleCostUsd !== null
                    ? ` · ${formatPerImage(prompt.sampleCostUsd)}`
                    : ''}
                </Text>
              )}
            </Group>
            <Text size="sm" className={classes.captionPrompt}>
              {prompt.prompt}
            </Text>
          </Stack>
        )
      }
    />
  )
}
