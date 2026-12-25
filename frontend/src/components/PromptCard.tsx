/** Gallery card for one prompt bank entry with its sample thumbnail. */

import { AspectRatio, Badge, Box, Card, HStack, Image, Stack, Text } from '@chakra-ui/react'
import { LuImage } from 'react-icons/lu'

import { Button } from './ui/button'
import type { PromptEntry } from '../types'
import { formatPerImage } from '../utils/format'

interface Props {
  prompt: PromptEntry
  generating: boolean
  onPreview: (prompt: PromptEntry) => void
  onEdit: (prompt: PromptEntry) => void
  onGenerateSample: (prompt: PromptEntry) => void
}

function shortModelName(slug: string | null): string | null {
  if (!slug) return null
  const parts = slug.split('/')
  return parts[parts.length - 1] ?? slug
}

export default function PromptCard({ prompt, generating, onPreview, onEdit, onGenerateSample }: Props) {
  const isOutdated =
    prompt.sampleImageUrl !== null &&
    prompt.samplePromptVersion !== null &&
    prompt.samplePromptVersion < prompt.version
  const modelLabel = shortModelName(prompt.sampleModelSlug)

  return (
    <Card.Root overflow="hidden" display="flex" flexDirection="column" height="100%">
      <Box position="relative" bg="bg.subtle" borderBottomWidth="1px" borderColor="border.subtle">
        <AspectRatio ratio={4 / 3}>
          {prompt.sampleImageUrl ? (
            <Box
              as="button"
              onClick={() => onPreview(prompt)}
              aria-label={`Inspect sample image for ${prompt.label}`}
              display="block"
              width="100%"
              height="100%"
              padding={0}
              cursor="zoom-in"
              _focusVisible={{
                outline: '2px solid',
                outlineColor: { base: '#09090b', _dark: '#fafafa' },
                outlineOffset: '-2px',
              }}
            >
              <Image
                src={prompt.sampleImageUrl}
                alt={`Sample image for prompt "${prompt.label}"`}
                width="100%"
                height="100%"
                objectFit="cover"
                loading="lazy"
              />
            </Box>
          ) : (
            <Stack gap={2.5} align="center" justify="center" p={5} textAlign="center">
              <Box
                boxSize="40px"
                rounded="full"
                bg="bg.muted"
                borderWidth="1px"
                borderColor="border.subtle"
                display="flex"
                alignItems="center"
                justifyContent="center"
                color="fg.muted"
                aria-hidden="true"
              >
                <LuImage size={18} />
              </Box>
              <Text fontSize="xs" color="fg.muted" fontWeight="medium">
                Sample image placeholder
              </Text>
              <Button
                size="xs"
                variant="outline"
                colorPalette="brand"
                loading={generating}
                loadingText="Generating…"
                disabled={generating}
                onClick={() => onGenerateSample(prompt)}
              >
                Generate sample
              </Button>
            </Stack>
          )}
        </AspectRatio>
        {isOutdated && (
          <Badge
            position="absolute"
            top={2}
            right={2}
            colorPalette="orange"
            variant="solid"
            size="sm"
          >
            Outdated (v{prompt.samplePromptVersion})
          </Badge>
        )}
      </Box>

      <Card.Body gap={2} flex="1" p={4}>
        <HStack justify="space-between" align="start" gap={2}>
          <Text fontWeight="semibold" fontSize="sm" lineClamp={1} minW={0}>
            {prompt.label}
          </Text>
          <Badge colorPalette="brand" variant="subtle" size="sm" flexShrink={0}>
            v{prompt.version}
          </Badge>
        </HStack>
        {prompt.tag && (
          <Badge colorPalette="gray" variant="outline" size="xs" alignSelf="flex-start">
            {prompt.tag}
          </Badge>
        )}
        <Text color="fg.muted" fontSize="sm" lineClamp={3}>
          {prompt.prompt}
        </Text>
      </Card.Body>

      <Card.Footer justifyContent="space-between" alignItems="center" gap={2} px={4} pt={0} pb={4}>
        <Text fontSize="xs" color="fg.muted" fontFamily="mono" lineClamp={1} minW={0}>
          {modelLabel ? `${modelLabel}${prompt.sampleCostUsd !== null ? ` · ${formatPerImage(prompt.sampleCostUsd)}` : ''}` : 'No preview'}
        </Text>
        <HStack gap={2} flexShrink={0}>
          {prompt.sampleImageUrl && (
            <Button
              size="xs"
              variant="ghost"
              colorPalette="brand"
              loading={generating}
              loadingText="Generating…"
              disabled={generating}
              aria-label={`Regenerate sample for ${prompt.label}`}
              onClick={() => onGenerateSample(prompt)}
            >
              Regenerate
            </Button>
          )}
          <Button
            size="xs"
            variant="outline"
            colorPalette="brand"
            aria-label={`Edit prompt ${prompt.label}`}
            onClick={() => onEdit(prompt)}
          >
            Edit
          </Button>
        </HStack>
      </Card.Footer>
    </Card.Root>
  )
}
