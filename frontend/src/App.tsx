/** Shell only: wiring hooks to views. All state lives in hooks/. */

import { Box, Flex, Text } from '@chakra-ui/react'

import ShellSidebar from './components/ShellSidebar'
import { useBackendHealth } from './hooks/useBackendHealth'
import { useEvalSession } from './hooks/useEvalSession'
import { useHashView } from './hooks/useHashView'
import { useRoster } from './hooks/useRoster'
import BlindEvalView from './views/BlindEvalView'
import LeaderboardView from './views/LeaderboardView'
import PromptsView from './views/PromptsView'
import RosterView from './views/RosterView'

const VIEW_LABELS: Record<string, string> = {
  eval: 'Blind eval',
  roster: 'Roster',
  prompts: 'Prompts',
  leaderboard: 'Leaderboard',
}

export default function App() {
  const [view, navigate] = useHashView()
  const { online: backendOnline, retry: retryHealth } = useBackendHealth()
  const evalSession = useEvalSession()
  const roster = useRoster()

  return (
    <Flex minH="100vh" bg="bg.canvas" direction={{ base: 'column', md: 'row' }}>
      <ShellSidebar
        view={view}
        onNavigate={navigate}
        backendOnline={backendOnline}
        onRetryHealth={retryHealth}
        rosterPendingCount={roster.pendingCount}
      />

      <Box as="main" flex="1" minWidth={0} p={{ base: 4, md: 6 }} display="flex" flexDirection="column">
        <Text srOnly aria-live="polite">
          {VIEW_LABELS[view]} view
        </Text>
        <Box maxWidth="1440px" mx="auto" width="100%" flex="1" display="flex" flexDirection="column">
          {view === 'eval' && (
            <BlindEvalView
              queue={evalSession.queue}
              index={evalSession.index}
              votes={evalSession.votes}
              loading={evalSession.loading}
              loadError={evalSession.loadError}
              exhausted={evalSession.exhausted}
              onSetIndex={evalSession.setIndex}
              onVote={evalSession.vote}
              onVoid={evalSession.voidCurrentPair}
              onSkip={evalSession.skip}
              onRestart={evalSession.restart}
            />
          )}
          {view === 'roster' && <RosterView roster={roster} />}
          {view === 'prompts' && <PromptsView />}
          {view === 'leaderboard' && <LeaderboardView />}
          <Text color="fg.muted" fontSize="xs" mt="auto" pt={10} textAlign="center">
            Ranking only: generations arrive via the backend API and persist there.
          </Text>
        </Box>
      </Box>
    </Flex>
  )
}
