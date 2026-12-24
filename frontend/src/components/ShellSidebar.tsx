/** Primary navigation sidebar: brand, view links, data/backend status. */

import { Badge, Box, HStack, IconButton, Image, Stack, Text } from '@chakra-ui/react'
import { LuEye, LuListChecks, LuRotateCw, LuTrophy, LuUsers } from 'react-icons/lu'

import { Button } from './ui/button'
import { ColorModeButton, useColorMode } from './ui/color-mode'
import type { ViewId } from '../hooks/useHashView'

const NAV_ITEMS: { id: ViewId; label: string; icon: typeof LuEye }[] = [
  { id: 'eval', label: 'Blind eval', icon: LuEye },
  { id: 'roster', label: 'Roster', icon: LuUsers },
  { id: 'prompts', label: 'Prompts', icon: LuListChecks },
  { id: 'leaderboard', label: 'Leaderboard', icon: LuTrophy },
]

interface Props {
  view: ViewId
  onNavigate: (view: ViewId) => void
  backendOnline: boolean | null
  onRetryHealth: () => void
  /** Pending roster candidates, shown as a badge on the Roster nav item. */
  rosterPendingCount?: number
}

export default function ShellSidebar({ view, onNavigate, backendOnline, onRetryHealth, rosterPendingCount = 0 }: Props) {
  const { colorMode } = useColorMode()

  return (
    <Box
      as="nav"
      aria-label="Primary"
      width={{ base: '64px', md: '224px' }}
      flexShrink={0}
      borderRightWidth="1px"
      borderColor="border.subtle"
      bg="bg.canvas"
      px={{ base: 2, md: 3 }}
      py={4}
      display="flex"
      flexDirection="column"
      gap={6}
      position="sticky"
      top={0}
      height="100dvh"
    >
      <HStack gap={3} align="center" justify={{ base: 'center', md: 'flex-start' }}>
        <Image src="/logo.svg" alt="" boxSize="30px" flexShrink={0} />
        <Stack gap={0} display={{ base: 'none', md: 'flex' }}>
          <Text fontWeight="semibold" fontSize="md" letterSpacing="tight" lineHeight="short">
            Image Rank
          </Text>
          <Text color="fg.muted" fontSize="11px" lineHeight="short">
            Personal, minimalist eval of the best image models
          </Text>
        </Stack>
        <Text srOnly>Image Rank</Text>
      </HStack>

      <Stack gap={1}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = view === item.id
          return (
            <Button
              key={item.id}
              variant="ghost"
              size="sm"
              bg={active ? 'bg.subtle' : undefined}
              color={active ? 'fg' : 'fg.muted'}
              fontWeight={active ? 'semibold' : 'normal'}
              _hover={{ bg: 'bg.subtle', color: 'fg' }}
              justifyContent={{ base: 'center', md: 'flex-start' }}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
            >
              <Icon aria-hidden="true" />
              <Text as="span" display={{ base: 'none', md: 'inline' }}>
                {item.label}
              </Text>
              {item.id === 'roster' && rosterPendingCount > 0 && (
                <Badge colorPalette="orange" variant="solid" size="sm" ml={{ base: 0, md: 1 }}>
                  {rosterPendingCount}
                </Badge>
              )}
            </Button>
          )
        })}
      </Stack>

      <Box mt="auto">
        <Stack gap={3}>
          <HStack gap={2} flexWrap="wrap">
            <Text srOnly aria-live="polite">
              {backendOnline === null
                ? 'Checking backend connection'
                : backendOnline
                  ? 'Backend online'
                  : 'Backend offline. The ranking queue needs the backend.'}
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
            <Text fontSize="9px" color="fg.muted" display={{ base: 'block', md: 'none' }} width="100%" textAlign="center">
              {backendOnline === null ? 'checking' : backendOnline ? 'online' : 'offline'}
            </Text>
            {backendOnline === false && (
              <IconButton size="xs" variant="outline" aria-label="Retry backend connection" onClick={onRetryHealth}>
                <LuRotateCw aria-hidden="true" />
              </IconButton>
            )}
          </HStack>
          {backendOnline === false && (
            <Text fontSize="xs" color="fg.muted" display={{ base: 'none', md: 'block' }}>
              The queue needs the backend: start it on port 8000 (or 8011 while occupied), then Retry.
            </Text>
          )}
          <HStack>
            <ColorModeButton
              aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={colorMode === 'dark'}
            />
          </HStack>
        </Stack>
      </Box>
    </Box>
  )
}
