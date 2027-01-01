/** Shell only: wiring hooks to views. All state lives in hooks/. */

import { AppShell, Container, Text, useComputedColorScheme, useMantineColorScheme } from '@mantine/core'
import { useHotkeys } from '@mantine/hooks'

import ShellSidebar from './components/ShellSidebar'
import { useBackendHealth } from './hooks/useBackendHealth'
import { useEvalSession } from './hooks/useEvalSession'
import { useHashView } from './hooks/useHashView'
import { useRoster } from './hooks/useRoster'
import { useSidebar } from './hooks/useSidebar'
import BlindEvalView from './views/BlindEvalView'
import GenerateView from './views/GenerateView'
import LeaderboardView from './views/LeaderboardView'
import PromptsView from './views/PromptsView'
import RosterView from './views/RosterView'

const VIEW_LABELS: Record<string, string> = {
  eval: 'Blind eval',
  roster: 'Roster',
  prompts: 'Prompts',
  leaderboard: 'Leaderboard',
  generate: 'Generate',
}

export default function App() {
  const [view, navigate] = useHashView()
  const { online: backendOnline, retry: retryHealth } = useBackendHealth()
  const evalSession = useEvalSession()
  const roster = useRoster()
  const sidebar = useSidebar()
  const { setColorScheme } = useMantineColorScheme()
  const computedColorScheme = useComputedColorScheme('dark', { getInitialValueInEffect: true })

  useHotkeys(
    [['mod+J', () => setColorScheme(computedColorScheme === 'dark' ? 'light' : 'dark')]],
    [],
  )

  return (
    <AppShell
      header={{ height: { base: 56, sm: 0 } }}
      navbar={{
        width: sidebar.collapsed ? 68 : 240,
        breakpoint: 'sm',
        collapsed: { mobile: true },
      }}
      padding={{ base: 'md', sm: 'lg' }}
      transitionDuration={180}
    >
      <ShellSidebar
        view={view}
        collapsed={sidebar.collapsed}
        mobileOpen={sidebar.mobileOpen}
        onOpenMobile={sidebar.openMobile}
        onCloseMobile={sidebar.closeMobile}
        onToggleCollapse={sidebar.toggleCollapsed}
        onNavigate={navigate}
        backendOnline={backendOnline}
        onRetryHealth={retryHealth}
        rosterPendingCount={roster.pendingCount}
      />

      <AppShell.Main>
        <span className="sr-only" aria-live="polite">
          {VIEW_LABELS[view]} view
        </span>
        <Container size={1440} px={0}>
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
          {view === 'generate' && <GenerateView />}
          <Text size="xs" ta="center" mt="xl" pt="md">
            Blind eval runs arrive via the backend API; Generate images stay separate and expire
            after 7 days.
          </Text>
        </Container>
      </AppShell.Main>
    </AppShell>
  )
}
