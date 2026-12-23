/**
 * Blind A/B rating, controlled by the App shell session (queue/index/votes
 * live in useEvalSession). Model identities stay hidden until a vote is
 * cast; votes stay changeable until Next.
 */

import { useEffect, useRef, useState } from 'react'
import {
  Badge,
  Box,
  Card,
  Grid,
  Heading,
  HStack,
  Image,
  Kbd,
  Progress,
  Stack,
  Text,
} from '@chakra-ui/react'

import EvalCompletion from '../components/EvalCompletion'
import PairImageCard from '../components/PairImageCard'
import ReasonChips from '../components/ReasonChips'
import VoteControls from '../components/VoteControls'
import { Button } from '../components/ui/button'
import {
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from '../components/ui/dialog'
import { EmptyState } from '../components/ui/empty-state'
import {
  EVAL_REASONS_BY_VOTE,
  VOTE_LABELS,
  mockImageUrl,
  type EvalPair,
} from '../mock/data'
import type { Vote, VoteRecord } from '../types'

interface Props {
  queue: EvalPair[]
  index: number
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
  const [zoomImageSeed, setZoomSeed] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')

  // Focus management: new pair → heading; first vote → Next button (N3).
  useEffect(() => {
    if (prevIndex.current !== index) {
      prevIndex.current = index
      headingRef.current?.focus({ preventScroll: true })
      setAnnouncement(`Pair ${index + 1} of ${total}`)
    }
  }, [index, total])

  useEffect(() => {
    if (vote && prevVote.current !== vote) {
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

  // Keyboard shortcuts, scoped to avoid collisions (N2): ignored while
  // typing, with modifier chords, behind the zoom dialog, and Enter/arrows
  // on focused buttons. Digits 1-6 toggle the branched reason chips (F35).
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (zoomImageSeed !== null) return
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (target?.isContentEditable) return
      const key = e.key.toLowerCase()
      if (target?.tagName === 'BUTTON' && (key === 'enter' || key.startsWith('arrow'))) return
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
  }, [index, total, vote, zoomImageSeed, props])

  if (complete) {
    const counts = (Object.keys(VOTE_LABELS) as Vote[]).reduce(
      (acc, v) => ({ ...acc, [v]: Object.values(votes).filter((r) => r.vote === v).length }),
      {} as Record<Vote, number>,
    )
    return (
      <Stack gap={6}>
        <Box>
          <Heading as="h1" size="2xl" tabIndex={-1} ref={headingRef} _focus={{ outline: 'none' }}>
            Blind eval
          </Heading>
        </Box>
        <EvalCompletion total={total} counts={counts} frozenVotes={decidedCount} onRestart={props.onRestart} />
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

  return (
    <Stack gap={6}>
      <Box>
        <Heading as="h1" size="2xl" tabIndex={-1} ref={headingRef} _focus={{ outline: 'none' }}>
          Blind eval
        </Heading>
        <Text color="fg.muted">
          Same prompt, same size: model names hidden until you vote. Keys: <Kbd>A</Kbd> <Kbd>B</Kbd>{' '}
          <Kbd>T</Kbd> tie · <Kbd>X</Kbd> both bad · <Kbd>S</Kbd> skip · <Kbd>←</Kbd> back ·{' '}
          <Kbd>1</Kbd>–<Kbd>6</Kbd> reasons · <Kbd>Enter</Kbd> next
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
                <PairImageCard
                  key={side.key}
                  sideKey={side.key}
                  side={side}
                  prompt={pair.prompt}
                  aspect={pair.aspect}
                  imgHeight={imgHeight}
                  voted={vote === side.key}
                  onZoom={setZoomSeed}
                />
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
                <ReasonChips
                  vote={vote}
                  reasons={reasons}
                  note={note}
                  onToggleReason={props.onToggleReason}
                  onNoteChange={props.onNoteChange}
                />
              </Stack>
            )}

            <VoteControls
              vote={vote}
              index={index}
              total={total}
              nextRef={nextButtonRef}
              onVote={props.onVote}
              onUndo={handleUndo}
              onSkip={props.onSkip}
              onBack={() => props.onSetIndex(index - 1)}
              onNext={() => props.onSetIndex(index + 1)}
            />
          </Stack>
        </Card.Body>
      </Card.Root>

      <DialogRoot open={zoomImageSeed !== null} onOpenChange={(e) => !e.open && setZoomSeed(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pair image {zoomImageSeed === pair.a.imageSeed ? 'A' : 'B'} (mock placeholder)</DialogTitle>
          </DialogHeader>
          <DialogBody>
            {zoomImageSeed && (
              <Image
                src={mockImageUrl(zoomImageSeed, 1200, aspectHeight(pair.aspect, 1200))}
                alt={`Zoomed Image ${zoomImageSeed === pair.a.imageSeed ? 'A' : 'B'} placeholder for: ${pair.prompt.slice(0, 80)}`}
                width="100%"
                rounded="lg"
              />
            )}
            <Text color="fg.muted" fontSize="sm" mt={3}>
              Mock placeholder: real generations open at native resolution here.
            </Text>
          </DialogBody>
          <DialogCloseTrigger />
        </DialogContent>
      </DialogRoot>
    </Stack>
  )
}
