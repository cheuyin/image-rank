/** Shared navigation rail body used by both desktop sidebar and mobile drawer. */

import { Badge, Box, HStack, IconButton, Image, Stack, Text } from '@chakra-ui/react'
import {
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuRotateCw,
  LuX,
} from 'react-icons/lu'

import { NAV_ITEMS } from './navItems'
import { Button } from './ui/button'
import { ColorModeButton, useColorMode } from './ui/color-mode'
import { Tooltip } from './ui/tooltip'
import type { ViewId } from '../hooks/useHashView'

interface Props {
  view: ViewId
  collapsed: boolean
  isMobileDrawer?: boolean
  onNavigate: (view: ViewId) => void
  onToggleCollapse?: () => void
  onCloseMobile?: () => void
  backendOnline: boolean | null
  onRetryHealth: () => void
  rosterPendingCount: number
}

export default function SidebarContent({
  view,
  collapsed,
  isMobileDrawer = false,
  onNavigate,
  onToggleCollapse,
  onCloseMobile,
  backendOnline,
  onRetryHealth,
  rosterPendingCount,
}: Props) {
  const { colorMode } = useColorMode()
  const statusLabel =
    backendOnline === null
      ? 'Checking backend'
      : backendOnline
        ? 'Backend online'
        : 'Backend offline'
  const statusColor =
    backendOnline === true ? 'green.500' : backendOnline === null ? 'yellow.500' : 'red.500'

  return (
    <Box display="flex" flexDirection="column" height="100%" minHeight={0}>
      {/* Brand header */}
      <Box
        px={collapsed ? 2 : 3}
        py={3.5}
        borderBottomWidth="1px"
        borderColor="sidebarBorder"
      >
        {collapsed ? (
          <Stack gap={2} align="center">
            <Image src="/logo.svg" alt="" boxSize="28px" flexShrink={0} />
            <Text srOnly>Image Rank</Text>
            {onToggleCollapse && (
              <Tooltip
                content="Expand sidebar"
                positioning={{ placement: 'right' }}
                openDelay={120}
              >
                <IconButton
                  size="xs"
                  variant="ghost"
                  color="sidebarFgMuted"
                  _hover={{ bg: 'sidebarHoverBg', color: 'fg' }}
                  aria-label="Expand sidebar"
                  onClick={onToggleCollapse}
                >
                  <LuPanelLeftOpen aria-hidden="true" />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        ) : (
          <HStack justify="space-between" align="center" gap={2}>
            <HStack gap={2.5} align="center" minW={0}>
              <Image src="/logo.svg" alt="" boxSize="28px" flexShrink={0} />
              <Stack gap={0} minW={0}>
                <Text
                  fontWeight="semibold"
                  fontSize="sm"
                  letterSpacing="tight"
                  lineHeight="short"
                  truncate
                >
                  Image Rank
                </Text>
                <Text color="sidebarFgMuted" fontSize="11px" lineHeight="short" truncate>
                  Local image eval rig
                </Text>
              </Stack>
            </HStack>
            {isMobileDrawer && onCloseMobile ? (
              <IconButton
                size="xs"
                variant="ghost"
                color="sidebarFgMuted"
                _hover={{ bg: 'sidebarHoverBg', color: 'fg' }}
                aria-label="Close navigation"
                onClick={onCloseMobile}
              >
                <LuX aria-hidden="true" />
              </IconButton>
            ) : (
              onToggleCollapse && (
                <Tooltip
                  content="Collapse sidebar"
                  positioning={{ placement: 'right' }}
                  openDelay={120}
                >
                  <IconButton
                    size="xs"
                    variant="ghost"
                    color="sidebarFgMuted"
                    _hover={{ bg: 'sidebarHoverBg', color: 'fg' }}
                    aria-label="Collapse sidebar"
                    onClick={onToggleCollapse}
                  >
                    <LuPanelLeftClose aria-hidden="true" />
                  </IconButton>
                </Tooltip>
              )
            )}
          </HStack>
        )}
      </Box>

      {/* Primary navigation */}
      <Stack gap={1} px={collapsed ? 2 : 2.5} py={3} flex="1" overflowY="auto">
        {!collapsed && (
          <Text
            fontSize="10px"
            fontWeight="semibold"
            textTransform="uppercase"
            letterSpacing="wider"
            color="sidebarFgMuted"
            px={2.5}
            pb={1}
          >
            Workspace
          </Text>
        )}
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = view === item.id
          const pending = item.id === 'roster' ? rosterPendingCount : 0
          const tooltipText = pending > 0 ? `${item.label} (${pending} pending)` : item.label

          return (
            <Tooltip
              key={item.id}
              content={tooltipText}
              disabled={!collapsed}
              positioning={{ placement: 'right' }}
              openDelay={120}
            >
              <Button
                position="relative"
                variant="ghost"
                size="sm"
                width="100%"
                height="36px"
                px={collapsed ? 0 : 2.5}
                rounded="md"
                bg={active ? 'sidebarActiveBg' : 'transparent'}
                color={active ? 'sidebarActiveFg' : 'sidebarFgMuted'}
                fontWeight={active ? 'semibold' : 'medium'}
                _hover={{
                  bg: active ? 'sidebarActiveBg' : 'sidebarHoverBg',
                  color: active ? 'sidebarActiveFg' : 'fg',
                }}
                justifyContent={collapsed ? 'center' : 'flex-start'}
                gap={collapsed ? 0 : 2.5}
                aria-label={tooltipText}
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
              >
                {active && !collapsed && (
                  <Box
                    position="absolute"
                    left={0}
                    top="7px"
                    bottom="7px"
                    width="3px"
                    roundedRight="full"
                    bg={{ base: '#09090b', _dark: '#fafafa' }}
                    aria-hidden="true"
                  />
                )}
                <Icon size={17} aria-hidden="true" />
                {!collapsed && (
                  <Text as="span" fontSize="sm" flex="1" textAlign="left" truncate>
                    {item.label}
                  </Text>
                )}
                {!collapsed && pending > 0 && (
                  <Badge colorPalette="orange" variant="solid" size="sm" rounded="full" px={2}>
                    {pending}
                  </Badge>
                )}
                {collapsed && pending > 0 && (
                  <Box
                    position="absolute"
                    top="6px"
                    right="10px"
                    boxSize="7px"
                    rounded="full"
                    bg="orange.500"
                    aria-hidden="true"
                  />
                )}
              </Button>
            </Tooltip>
          )
        })}
      </Stack>

      {/* Utility footer */}
      <Box
        mt="auto"
        px={collapsed ? 2 : 3}
        py={3}
        borderTopWidth="1px"
        borderColor="sidebarBorder"
      >
        <Text srOnly aria-live="polite">
          {backendOnline === null
            ? 'Checking backend connection'
            : backendOnline
              ? 'Backend online'
              : 'Backend offline. The ranking queue needs the backend.'}
        </Text>

        {collapsed ? (
          <Stack gap={2} align="center">
            <Tooltip
              content={backendOnline === false ? 'Backend offline (click to retry)' : statusLabel}
              positioning={{ placement: 'right' }}
              openDelay={120}
            >
              <IconButton
                size="xs"
                variant="ghost"
                rounded="full"
                _hover={{ bg: 'sidebarHoverBg' }}
                aria-label={
                  backendOnline === false ? 'Retry backend connection' : statusLabel
                }
                onClick={backendOnline === false ? onRetryHealth : undefined}
                cursor={backendOnline === false ? 'pointer' : 'default'}
              >
                <Box boxSize="9px" rounded="full" bg={statusColor} aria-hidden="true" />
              </IconButton>
            </Tooltip>
            <Tooltip
              content={colorMode === 'dark' ? 'Light mode' : 'Dark mode'}
              positioning={{ placement: 'right' }}
              openDelay={120}
            >
              <ColorModeButton
                size="xs"
                _hover={{ bg: 'sidebarHoverBg' }}
                aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-pressed={colorMode === 'dark'}
              />
            </Tooltip>
          </Stack>
        ) : (
          <Stack gap={2.5}>
            <HStack justify="space-between" align="center" gap={2}>
              <HStack gap={2} minW={0}>
                <Box
                  boxSize="8px"
                  rounded="full"
                  bg={statusColor}
                  flexShrink={0}
                  aria-hidden="true"
                />
                <Text fontSize="xs" color="sidebarFgMuted" fontWeight="medium" truncate>
                  {statusLabel}
                </Text>
              </HStack>
              {backendOnline === false && (
                <IconButton
                  size="xs"
                  variant="outline"
                  aria-label="Retry backend connection"
                  onClick={onRetryHealth}
                >
                  <LuRotateCw aria-hidden="true" />
                </IconButton>
              )}
            </HStack>
            {backendOnline === false && (
              <Text fontSize="xs" color="sidebarFgMuted" lineHeight="short">
                Start the backend on port 8000 (or 8011), then retry.
              </Text>
            )}
            <HStack justify="space-between" align="center">
              <Text fontSize="xs" color="sidebarFgMuted">
                {colorMode === 'dark' ? 'Dark theme' : 'Light theme'}
              </Text>
              <ColorModeButton
                size="xs"
                _hover={{ bg: 'sidebarHoverBg' }}
                aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-pressed={colorMode === 'dark'}
              />
            </HStack>
          </Stack>
        )}
      </Box>
    </Box>
  )
}
