/**
 * Blind A/B rating, controlled by the App shell session (queue/index/votes
 * live in useEvalSession). Model identities stay hidden until a vote is
 * cast; votes stay changeable until Next.
 */

import { useEffect, useRef, useState } from 'react'
import { Badge, Box, Card, Grid, Heading, HStack, Kbd, Progress, Stack, Text } from '@chakra-ui/react'

import EvalCompletion from '../components/EvalCompletion'
import PairImageCard from '../components/PairImageCard'
import PairZoomDialog from '../components/PairZoomDialog'
import ReasonChips from '../components/ReasonChips'
import VoteControls from '../components/VoteControls'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { EVAL_REASONS_BY_VOTE, VOTE_LABELS } from '../mock/data'
import type { EvalPair, Vote, VoteRecord } from '../types'

interface Props {
  queue: EvalPair[]
  index: number
  votes: Record<string, VoteRecord>
  loading: boolean
  loadError: string | null
  exhausted: boolean
  onSetIndex: (index: number) => void
  onVote: (vote: Vote) => void
  onClearVote: () => void
  onToggleReason: (id: string) => void
  onNoteChange: (note: string) => void
  onSkip: () => void
  onRestart: () => void
}

export default function BlindEvalView(props: Props) {
  const { queue, index, votes } = props

  // Entering the view pulls whatever pairs runs have produced since the
  // shell session loaded (generation completes in the same SPA session).
  const { onRestart } = props
  useEffect(() => {
    onRestart()
  }, [onRestart])
  const pair = queue[index]
  const record = pair ? votes[pair.id] : undefined
  const vote = record?.vote ?? null
  const reasons = record?.reasons ?? []
  const note = record?.note ?? ''

  const decidedCount = Object.keys(votes).length
  const total = queue.length
  const drained = total > 0 && decidedCount >= total
  const complete = drained && props.exhausted
  const progress = total > 0 ? Math.min(100, (decidedCount / total) * 100) : 0

  const headingRef = useRef<HTMLHeadingElement>(null)
  const nextButtonRef = useRef<HTMLButtonElement>(null)
  const prevIndex = useRef(index)
  const prevVote = useRef<Vote | null>(null)
  const [zoom, setZoom] = useState<{ url: string; label: 'A' | 'B' } | null>(null)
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
      if (zoom !== null) return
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
  }, [index, total, vote, zoom, props])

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
        <EvalCompletion total={total} counts={counts} onRestart={props.onRestart} />
      </Stack>
    )
  }

  if (drained) {
    return (
      <Stack gap={6}>
        <Heading as="h1" size="2xl" tabIndex={-1}>Blind eval</Heading>
        <Text color="fg.muted">Queue cleared — looking for more pairs…</Text>
      </Stack>
    )
  }

  if (!pair) {
    return (
      <Stack gap={6}>
        <Heading as="h1" size="2xl" tabIndex={-1}>Blind eval</Heading>
        {props.loading ? (
          <Text color="fg.muted">Loading open pairs…</Text>
        ) : props.loadError ? (
          <EmptyState
            title="Couldn't load pairs"
            description={`The backend did not answer: ${props.loadError}`}
          >
            <Button size="sm" variant="outline" colorPalette="brand" onClick={props.onRestart}>
              Reload pairs
            </Button>
          </EmptyState>
        ) : !props.exhausted ? (
          <Text color="fg.muted">Looking for more pairs…</Text>
        ) : (
          <EmptyState
            title="No open pairs"
            description="Generate images from at least two models and pairs will appear here automatically."
          >
            <Button size="sm" variant="outline" colorPalette="brand" onClick={props.onRestart}>
              Reload pairs
            </Button>
          </EmptyState>
        )}
      </Stack>
    )
  }

  const sides = [
    { key: 'A' as const, ...pair.a },
    { key: 'B' as const, ...pair.b },
  ]
  const revealed = pair.a.model !== ''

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
                  voted={vote === side.key}
                  onZoom={(url) => setZoom({ url, label: side.key })}
                />
              ))}
            </Grid>
            <Text fontSize="xs" color="fg.muted">
              Both images are the recorded generations for this prompt, shown at the same size. Model,
              provider, and cost are revealed only after a vote is saved.
            </Text>

            {vote && (
              <Stack gap={3}>
                <Box bg="bg.subtle" borderWidth="1px" borderColor="border.subtle" rounded="lg" p={4}>
                  <Text fontWeight="semibold">Vote recorded: {VOTE_LABELS[vote]}</Text>
                  <Text color="fg.muted" fontSize="sm">
                    {revealed ? (
                      <>
                        Left was <strong>{pair.a.model}</strong>, right was <strong>{pair.b.model}</strong>. You
                        can change the vote below any time before Next.
                      </>
                    ) : (
                      'Saving your vote…'
                    )}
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

      <PairZoomDialog zoom={zoom} prompt={pair.prompt} onClose={() => setZoom(null)} />
    </Stack>
  )
}
