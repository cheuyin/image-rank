/** One side of a blind pair: image, label, zoom, post-vote provenance. */

import { GridItem, HStack, Image, Stack, Text } from '@chakra-ui/react'

import { Button } from './ui/button'
import { mockImageUrl, type PairSide } from '../mock/data'
import { formatPerImage } from '../utils/format'

interface Props {
  sideKey: 'A' | 'B'
  side: PairSide
  prompt: string
  aspect: string
  imgHeight: number
  voted: boolean
  onZoom: (seed: string) => void
}

export default function PairImageCard({ sideKey, side, prompt, aspect, imgHeight, voted, onZoom }: Props) {
  return (
    <GridItem>
      <Stack gap={2}>
        <Image
          src={mockImageUrl(side.seed, 800, imgHeight)}
          alt={`Image ${sideKey}: ${aspect} mock placeholder generation (${side.dimensions} at ${side.resolution}, seed ${side.seed}) for prompt "${prompt.slice(0, 60)}…"`}
          width="100%"
          aspectRatio={aspect.replace(':', '/')}
          objectFit="cover"
          rounded="lg"
          outline={voted ? '3px solid' : undefined}
          outlineColor="brand.400"
          cursor="zoom-in"
          onClick={() => onZoom(side.seed)}
        />
        <HStack justify="space-between">
          <Text fontSize="sm" fontWeight="medium">
            Image {sideKey}
          </Text>
          <Button size="xs" variant="ghost" aria-label={`Zoom image ${sideKey}`} onClick={() => onZoom(side.seed)}>
            Zoom
          </Button>
        </HStack>
        {voted && (
          <Text fontSize="xs" color="fg.muted" fontFamily="mono">
            {side.model} · {side.provider} · endpoint pinned (mock) · {side.dimensions} ({side.resolution}) ·
            seed {side.seed} · {side.runId} · {formatPerImage(side.costUsd)} (mock)
          </Text>
        )}
      </Stack>
    </GridItem>
  )
}
