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
import { Slider } from '../components/ui/slider'
import { EVAL_PAIRS, mockImageUrl } from '../mock/data'

type Vote = 'A' | 'B' | 'tie' | 'both-bad'

const RUBRIC_MARKS = [1, 2, 3, 4, 5].map((v) => ({ value: v, label: String(v) }))

export default function BlindEvalView() {
  const [pairIndex, setPairIndex] = useState(0)
  const [vote, setVote] = useState<Vote | null>(null)
  const [adherence, setAdherence] = useState(4)
  const [aesthetics, setAesthetics] = useState(3)
  const [artifacts, setArtifacts] = useState(2)

  const pair = EVAL_PAIRS[pairIndex % EVAL_PAIRS.length]
  const progress = ((pairIndex + 1) / EVAL_PAIRS.length) * 100

  function nextPair() {
    setPairIndex((i) => i + 1)
    setVote(null)
    setAdherence(4)
    setAesthetics(3)
    setArtifacts(2)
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

            <Stack gap={3}>
              <Slider label="Prompt adherence" marks={RUBRIC_MARKS} showValue min={1} max={5} step={1} value={[adherence]} onValueChange={(e) => setAdherence(e.value[0])} />
              <Slider label="Aesthetics" marks={RUBRIC_MARKS} showValue min={1} max={5} step={1} value={[aesthetics]} onValueChange={(e) => setAesthetics(e.value[0])} />
              <Slider label="Artifacts (5 = clean)" marks={RUBRIC_MARKS} showValue min={1} max={5} step={1} value={[artifacts]} onValueChange={(e) => setArtifacts(e.value[0])} />
            </Stack>

            {vote ? (
              <Stack gap={3}>
                <Box bg="bg.subtle" borderWidth="1px" borderColor="border.subtle" rounded="lg" p={4}>
                  <Text fontWeight="semibold">Vote recorded: {vote}</Text>
                  <Text color="fg.muted" fontSize="sm">
                    Left was <strong>{pair.a.model}</strong>, right was <strong>{pair.b.model}</strong>. Rubric — adherence {adherence}/5, aesthetics {aesthetics}/5, artifacts {artifacts}/5.
                  </Text>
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
