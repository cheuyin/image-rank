/**
 * Blind A/B rating, controlled by the App shell session (queue/index/votes
 * live in useEvalSession). Model identities stay hidden until a vote is
 * cast; votes lock on reveal so brand bias cannot flip a rating.
 */

import { useEffect, useRef, useState } from 'react'
import { Badge, Box, Button, Group, Progress, SimpleGrid, Stack, Text, Title } from '@mantine/core'

import { EmptyState } from '../components/EmptyState'
import EvalCompletion from '../components/EvalCompletion'
import PairImageCard from '../components/PairImageCard'
import PairZoomDialog from '../components/PairZoomDialog'
import VoteControls from '../components/VoteControls'
import { VOTE_LABELS } from '../mock/data'
import type { EvalPair, Vote, VoteRecord } from '../types'
import classes from './BlindEvalView.module.css'

interface Props {
  queue: EvalPair[]
  index: number
  votes: Record<string, VoteRecord>
  loading: boolean
  loadError: string | null
  exhausted: boolean
  onSetIndex: (index: number) => void
  onVote: (vote: Vote) => void
  onVoid: () => void
  onSkip: () => void
  onRestart: () => void
}

export default function BlindEvalView(props: Props) {
  const { queue, index, votes, onRestart } = props

  useEffect(() => {
    onRestart()
  }, [onRestart])

  const pair = queue[index]
  const record = pair ? votes[pair.id] : undefined
  const vote = record?.vote ?? null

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

  function handleVoid() {
    props.onVoid()
    headingRef.current?.focus({ preventScroll: true })
    setAnnouncement('Pair voided')
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (zoom !== null) return
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (target?.isContentEditable) return
      const key = e.key.toLowerCase()
      if (target?.tagName === 'BUTTON' && (key === 'enter' || key.startsWith('arrow'))) return
      if (key === ' ' && pair) {
        e.preventDefault()
        setZoom({ url: pair.a.imageUrl, label: 'A' })
        return
      }
      if (key === 'enter' && vote && index < total - 1) props.onSetIndex(index + 1)
      else if (vote === null) {
        if (key === 'a') props.onVote('A')
        else if (key === 'b') props.onVote('B')
        else if (key === 't') props.onVote('tie')
        else if (key === 'x') props.onVote('both-bad')
        else if (key === 's') props.onSkip()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [index, total, vote, zoom, pair, props])

  if (complete) {
    const counts = (Object.keys(VOTE_LABELS) as Vote[]).reduce(
      (acc, v) => ({ ...acc, [v]: Object.values(votes).filter((r) => r.vote === v).length }),
      {} as Record<Vote, number>,
    )
    return (
      <Stack gap="lg">
        <Title order={1} tabIndex={-1} ref={headingRef}>
          Blind eval
        </Title>
        <EvalCompletion total={total} counts={counts} onRestart={props.onRestart} />
      </Stack>
    )
  }

  if (drained) {
    return (
      <Stack gap="lg">
        <Title order={1} tabIndex={-1}>
          Blind eval
        </Title>
        <Text size="sm">Queue cleared: looking for more pairs...</Text>
      </Stack>
    )
  }

  if (!pair) {
    return (
      <Stack gap="lg">
        <Title order={1} tabIndex={-1}>
          Blind eval
        </Title>
        {props.loading ? (
          <Text size="sm">Loading open pairs...</Text>
        ) : props.loadError ? (
          <EmptyState
            title="Couldn't load pairs"
            description={`The backend did not answer: ${props.loadError}`}
          >
            <Button size="sm" variant="default" onClick={props.onRestart}>
              Reload pairs
            </Button>
          </EmptyState>
        ) : !props.exhausted ? (
          <Text size="sm">Looking for more pairs...</Text>
        ) : (
          <EmptyState
            title="No open pairs"
            description="Generate images from at least two models and pairs will appear here automatically."
          >
            <Button size="sm" variant="default" onClick={props.onRestart}>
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
    <Stack gap="md">
      <Box>
        <Title order={1} tabIndex={-1} ref={headingRef}>
          Blind eval
        </Title>
        <Text size="sm" className={classes.mutedText}>
          Same prompt, same size: model names hidden until you vote.
        </Text>
      </Box>
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>

      <Stack gap="xs">
        <Group gap="xs" align="center" wrap="wrap">
          <Text size="sm" className={`tabular-nums ${classes.mutedText}`}>
            Pair {index + 1} of {total} · {decidedCount} decided
          </Text>
          {pair.promptTag && (
            <Badge variant="default" size="xs">
              {pair.promptTag}
            </Badge>
          )}
        </Group>
        <Progress value={progress} size="xs" aria-label="Eval progress" />
        <Text fs="italic" mt="xs" className={classes.promptQuote}>
          &ldquo;{pair.prompt}&rdquo;
        </Text>
      </Stack>

      <Stack gap="md" key={pair.id} className={classes.pairFrame}>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          {sides.map((side) => (
            <PairImageCard
              key={side.key}
              sideKey={side.key}
              side={side}
              prompt={pair.prompt}
              aspect={pair.aspect}
              vote={vote}
              revealed={revealed}
              onZoom={(url) => setZoom({ url, label: side.key })}
            />
          ))}
        </SimpleGrid>

        <VoteControls
          vote={vote}
          index={index}
          total={total}
          nextRef={nextButtonRef}
          onVote={props.onVote}
          onVoid={handleVoid}
          onSkip={props.onSkip}
          onNext={() => props.onSetIndex(index + 1)}
        />

        <Text size="xs">
          Press Space to expand images. Both images are the recorded generations for this prompt,
          shown at the same size. Model, provider, and cost are revealed only after a vote is saved.
        </Text>
      </Stack>

      <PairZoomDialog
        zoom={zoom}
        prompt={pair.prompt}
        onSelectSide={(side) =>
          setZoom({ url: side === 'A' ? pair.a.imageUrl : pair.b.imageUrl, label: side })
        }
        onClose={() => setZoom(null)}
      />
    </Stack>
  )
}
