/** One side of a blind pair: stored generation image, zoom, post-vote provenance. */

import { GridItem, HStack, Image, Stack, Text } from '@chakra-ui/react'

import { Button } from './ui/button'
import type { PairSide } from '../types'
import { formatPerImage } from '../utils/format'

interface Props {
  sideKey: 'A' | 'B'
  side: PairSide
  prompt: string
  aspect: string
  voted: boolean
  onZoom: (imageUrl: string) => void
}

export default function PairImageCard({ sideKey, side, prompt, aspect, voted, onZoom }: Props) {
  const revealed = voted && side.model !== ''
  return (
    <GridItem>
      <Stack gap={2}>
        <Image
          src={side.imageUrl}
          alt={`Image ${sideKey}: ${aspect} generation (${side.dimensions} at ${side.resolution}) for prompt "${prompt.slice(0, 60)}…"`}
          width="100%"
          height={{ base: '320px', md: '560px' }}
          objectFit="contain"
          bg="bg.subtle"
          rounded="lg"
          outline={voted ? '3px solid' : undefined}
          outlineColor="brand.400"
          cursor="zoom-in"
          onClick={() => onZoom(side.imageUrl)}
        />
        <HStack justify="space-between">
          <Text fontSize="sm" fontWeight="medium">
            Image {sideKey}
          </Text>
          <Button size="xs" variant="ghost" aria-label={`Zoom image ${sideKey}`} onClick={() => onZoom(side.imageUrl)}>
            Zoom
          </Button>
        </HStack>
        {revealed && (
          <Text fontSize="xs" color="fg.muted" fontFamily="mono">
            {side.model} · {side.provider} · {side.dimensions} ({side.resolution}) · run {side.runId} ·{' '}
            {formatPerImage(side.costUsd)}
          </Text>
        )}
      </Stack>
    </GridItem>
  )
}
