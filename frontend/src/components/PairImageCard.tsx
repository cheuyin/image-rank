/** One side of a blind pair: stored generation image, click to zoom, post-vote provenance. */

import { Box, GridItem, Image, Stack, Text } from '@chakra-ui/react'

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
        <Box
          as="button"
          display="block"
          width="100%"
          padding={0}
          bg="bg.subtle"
          rounded="md"
          overflow="hidden"
          borderWidth="1px"
          borderColor="border.subtle"
          outline={voted ? '3px solid' : undefined}
          outlineColor={{ base: '#09090b', _dark: '#fafafa' }}
          cursor="zoom-in"
          aria-label={`Inspect ${sideKey}`}
          _focusVisible={{
            outline: '2px solid',
            outlineColor: { base: '#09090b', _dark: '#fafafa' },
            outlineOffset: '2px',
          }}
          onClick={() => onZoom(side.imageUrl)}
        >
          <Image
            src={side.imageUrl}
            alt={`${sideKey}: ${aspect} generation (${side.dimensions} at ${side.resolution}) for prompt "${prompt.slice(0, 60)}…"`}
            width="100%"
            height={{ base: 'auto', md: 'min(62dvh, 620px)' }}
            objectFit="contain"
          />
        </Box>
        <Text fontSize="sm" fontWeight="medium">
          {sideKey}
        </Text>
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
