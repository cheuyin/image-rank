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
  /** This side is the user's pick (outlined). */
  voted: boolean
  /** Any vote cast: both sides reveal provenance, not just the winner. */
  revealed: boolean
  onZoom: (imageUrl: string) => void
}

export default function PairImageCard({ sideKey, side, prompt, aspect, voted, revealed, onZoom }: Props) {
  const showProvenance = revealed && side.model !== ''
  return (
    <GridItem>
      <Stack gap={2}>
        <Image
          src={side.imageUrl}
          alt={`Image ${sideKey}: ${aspect} generation (${side.dimensions} at ${side.resolution}) for prompt "${prompt.slice(0, 60)}…"`}
          width="100%"
          height={{ base: 'auto', md: '420px' }}
          objectFit="contain"
          bg="bg.subtle"
          rounded="md"
          borderWidth="1px"
          borderColor="border.subtle"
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
        {showProvenance && (
          <Text fontSize="xs" color="fg.muted" fontFamily="mono">
            {side.model} · {side.provider} · {side.dimensions} ({side.resolution}) · run {side.runId} ·{' '}
            {formatPerImage(side.costUsd)}
          </Text>
        )}
      </Stack>
    </GridItem>
  )
}
