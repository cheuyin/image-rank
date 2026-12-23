import { useState } from 'react'
import {
  Badge,
  Box,
  Card,
  Grid,
  GridItem,
  Heading,
  HStack,
  Image,
  Progress,
  Stack,
  Text,
} from '@chakra-ui/react'

import { Button } from '../components/ui/button'
import { EVAL_PAIRS, EVAL_REASON_OPTIONS, mockImageUrl } from '../mock/data'

type Vote = 'A' | 'B' | 'tie' | 'both-bad'

export default function BlindEvalView() {
  const [pairIndex, setPairIndex] = useState(0)
  const [vote, setVote] = useState<Vote | null>(null)
  const [reasons, setReasons] = useState<string[]>([])

  const pair = EVAL_PAIRS[pairIndex % EVAL_PAIRS.length]
  const progress = ((pairIndex + 1) / EVAL_PAIRS.length) * 100

  function toggleReason(id: string) {
    setReasons((prev) => (prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]))
  }

  function nextPair() {
    setPairIndex((i) => i + 1)
    setVote(null)
    setReasons([])
  }

  const sides = [
    { key: 'A' as const, ...pair.a },
    { key: 'B' as const, ...pair.b },
  ]

  return (
    <Stack gap={6}>
      <Box>
        <Heading size="2xl">Blind eval</Heading>
        <Text color="fg.muted">
          Same prompt, same size — model names hidden until you vote. Left/right order is randomised in the real rig.
        </Text>
      </Box>

      <Card.Root>
        <Card.Header>
          <HStack justify="space-between" flexWrap="wrap" gap={2}>
            <Badge colorPalette="teal" variant="subtle">{pair.category}</Badge>
            <Text color="fg.muted" fontSize="sm">
              Pair {(pairIndex % EVAL_PAIRS.length) + 1} of {EVAL_PAIRS.length} · round {Math.floor(pairIndex / EVAL_PAIRS.length) + 1}
            </Text>
          </HStack>
          <Progress.Root value={progress} colorPalette="teal" size="sm" mt={3} aria-label="Eval progress">
            <Progress.Track>
              <Progress.Range />
            </Progress.Track>
          </Progress.Root>
          <Text mt={3} fontStyle="italic">“{pair.prompt}”</Text>
        </Card.Header>

        <Card.Body>
          <Stack gap={6}>
            <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap={4}>
              {sides.map((side) => (
                <GridItem key={side.key}>
                  <Box position="relative">
                    <Image
                      src={mockImageUrl(side.seed)}
                      alt={`Candidate ${side.key} for prompt: ${pair.prompt.slice(0, 60)}`}
                      width="100%"
                      aspectRatio="16/10"
                      objectFit="cover"
                      rounded="lg"
                      outline={vote === side.key ? '3px solid' : undefined}
                      outlineColor="teal.400"
                    />
                    <Badge
                      position="absolute"
                      top={3}
                      left={3}
                      colorPalette="teal"
                      size="lg"
                      aria-label={`Image ${side.key}`}
                    >
                      {side.key}
                    </Badge>
                    {vote && (
                      <Badge position="absolute" bottom={3} left={3} colorPalette="purple" variant="solid">
                        {side.model}
                      </Badge>
                    )}
                  </Box>
                </GridItem>
              ))}
            </Grid>

            {vote ? (
              <Stack gap={3}>
                <Box bg="bg.subtle" borderWidth="1px" borderColor="border.subtle" rounded="lg" p={4}>
                  <Text fontWeight="semibold">Vote recorded: {vote}</Text>
                  <Text color="fg.muted" fontSize="sm">
                    Left was <strong>{pair.a.model}</strong>, right was <strong>{pair.b.model}</strong>.
                    {reasons.length > 0 &&
                      ` Reasons: ${reasons
                        .map((id) => EVAL_REASON_OPTIONS.find((o) => o.id === id)?.label ?? id)
                        .join(', ')}.`}
                  </Text>
                </Box>
                <Box>
                  <Text fontSize="sm" fontWeight="medium" mb={2}>
                    Why? <Text as="span" color="fg.muted">(optional — tap any that apply)</Text>
                  </Text>
                  <HStack gap={2} flexWrap="wrap">
                    {EVAL_REASON_OPTIONS.map((option) => {
                      const selected = reasons.includes(option.id)
                      return (
                        <Button
                          key={option.id}
                          size="sm"
                          rounded="full"
                          variant={selected ? 'solid' : 'outline'}
                          colorPalette="teal"
                          aria-pressed={selected}
                          onClick={() => toggleReason(option.id)}
                        >
                          {option.label}
                        </Button>
                      )
                    })}
                  </HStack>
                </Box>
                <Button colorPalette="teal" size="lg" onClick={nextPair}>
                  Next pair
                </Button>
              </Stack>
            ) : (
              <HStack gap={3} flexWrap="wrap">
                <Button colorPalette="teal" size="lg" flex="1" onClick={() => setVote('A')}>
                  Prefer A
                </Button>
                <Button variant="outline" size="lg" onClick={() => setVote('tie')}>
                  Tie
                </Button>
                <Button colorPalette="teal" size="lg" flex="1" onClick={() => setVote('B')}>
                  Prefer B
                </Button>
                <Button variant="outline" colorPalette="red" size="lg" onClick={() => setVote('both-bad')}>
                  Both bad
                </Button>
              </HStack>
            )}
          </Stack>
        </Card.Body>
      </Card.Root>
    </Stack>
  )
}
