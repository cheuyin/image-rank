/** One frozen generation snapshot: image, provenance list, actions. */

import { useState } from 'react'
import { Badge, Card, HStack, Image, Stack, Text } from '@chakra-ui/react'
import { LuDownload, LuEye, LuTrash2 } from 'react-icons/lu'

import { Button } from './ui/button'
import { IconButton } from '@chakra-ui/react'
import type { MockGeneration } from '../types'
import { formatPerImage } from '../utils/format'

interface Props {
  gen: MockGeneration
  onRate: (gen: MockGeneration) => void
  onDelete: (id: string) => void
}

export default function GenerationCard({ gen, onRate, onDelete }: Props) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  return (
    <Card.Root overflow="hidden">
      <Image
        src={gen.imageUrl}
        alt={`Mock generation from ${gen.modelName}: ${gen.prompt.slice(0, 80)}`}
        width="100%"
        aspectRatio={gen.aspect.replace(':', '/')}
        objectFit="cover"
      />
      <Card.Body>
        <Stack gap={2}>
          <HStack justify="space-between">
            <Text fontWeight="semibold">{gen.modelName}</Text>
            <Text color="fg.muted" fontSize="sm">{formatPerImage(gen.costUsd)}</Text>
          </HStack>
          <Text fontSize="sm" lineClamp={2}>{gen.prompt}</Text>
          <Stack gap={0} fontSize="xs" color="fg.muted" fontFamily="mono">
            <Text>model · {gen.modelId}</Text>
            <Text>provider · {gen.provider} (pinned, mock)</Text>
            <Text>size · {gen.dimensions} ({gen.resolution}, {gen.aspect})</Text>
            <Text>latency · ~{gen.latencySeconds}s (est.)</Text>
            <Text>seed · {gen.seedUsed === null ? 'none sent' : gen.seedUsed}</Text>
          </Stack>
          <HStack gap={2} flexWrap="wrap">
            <Badge colorPalette="brand" variant="subtle">{gen.category}</Badge>
          </HStack>
          <HStack gap={2} flexWrap="wrap">
            <Button
              size="xs"
              variant="outline"
              aria-label={`Open generation from ${gen.modelName} in a new tab`}
              onClick={() => window.open(gen.imageUrl, '_blank', 'noopener')}
            >
              <LuDownload aria-hidden="true" /> Open image
            </Button>
            <Button
              size="xs"
              bg="primarySolid"
              color="white"
              colorPalette="brand"
              aria-label={`Send ${gen.modelName} generation to blind eval`}
              onClick={() => onRate(gen)}
            >
              <LuEye aria-hidden="true" /> Rate blind
            </Button>
            {confirmingDelete ? (
              <Button
                size="xs"
                colorPalette="red"
                variant="solid"
                aria-label={`Confirm delete generation from ${gen.modelName}`}
                onClick={() => onDelete(gen.id)}
              >
                Confirm delete
              </Button>
            ) : (
              <IconButton
                size="xs"
                variant="ghost"
                colorPalette="red"
                aria-label={`Delete generation from ${gen.modelName}`}
                onClick={() => setConfirmingDelete(true)}
              >
                <LuTrash2 aria-hidden="true" />
              </IconButton>
            )}
          </HStack>
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}
