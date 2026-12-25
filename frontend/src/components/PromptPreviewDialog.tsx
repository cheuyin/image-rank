/** Full preview dialog for a prompt card: uncropped sample image and full text. */

import { Badge, HStack, Image, Stack, Text } from '@chakra-ui/react'

import {
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from './ui/dialog'
import type { PromptEntry } from '../types'
import { formatPerImage } from '../utils/format'

interface Props {
  prompt: PromptEntry | null
  onClose: () => void
}

export default function PromptPreviewDialog({ prompt, onClose }: Props) {
  return (
    <DialogRoot open={prompt !== null} onOpenChange={(e) => !e.open && onClose()}>
      <DialogContent maxW={{ base: '94vw', md: '900px' }} width="100%">
        <DialogHeader>
          <HStack gap={2} flexWrap="wrap">
            <DialogTitle>{prompt?.label}</DialogTitle>
            {prompt && (
              <>
                {prompt.tag && (
                  <Badge colorPalette="gray" variant="outline">
                    {prompt.tag}
                  </Badge>
                )}
                <Badge colorPalette="gray" variant="subtle" fontFamily="mono">
                  {prompt.id}
                </Badge>
                <Badge colorPalette="brand" variant="subtle">
                  v{prompt.version}
                </Badge>
              </>
            )}
          </HStack>
        </DialogHeader>
        <DialogBody>
          {prompt && (
            <Stack gap={4}>
              {prompt.sampleImageUrl && (
                <Image
                  src={prompt.sampleImageUrl}
                  alt={`Full sample image for prompt "${prompt.label}"`}
                  width="100%"
                  maxH="65vh"
                  objectFit="contain"
                  bg="bg.subtle"
                  rounded="lg"
                />
              )}
              <Text fontSize="sm">{prompt.prompt}</Text>
              {prompt.sampleModelSlug && (
                <Text fontSize="xs" color="fg.muted" fontFamily="mono">
                  Sample: {prompt.sampleModelSlug}
                  {prompt.sampleProviderName ? ` · ${prompt.sampleProviderName}` : ''}
                  {prompt.sampleCostUsd !== null ? ` · ${formatPerImage(prompt.sampleCostUsd)}` : ''}
                  {prompt.samplePromptVersion !== null ? ` · prompt v${prompt.samplePromptVersion}` : ''}
                </Text>
              )}
            </Stack>
          )}
        </DialogBody>
        <DialogCloseTrigger />
      </DialogContent>
    </DialogRoot>
  )
}
