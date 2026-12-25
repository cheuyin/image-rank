/** Full preview dialog for a prompt card: uncropped sample image and full text. */

import { Badge, Group, Image, Modal, Stack, Text } from '@mantine/core'

import type { PromptEntry } from '../types'
import { formatPerImage } from '../utils/format'

interface Props {
  prompt: PromptEntry | null
  onClose: () => void
}

export default function PromptPreviewDialog({ prompt, onClose }: Props) {
  return (
    <Modal
      opened={prompt !== null}
      onClose={onClose}
      centered
      size="xl"
      title={
        <Group gap="xs">
          <span>{prompt?.label}</span>
          {prompt?.tag && (
            <Badge variant="default" size="sm">
              {prompt.tag}
            </Badge>
          )}
          {prompt && (
            <>
              <Badge variant="default" size="sm">
                {prompt.id}
              </Badge>
              <Badge variant="default" size="sm">
                v{prompt.version}
              </Badge>
            </>
          )}
        </Group>
      }
    >
      {prompt && (
        <Stack gap="md">
          {prompt.sampleImageUrl && (
            <Image
              src={prompt.sampleImageUrl}
              alt={`Full sample image for prompt "${prompt.label}"`}
              mah="65vh"
              maw="100%"
              w="auto"
              fit="contain"
              mx="auto"
              radius="md"
            />
          )}
          <Text size="sm">{prompt.prompt}</Text>
          {prompt.sampleModelSlug && (
            <Text size="xs" ff="monospace">
              Sample: {prompt.sampleModelSlug}
              {prompt.sampleProviderName ? ` · ${prompt.sampleProviderName}` : ''}
              {prompt.sampleCostUsd !== null ? ` · ${formatPerImage(prompt.sampleCostUsd)}` : ''}
              {prompt.samplePromptVersion !== null ? ` · prompt v${prompt.samplePromptVersion}` : ''}
            </Text>
          )}
        </Stack>
      )}
    </Modal>
  )
}
