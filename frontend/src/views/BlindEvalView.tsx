/**
 * Blind A/B rating, controlled by the App shell session (queue/index/votes
 * live there so navigation never loses progress). Model identities stay
 * hidden until a vote is cast; votes stay changeable until Next.
 */

import { useEffect, useRef, useState } from 'react'
import {
  Badge,
  Box,
  Card,
  Grid,
  GridItem,
  Heading,
  HStack,
  Image,
  Input,
  Kbd,
  Progress,
  Stack,
  Text,
} from '@chakra-ui/react'

import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import {
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from '../components/ui/dialog'
import {
  EVAL_REASONS_BY_VOTE,
  VOTE_LABELS,
  mockImageUrl,
  type EvalPair,
} from '../mock/data'
import type { Vote, VoteRecord } from '../types'
import { formatPerImage } from '../utils/format'

interface Props {
  queue: EvalPair[]
  index: number
  /** Keyed by stable pair ID — survives queue reordering (N1). */
  votes: Record<string, VoteRecord>
  onSetIndex: (index: number) => void
  onVote: (vote: Vote) => void
  onClearVote: () => void
  onToggleReason: (id: string) => void
  onNoteChange: (note: string) => void
  onSkip: () => void
  onRestart: () => void
}

function aspectHeight(aspect: string, width = 800): number {
  const [w, h] = aspect.split(':').map(Number)
  return Math.round((width * (h || 1)) / (w || 1))
}

export default function BlindEvalView(props: Props) {
  const { queue, index, votes } = props
  const pair = queue[index]
  const record = pair ? votes[pair.id] : undefined
  const vote = record?.vote ?? null
  const reasons = record?.reasons ?? []
  const note = record?.note ?? ''

  const decidedCount = Object.keys(votes).length
  const total = queue.length
  const complete = total > 0 && decidedCount >= total
  const progress = total > 0 ? Math.min(100, (decidedCount / total) * 100) : 0

  const headingRef = useRef<HTMLHeadingElement>(null)
  const nextButtonRef = useRef<HTMLButtonElement>(null)
  const prevIndex = useRef(index)
  const prevVote = useRef<Vote | null>(null)
  const [zoomSeed, setZoomSeed] = useState<string | null>(null)
  const [confirmRestart, setConfirmRestart] = useState(false)
  const [announcement, setAnnouncement] = useState('')

  // Focus management: new pair → heading; vote cast → Next button (F42).
  useEffect(() => {
    if (prevIndex.current !== index) {
      prevIndex.current = index
      headingRef.current?.focus({ preventScroll: true })
      setAnnouncement(`Pair ${index + 1} of ${total}`)
    }
  }, [index, total])

  useEffect(() => {
    if (vote && prevVote.current !== vote) {
      // Focus Next only on the FIRST vote; corrections announce without stealing focus (N3).
      if (prevVote.current === null) {
        nextButtonRef.current?.focus({ preventScroll: true })
      }
      setAnnouncement(`Vote recorded: ${VOTE_LABELS[vote]}`)
    }
    prevVote.current = vote
  }, [vote])

  function handleUndo() {
    props.onClearVote()
    headingRef.current?.focus({ preventScroll: true })
    setAnnouncement('Vote cleared')
  }

  // Keyboard shortcuts for the rating loop; scoped to avoid collisions (N2):
  // ignored while typing, with modifier chords, behind the zoom dialog, and
  // Enter/arrows on focused buttons (native activation wins there).
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (zoomSeed !== null) return
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (target?.isContentEditable) return
      const key = e.key.toLowerCase()
      const onButton = target?.tagName === 'BUTTON'
      if (onButton && (key === 'enter' || key.startsWith('arrow'))) return
      if (key === 'a') props.onVote('A')
      else if (key === 'b') props.onVote('B')
      else if (key === 't') props.onVote('tie')
      else if (key === 'x') props.onVote('both-bad')
      else if (key === 's') props.onSkip()
      else if (key === 'arrowleft' && index > 0) props.onSetIndex(index - 1)
      else if (key === 'enter' && vote && index < total - 1) props.onSetIndex(index + 1)
      else if (vote && /^[1-6]$/.test(key)) {
        const option = EVAL_REASONS_BY_VOTE[vote][Number(key) - 1]
        if (option) props.onToggleReason(option.id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [index, total, vote, zoomSeed, props])

  if (complete) {
    const counts = (['A', 'B', 'tie', 'both-bad'] as Vote[]).map((v) => ({
      label: VOTE_LABELS[v],
      n: Object.values(votes).filter((r) => r.vote === v).length,
    }))
    return (
      <Stack gap={6}>
        <Box>
          <Heading as="h1" size="2xl" tabIndex={-1} ref={headingRef} _focus={{ outline: 'none' }}>
            Blind eval
          </Heading>
        </Box>
        <Card.Root>
          <Card.Body>
            <Stack gap={3}>
              <Heading size="lg">Session complete</Heading>
              <Text color="fg.muted">
                All {total} pairs decided (mock session — votes persist in this browser only).
              </Text>
              <HStack gap={2} flexWrap="wrap">
                {counts.map((c) => (
                  <Badge key={c.label} colorPalette="brand" variant="subtle">
                    {c.label}: {c.n}
                  </Badge>
                ))}
              </HStack>
              {confirmRestart ? (
                <HStack gap={2} flexWrap="wrap">
                  <Button bg="primarySolid" color="white" colorPalette="red" size="lg" width="fit-content" onClick={props.onRestart}>
                    Confirm restart — clears all votes
                  </Button>
                  <Button variant="outline" size="lg" onClick={() => setConfirmRestart(false)}>
                    Keep session
                  </Button>
                </HStack>
              ) : (
                <Button bg="primarySolid" color="white" size="lg" width="fit-content" onClick={() => setConfirmRestart(true)}>
                  Start a new session
                </Button>
              )}
            </Stack>
          </Card.Body>
        </Card.Root>
      </Stack>
    )
  }

  if (!pair) {
    return (
      <Stack gap={6}>
        <Heading as="h1" size="2xl" tabIndex={-1}>Blind eval</Heading>
        <EmptyState
          title="No pairs in queue"
          description="Generate images and send them to blind eval, or restart the mock session."
        >
          <Button size="sm" bg="primarySolid" color="white" colorPalette="brand" onClick={props.onRestart}>
            Restart mock session
          </Button>
        </EmptyState>
      </Stack>
    )
  }

  const sides = [
    { key: 'A' as const, ...pair.a },
    { key: 'B' as const, ...pair.b },
  ]
  const imgHeight = aspectHeight(pair.aspect)
  const reasonOptions = vote ? EVAL_REASONS_BY_VOTE[vote] : []

  return (
    <Stack gap={6}>
      <Box>
        <Heading
          as="h1"
          size="2xl"
          tabIndex={-1}
          ref={headingRef}
          _focus={{ outline: 'none' }}
        >
          Blind eval
        </Heading>
        <Text color="fg.muted">
          Same prompt, same size — model names hidden until you vote. Keys: <Kbd>A</Kbd> <Kbd>B</Kbd>{' '}
          <Kbd>T</Kbd> tie · <Kbd>X</Kbd> both bad · <Kbd>S</Kbd> skip · <Kbd>←</Kbd> back ·{' '}
          <Kbd>Enter</Kbd> next
        </Text>
      </Box>
      <Text srOnly aria-live="polite">
        {announcement}
      </Text>

      <Card.Root>
        <Card.Header>
          <HStack justify="space-between" flexWrap="wrap" gap={2}>
            <Badge colorPalette="brand" variant="subtle">{pair.category}</Badge>
            <Text color="fg.muted" fontSize="sm">
              Pair {index + 1} of {total} · {decidedCount} decided
            </Text>
          </HStack>
          <Progress.Root value={progress} colorPalette="brand" size="sm" mt={3} aria-label="Eval progress">
            <Progress.Track>
              <Progress.Range />
            </Progress.Track>
          </Progress.Root>
          <Text mt={3} fontStyle="italic">“{pair.prompt}”</Text>
        </Card.Header>

        <Card.Body>
          <Stack gap={5}>
            <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap={4}>
              {sides.map((side) => (
                <GridItem key={side.key}>
                  <Stack gap={2}>
                    <Image
                      src={mockImageUrl(side.seed, 800, imgHeight)}
                      alt={`Image ${side.key}: ${pair.aspect} mock placeholder generation (${side.dimensions} at ${side.resolution}, seed ${side.seed}) for prompt "${pair.prompt.slice(0, 60)}…"`}
                      width="100%"
                      aspectRatio={pair.aspect.replace(':', '/')}
                      objectFit="cover"
                      rounded="lg"
                      outline={vote === side.key ? '3px solid' : undefined}
                      outlineColor="brand.400"
                      cursor="zoom-in"
                      onClick={() => setZoomSeed(side.seed)}
                    />
                    <HStack justify="space-between">
                      <Text fontSize="sm" fontWeight="medium">
                        Image {side.key}
                      </Text>
                      <Button
                        size="xs"
                        variant="ghost"
                        aria-label={`Zoom image ${side.key}`}
                        onClick={() => setZoomSeed(side.seed)}
                      >
                        Zoom
                      </Button>
                    </HStack>
                    {vote && (
                      <Text fontSize="xs" color="fg.muted" fontFamily="mono">
                        {side.model} · {side.provider} · endpoint pinned (mock) · {side.dimensions} (
                        {side.resolution}) · seed {side.seed} · {side.runId} · {formatPerImage(side.costUsd)}{' '}
                        (mock)
                      </Text>
                    )}
                  </Stack>
                </GridItem>
              ))}
            </Grid>
            <Text fontSize="xs" color="fg.muted">
              Mock placeholders: both images are stand-ins. In the real rig each carries its recorded
              generation caption and provenance; alt text alone can never convey the visual judgement.
            </Text>

            {vote && (
              <Stack gap={3}>
                <Box bg="bg.subtle" borderWidth="1px" borderColor="border.subtle" rounded="lg" p={4}>
                  <Text fontWeight="semibold">Vote recorded: {VOTE_LABELS[vote]}</Text>
                  <Text color="fg.muted" fontSize="sm">
                    Left was <strong>{pair.a.model}</strong>, right was <strong>{pair.b.model}</strong>. You can
                    change the vote below any time before Next.
                  </Text>
                </Box>
                <Box>
                  <Text fontSize="sm" fontWeight="medium" mb={2}>
                    Why? <Text as="span" color="fg.muted">(optional — tap any that apply)</Text>
                  </Text>
                  <HStack gap={2} flexWrap="wrap">
                    {reasonOptions.map((option, i) => {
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
                          onClick={() => props.onToggleReason(option.id)}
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
                  onChange={(e) => props.onNoteChange(e.target.value)}
                />
              </Stack>
            )}

            <Stack gap={2}>
              <HStack gap={3} flexWrap="wrap">
                <Button
                  variant="ghost"
                  aria-label="Previous pair"
                  disabled={index === 0}
                  onClick={() => props.onSetIndex(index - 1)}
                >
                  ← Back
                </Button>
                <Button
                  flex="1"
                  size="lg"
                  bg={vote === 'A' ? 'primarySolid' : undefined}
                  color={vote === 'A' ? 'white' : undefined}
                  variant={vote === 'A' ? 'solid' : 'outline'}
                  colorPalette="brand"
                  aria-pressed={vote === 'A'}
                  onClick={() => props.onVote('A')}
                >
                  Prefer A <Kbd>A</Kbd>
                </Button>
                <Button
                  flex="1"
                  size="lg"
                  bg={vote === 'B' ? 'primarySolid' : undefined}
                  color={vote === 'B' ? 'white' : undefined}
                  variant={vote === 'B' ? 'solid' : 'outline'}
                  colorPalette="brand"
                  aria-pressed={vote === 'B'}
                  onClick={() => props.onVote('B')}
                >
                  Prefer B <Kbd>B</Kbd>
                </Button>
              </HStack>
              <HStack gap={3} flexWrap="wrap">
                <Button
                  variant={vote === 'tie' ? 'solid' : 'outline'}
                  colorPalette="brand"
                  aria-pressed={vote === 'tie'}
                  onClick={() => props.onVote('tie')}
                >
                  Tie <Kbd>T</Kbd>
                </Button>
                <Button
                  variant={vote === 'both-bad' ? 'solid' : 'outline'}
                  colorPalette="red"
                  aria-pressed={vote === 'both-bad'}
                  onClick={() => props.onVote('both-bad')}
                >
                  Both bad <Kbd>X</Kbd>
                </Button>
                <Button variant="ghost" onClick={props.onSkip}>
                  Skip <Kbd>S</Kbd>
                </Button>
                {vote && (
                  <>
                    <Button variant="ghost" colorPalette="red" onClick={handleUndo}>
                      Undo vote
                    </Button>
                    <Button
                      ref={nextButtonRef}
                      bg="primarySolid"
                      color="white"
                      colorPalette="brand"
                      size="lg"
                      flex="1"
                      disabled={index >= total - 1}
                      onClick={() => props.onSetIndex(index + 1)}
                    >
                      Next pair <Kbd>Enter</Kbd>
                    </Button>
                  </>
                )}
              </HStack>
            </Stack>
          </Stack>
        </Card.Body>
      </Card.Root>

      <DialogRoot open={zoomSeed !== null} onOpenChange={(e) => !e.open && setZoomSeed(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pair image {zoomSeed === pair.a.seed ? 'A' : 'B'} (mock placeholder)</DialogTitle>
          </DialogHeader>
          <DialogBody>
            {zoomSeed && (
              <Image
                src={mockImageUrl(zoomSeed, 1200, aspectHeight(pair.aspect, 1200))}
                alt={`Zoomed Image ${zoomSeed === pair.a.seed ? 'A' : 'B'} placeholder for: ${pair.prompt.slice(0, 80)}`}
                width="100%"
                rounded="lg"
              />
            )}
            <Text color="fg.muted" fontSize="sm" mt={3}>
              Mock placeholder — real generations open at native resolution here.
            </Text>
          </DialogBody>
          <DialogCloseTrigger />
        </DialogContent>
      </DialogRoot>
    </Stack>
  )
}
