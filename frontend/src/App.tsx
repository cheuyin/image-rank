/** Shell only: wiring hooks to views. All state lives in hooks/ (F2, budgets). */

import { Box, Flex, Text } from '@chakra-ui/react'

import ShellSidebar from './components/ShellSidebar'
import { useBackendHealth } from './hooks/useBackendHealth'
import { useEvalSession } from './hooks/useEvalSession'
import { useGenerateState } from './hooks/useGenerateState'
import { useHashView } from './hooks/useHashView'
import BlindEvalView from './views/BlindEvalView'
import DashboardView from './views/DashboardView'
import GenerateView from './views/GenerateView'
import LeaderboardView from './views/LeaderboardView'
import PromptsView from './views/PromptsView'

const VIEW_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  generate: 'Generate',
  prompts: 'Prompts',
  eval: 'Blind eval',
  leaderboard: 'Leaderboard',
}

export default function App() {
  const [view, navigate] = useHashView()
  const { online: backendOnline, retry: retryHealth } = useBackendHealth()
  const generateState = useGenerateState()
  const evalSession = useEvalSession(navigate)

  return (
    <Flex minH="100vh" bg="bg.canvas">
      <ShellSidebar
        view={view}
        onNavigate={navigate}
        backendOnline={backendOnline}
        onRetryHealth={retryHealth}
      />

      <Box as="main" flex="1" minWidth={0} p={{ base: 4, md: 8 }}>
        <Text srOnly aria-live="polite">
          {VIEW_LABELS[view]} view
        </Text>
        <Box maxWidth="1200px" mx="auto">
          {view === 'dashboard' && (
            <DashboardView
              pendingCount={evalSession.pendingCount}
              onContinueRating={() => navigate('eval')}
              onOpenLeaderboard={() => navigate('leaderboard')}
            />
          )}
          {view === 'generate' && (
            <GenerateView
              draft={generateState.draft}
              onDraftChange={generateState.patchDraft}
              generations={generateState.generations}
              onGenerationsChange={generateState.setGenerations}
              onRateGeneration={evalSession.rateGeneration}
              onRateBatch={evalSession.rateBatch}
            />
          )}
          {view === 'prompts' && (
            <PromptsView
              onUsePrompt={(preset) => {
                generateState.patchDraft({ presetId: preset.id, prompt: preset.prompt })
                navigate('generate')
              }}
            />
          )}
          {view === 'eval' && (
            <BlindEvalView
              queue={evalSession.queue}
              index={evalSession.index}
              votes={evalSession.votes}
              loading={evalSession.loading}
              loadError={evalSession.loadError}
              onSetIndex={evalSession.setIndex}
              onVote={evalSession.vote}
              onClearVote={evalSession.clearVote}
              onToggleReason={evalSession.toggleReason}
              onNoteChange={evalSession.noteChange}
              onSkip={evalSession.skip}
              onRestart={evalSession.restart}
              onBuildPairs={() => void evalSession.buildFromLatestRun()}
            />
          )}
          {view === 'leaderboard' && (
            <LeaderboardView
              onUseInGenerate={(modelId) => {
                generateState.patchDraft({ modelIds: [modelId] })
                navigate('generate')
              }}
            />
          )}
          <Text color="fg.muted" fontSize="xs" mt={10} textAlign="center">
            Frontend mockup: placeholder images/data. Generation and rating persist once backend endpoints land.
          </Text>
        </Box>
      </Box>
    </Flex>
  )
}
