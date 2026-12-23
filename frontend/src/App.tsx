/**
 * Shell/container: hash routing, backend health probe, and ALL session state
 * (generate draft/generations, blind-eval queue/votes) so navigating between
 * views never destroys work (critique F1/F2). State persists to
 * sessionStorage; views are controlled and presentational.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { Badge, Box, Flex, HStack, IconButton, Stack, Text } from '@chakra-ui/react'
import { LuEye, LuLayoutGrid, LuListChecks, LuRotateCw, LuSparkles, LuTrophy } from 'react-icons/lu'

import { getHealth } from './api/client'
import { Button } from './components/ui/button'
import { ColorModeButton, useColorMode } from './components/ui/color-mode'
import {
  EVAL_REASONS_BY_VOTE,
  MOCK_MODELS,
  PROMPT_PRESETS,
  buildMockEvalQueue,
  type BankPrompt,
  type EvalPair,
} from './mock/data'
import type { GenerateDraft, MockGeneration, Vote, VoteRecord } from './types'
import BlindEvalView from './views/BlindEvalView'
import DashboardView from './views/DashboardView'
import GenerateView from './views/GenerateView'
import LeaderboardView from './views/LeaderboardView'
import PromptsView from './views/PromptsView'

type ViewId = 'dashboard' | 'generate' | 'prompts' | 'eval' | 'leaderboard'

const NAV_ITEMS: { id: ViewId; label: string; icon: typeof LuLayoutGrid }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LuLayoutGrid },
  { id: 'generate', label: 'Generate', icon: LuSparkles },
  { id: 'prompts', label: 'Prompts', icon: LuListChecks },
  { id: 'eval', label: 'Blind eval', icon: LuEye },
  { id: 'leaderboard', label: 'Leaderboard', icon: LuTrophy },
]

const DRAFT_KEY = 'evalrig:generate-draft-v1'
const EVAL_KEY = 'evalrig:eval-session-v1'

const DEFAULT_DRAFT: GenerateDraft = {
  presetId: PROMPT_PRESETS[0].id,
  prompt: PROMPT_PRESETS[0].prompt,
  modelIds: [MOCK_MODELS[0].id],
  aspect: '16:9',
  resolution: '2K',
  seed: '42',
  count: '2',
}

function viewFromHash(): ViewId {
  const raw = window.location.hash.replace('#/', '').replace('#', '')
  return (NAV_ITEMS.some((i) => i.id === raw) ? raw : 'dashboard') as ViewId
}

function loadJson<T>(key: string, fallback: () => T): T {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback()
  } catch {
    return fallback()
  }
}

interface EvalSession {
  queue: EvalPair[]
  index: number
  votes: Record<number, VoteRecord>
}

export default function App() {
  const [view, setView] = useState<ViewId>(() => viewFromHash())
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null)
  const { colorMode } = useColorMode()

  const [draft, setDraft] = useState<GenerateDraft>(() =>
    loadJson(DRAFT_KEY, () => ({ draft: DEFAULT_DRAFT, generations: [] as MockGeneration[] })).draft,
  )
  const [generations, setGenerations] = useState<MockGeneration[]>(() =>
    loadJson(DRAFT_KEY, () => ({ draft: DEFAULT_DRAFT, generations: [] as MockGeneration[] })).generations,
  )
  const [evalSession, setEvalSession] = useState<EvalSession>(() =>
    loadJson<EvalSession>(EVAL_KEY, () => ({ queue: buildMockEvalQueue(), index: 0, votes: {} })),
  )

  const decidedCount = Object.keys(evalSession.votes).length
  const pendingCount = Math.max(0, evalSession.queue.length - decidedCount)

  const navigate = useCallback((next: ViewId) => {
    window.location.hash = next === 'dashboard' ? '#/' : `#/${next}`
  }, [])

  useEffect(() => {
    const onHash = () => setView(viewFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Move focus to the new view's h1 and announce it (F1/F42).
  const firstViewRender = useRef(true)
  useEffect(() => {
    if (firstViewRender.current) {
      firstViewRender.current = false
      return
    }
    document.querySelector<HTMLElement>('main h1')?.focus()
  }, [view])

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ draft, generations }))
    } catch {
      /* storage full/unavailable — session simply won't persist */
    }
  }, [draft, generations])

  useEffect(() => {
    try {
      sessionStorage.setItem(EVAL_KEY, JSON.stringify(evalSession))
    } catch {
      /* ignore */
    }
  }, [evalSession])

  const checkHealth = useCallback(() => {
    getHealth()
      .then(() => setBackendOnline(true))
      .catch(() => setBackendOnline(false))
  }, [])

  useEffect(() => {
    checkHealth()
  }, [checkHealth])

  const patchDraft = useCallback((patch: Partial<GenerateDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
  }, [])

  const rateGeneration = useCallback(
    (gen: MockGeneration) => {
      const rival = MOCK_MODELS.find((m) => m.id !== gen.modelId) ?? MOCK_MODELS[0]
      const pair: EvalPair = {
        prompt: gen.prompt,
        category: gen.category,
        aspect: gen.aspect,
        a: { model: gen.modelId, seed: gen.id },
        b: { model: rival.id, seed: `${gen.id}-rival` },
      }
      setEvalSession((prev) => ({ ...prev, queue: [pair, ...prev.queue], index: 0 }))
      navigate('eval')
    },
    [navigate],
  )

  const viewLabel = NAV_ITEMS.find((i) => i.id === view)?.label ?? 'Dashboard'

  return (
    <Flex minH="100vh" bg="bg.canvas">
      <Box as="nav" aria-label="Primary" width={{ base: '72px', md: '248px' }} flexShrink={0} borderRightWidth="1px" borderColor="border.subtle" bg="bg.subtle" p={4} display="flex" flexDirection="column" gap={6} position="sticky" top={0} height="100dvh">
        <Stack gap={1}>
          <Text fontWeight="bold" fontSize="lg" display={{ base: 'none', md: 'block' }}>
            image-eval-rig
          </Text>
          <Text fontWeight="bold" fontSize="lg" display={{ base: 'block', md: 'none' }} aria-hidden="true">
            iER
          </Text>
          <Text srOnly>image-eval-rig</Text>
          <Text color="fg.muted" fontSize="xs" display={{ base: 'none', md: 'block' }}>
            Reproducible image-model evals
          </Text>
        </Stack>

        <Stack gap={1}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = view === item.id
            return (
              <Button
                key={item.id}
                variant={active ? 'solid' : 'ghost'}
                colorPalette="gray"
                bg={active ? 'primarySolid' : undefined}
                color={active ? 'white' : undefined}
                _hover={active ? { bg: 'primarySolid' } : undefined}
                justifyContent={{ base: 'center', md: 'flex-start' }}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(item.id)}
              >
                <Icon aria-hidden="true" />
                <Text as="span" display={{ base: 'none', md: 'inline' }}>
                  {item.label}
                </Text>
              </Button>
            )
          })}
        </Stack>

        <Box mt="auto">
          <Stack gap={3}>
            <HStack gap={2} flexWrap="wrap">
              <Badge colorPalette="orange" variant="subtle" display={{ base: 'none', md: 'inline-flex' }}>
                Mock data
              </Badge>
              <Text srOnly>Data shown is mock fixture data</Text>
              <Box
                boxSize="10px"
                rounded="full"
                bg={backendOnline ? 'green.500' : backendOnline === null ? 'yellow.500' : 'gray.500'}
                aria-hidden="true"
              />
              <Badge colorPalette={backendOnline ? 'green' : 'gray'} variant="subtle" display={{ base: 'none', md: 'inline-flex' }}>
                {backendOnline === null ? 'checking backend…' : backendOnline ? 'backend online' : 'backend offline'}
              </Badge>
              {backendOnline === false && (
                <IconButton
                  size="xs"
                  variant="outline"
                  aria-label="Retry backend connection"
                  onClick={checkHealth}
                >
                  <LuRotateCw aria-hidden="true" />
                </IconButton>
              )}
            </HStack>
            <HStack>
              <ColorModeButton
                aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-pressed={colorMode === 'dark'}
              />
              <Text color="fg.muted" fontSize="xs" display={{ base: 'none', md: 'block' }}>
                Chakra v3
              </Text>
            </HStack>
          </Stack>
        </Box>
      </Box>

      <Box as="main" flex="1" minWidth={0} p={{ base: 4, md: 8 }}>
        <Text srOnly aria-live="polite">
          {viewLabel} view
        </Text>
        <Box maxWidth="1200px" mx="auto">
          {view === 'dashboard' && (
            <DashboardView pendingCount={pendingCount} onContinueRating={() => navigate('eval')} />
          )}
          {view === 'generate' && (
            <GenerateView
              draft={draft}
              onDraftChange={patchDraft}
              generations={generations}
              onGenerationsChange={setGenerations}
              onRateGeneration={rateGeneration}
            />
          )}
          {view === 'eval' && (
            <BlindEvalView
              queue={evalSession.queue}
              index={evalSession.index}
              votes={evalSession.votes}
              onSetIndex={(index) => setEvalSession((prev) => ({ ...prev, index }))}
              onVote={(vote: Vote) =>
                setEvalSession((prev) => ({
                  ...prev,
                  votes: {
                    ...prev.votes,
                    [prev.index]: {
                      vote,
                      reasons: (prev.votes[prev.index]?.reasons ?? []).filter((id) =>
                        EVAL_REASONS_BY_VOTE[vote].some((o) => o.id === id),
                      ),
                      note: prev.votes[prev.index]?.note ?? '',
                    },
                  },
                }))
              }
              onClearVote={() =>
                setEvalSession((prev) => {
                  const votes = { ...prev.votes }
                  delete votes[prev.index]
                  return { ...prev, votes }
                })
              }
              onToggleReason={(id) =>
                setEvalSession((prev) => {
                  const rec = prev.votes[prev.index]
                  if (!rec) return prev
                  const reasons = rec.reasons.includes(id)
                    ? rec.reasons.filter((r) => r !== id)
                    : [...rec.reasons, id]
                  return { ...prev, votes: { ...prev.votes, [prev.index]: { ...rec, reasons } } }
                })
              }
              onNoteChange={(note) =>
                setEvalSession((prev) => {
                  const rec = prev.votes[prev.index]
                  if (!rec) return prev
                  return { ...prev, votes: { ...prev.votes, [prev.index]: { ...rec, note } } }
                })
              }
              onSkip={() =>
                setEvalSession((prev) => {
                  if (prev.queue.length < 2) return prev
                  const queue = [...prev.queue]
                  const [skipped] = queue.splice(prev.index, 1)
                  queue.push(skipped)
                  return { ...prev, queue }
                })
              }
              onRestart={() =>
                setEvalSession({ queue: buildMockEvalQueue(), index: 0, votes: {} })
              }
            />
          )}
          {view === 'prompts' && (
            <PromptsView
              onUsePrompt={(preset: BankPrompt) => {
                patchDraft({ presetId: preset.id, prompt: preset.prompt })
                navigate('generate')
              }}
            />
          )}
          {view === 'leaderboard' && (
            <LeaderboardView
              onUseInGenerate={(modelId) => {
                patchDraft({ modelIds: [modelId] })
                navigate('generate')
              }}
            />
          )}
          <Text color="fg.muted" fontSize="xs" mt={10} textAlign="center">
            Frontend mockup — placeholder images/data. Generation and rating persist once backend endpoints land.
          </Text>
        </Box>
      </Box>
    </Flex>
  )
}
