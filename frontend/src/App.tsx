/** Shell/container: backend health probe + view state; views render screens. */

import { useEffect, useState } from 'react'
import { Badge, Box, Flex, HStack, Heading, Stack, Text } from '@chakra-ui/react'
import { LuEye, LuLayoutGrid, LuSparkles, LuTrophy } from 'react-icons/lu'

import { getHealth } from './api/client'
import { Button } from './components/ui/button'
import { ColorModeButton } from './components/ui/color-mode'
import BlindEvalView from './views/BlindEvalView'
import DashboardView from './views/DashboardView'
import GenerateView from './views/GenerateView'
import LeaderboardView from './views/LeaderboardView'

type ViewId = 'dashboard' | 'generate' | 'eval' | 'leaderboard'

const NAV_ITEMS: { id: ViewId; label: string; icon: typeof LuLayoutGrid }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LuLayoutGrid },
  { id: 'generate', label: 'Generate', icon: LuSparkles },
  { id: 'eval', label: 'Blind eval', icon: LuEye },
  { id: 'leaderboard', label: 'Leaderboard', icon: LuTrophy },
]

export default function App() {
  const [view, setView] = useState<ViewId>('dashboard')
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    getHealth()
      .then(() => {
        if (!cancelled) setBackendOnline(true)
      })
      .catch(() => {
        if (!cancelled) setBackendOnline(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <Flex minH="100vh" bg="bg.canvas">
      <Box
        as="nav"
        aria-label="Primary"
        width={{ base: '72px', md: '248px' }}
        flexShrink={0}
        borderRightWidth="1px"
        borderColor="border.subtle"
        bg="bg.subtle"
        p={4}
        display="flex"
        flexDirection="column"
        gap={6}
        position="sticky"
        top={0}
        height="100dvh"
      >
        <Stack gap={1}>
          <Heading size="md" display={{ base: 'none', md: 'block' }}>
            image-eval-rig
          </Heading>
          <Heading size="md" display={{ base: 'block', md: 'none' }} aria-hidden="true">
            iER
          </Heading>
          <Text color="fg.muted" fontSize="xs" display={{ base: 'none', md: 'block' }}>
            Reproducible image-model evals
          </Text>
          <Box pt={2} display={{ base: 'none', md: 'block' }}>
            <Badge colorPalette="orange" variant="subtle">Mock UI</Badge>
          </Box>
        </Stack>

        <Stack gap={1}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = view === item.id
            return (
              <Button
                key={item.id}
                variant={active ? 'solid' : 'ghost'}
                colorPalette={active ? 'teal' : 'gray'}
                justifyContent={{ base: 'center', md: 'flex-start' }}
                aria-current={active ? 'page' : undefined}
                onClick={() => setView(item.id)}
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
            <HStack display={{ base: 'none', md: 'flex' }}>
              <Badge colorPalette={backendOnline ? 'green' : 'gray'} variant="subtle">
                {backendOnline === null ? 'checking backend…' : backendOnline ? 'backend online' : 'mock mode · backend offline'}
              </Badge>
            </HStack>
            <HStack>
              <ColorModeButton aria-label="Toggle color mode" />
              <Text color="fg.muted" fontSize="xs" display={{ base: 'none', md: 'block' }}>
                Chakra v3
              </Text>
            </HStack>
          </Stack>
        </Box>
      </Box>

      <Box as="main" flex="1" minWidth={0} p={{ base: 4, md: 8 }}>
        <Box maxWidth="1200px" mx="auto">
          {view === 'dashboard' && <DashboardView />}
          {view === 'generate' && <GenerateView />}
          {view === 'eval' && <BlindEvalView />}
          {view === 'leaderboard' && <LeaderboardView />}
          <Text color="fg.muted" fontSize="xs" mt={10} textAlign="center">
            Frontend mockup — placeholder images/data. Generation and rating persist once backend endpoints land.
          </Text>
        </Box>
      </Box>

    </Flex>
  )
}
