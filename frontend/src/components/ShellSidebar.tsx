/** Primary navigation sidebar: brand, view links, data/backend status. */

import { Badge, Box, HStack, IconButton, Stack, Text } from '@chakra-ui/react'
import { LuEye, LuLayoutGrid, LuListChecks, LuRotateCw, LuSparkles, LuTrophy } from 'react-icons/lu'

import { Button } from './ui/button'
import { ColorModeButton, useColorMode } from './ui/color-mode'
import type { ViewId } from '../hooks/useHashView'

const NAV_ITEMS: { id: ViewId; label: string; icon: typeof LuLayoutGrid }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LuLayoutGrid },
  { id: 'generate', label: 'Generate', icon: LuSparkles },
  { id: 'prompts', label: 'Prompts', icon: LuListChecks },
  { id: 'eval', label: 'Blind eval', icon: LuEye },
  { id: 'leaderboard', label: 'Leaderboard', icon: LuTrophy },
]

interface Props {
  view: ViewId
  onNavigate: (view: ViewId) => void
  backendOnline: boolean | null
  onRetryHealth: () => void
}

export default function ShellSidebar({ view, onNavigate, backendOnline, onRetryHealth }: Props) {
  const { colorMode } = useColorMode()

  return (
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
        <Text fontWeight="bold" fontSize="lg" display={{ base: 'none', md: 'block' }}>
          LensBench
        </Text>
        <Text fontWeight="bold" fontSize="lg" display={{ base: 'block', md: 'none' }} aria-hidden="true">
          LB
        </Text>
        <Text srOnly>LensBench</Text>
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
              onClick={() => onNavigate(item.id)}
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
              Partial mock
            </Badge>
            <Badge colorPalette="orange" variant="subtle" display={{ base: 'inline-flex', md: 'none' }} fontSize="10px">
              Mock
            </Badge>
            <Text srOnly>Some views use mock fixture data; Generate and the model catalog use the live API</Text>
            <Text srOnly aria-live="polite">
              {backendOnline === null
                ? 'Checking backend connection'
                : backendOnline
                  ? 'Backend online'
                  : 'Backend offline. Mock fixtures still shown.'}
            </Text>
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
              <IconButton size="xs" variant="outline" aria-label="Retry backend connection" onClick={onRetryHealth}>
                <LuRotateCw aria-hidden="true" />
              </IconButton>
            )}
          </HStack>
          {backendOnline === false && (
            <Text fontSize="xs" color="fg.muted" display={{ base: 'none', md: 'block' }}>
              Mock fixtures still shown: use Retry or start the backend (port 8000, or 8011 while occupied).
            </Text>
          )}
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
  )
}
