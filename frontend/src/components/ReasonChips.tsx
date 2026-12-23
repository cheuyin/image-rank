/** Optional post-vote reason chips (branched by vote type) + free-text note. */

import { Box, HStack, Input, Text } from '@chakra-ui/react'

import { Button } from './ui/button'
import { EVAL_REASONS_BY_VOTE } from '../mock/data'
import type { Vote } from '../types'

interface Props {
  vote: Vote
  reasons: string[]
  note: string
  onToggleReason: (id: string) => void
  onNoteChange: (note: string) => void
}

export default function ReasonChips({ vote, reasons, note, onToggleReason, onNoteChange }: Props) {
  return (
    <>
      <Box>
        <Text fontSize="sm" fontWeight="medium" mb={2}>
          Why? <Text as="span" color="fg.muted">(optional: tap any that apply, keys 1–6)</Text>
        </Text>
        <HStack gap={2} flexWrap="wrap">
          {EVAL_REASONS_BY_VOTE[vote].map((option, i) => {
            const selected = reasons.includes(option.id)
            return (
              <Button
                key={option.id}
                size="sm"
                rounded="full"
                variant={selected ? 'solid' : 'outline'}
                colorPalette="brand"
                bg={selected ? 'primarySolid' : undefined}
                color={selected ? 'white' : undefined}
                aria-pressed={selected}
                onClick={() => onToggleReason(option.id)}
              >
                {i + 1}. {option.label}
              </Button>
            )
          })}
        </HStack>
      </Box>
      <Input
        aria-label="Optional note for this pair"
        placeholder="Optional note…"
        value={note}
        onChange={(e) => onNoteChange(e.target.value)}
      />
    </>
  )
}
