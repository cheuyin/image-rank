/** Responsive navigation shell: collapsible desktop rail + mobile drawer. */

import { Box, Drawer, HStack, IconButton, Image, Portal, Text } from '@chakra-ui/react'
import { LuMenu } from 'react-icons/lu'

import { NAV_ITEMS } from './navItems'
import SidebarContent from './SidebarContent'
import { useSidebar } from '../hooks/useSidebar'
import type { ViewId } from '../hooks/useHashView'

interface Props {
  view: ViewId
  onNavigate: (view: ViewId) => void
  backendOnline: boolean | null
  onRetryHealth: () => void
  /** Pending roster candidates, shown as a badge on the Roster nav item. */
  rosterPendingCount?: number
}

export default function ShellSidebar({
  view,
  onNavigate,
  backendOnline,
  onRetryHealth,
  rosterPendingCount = 0,
}: Props) {
  const { collapsed, toggleCollapsed, mobileOpen, openMobile, closeMobile } = useSidebar()
  const activeLabel = NAV_ITEMS.find((item) => item.id === view)?.label ?? 'Image Rank'
  const statusColor =
    backendOnline === true ? 'green.500' : backendOnline === null ? 'yellow.500' : 'red.500'

  const handleMobileNavigate = (next: ViewId) => {
    onNavigate(next)
    closeMobile()
  }

  return (
    <>
      {/* Mobile top bar */}
      <HStack
        as="header"
        display={{ base: 'flex', md: 'none' }}
        position="sticky"
        top={0}
        zIndex="sticky"
        height="56px"
        px={3}
        gap={3}
        justify="space-between"
        bg="sidebarBg"
        borderBottomWidth="1px"
        borderColor="sidebarBorder"
        flexShrink={0}
      >
        <HStack gap={2} minW={0}>
          <IconButton
            size="sm"
            variant="ghost"
            _hover={{ bg: 'sidebarHoverBg' }}
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
            onClick={openMobile}
          >
            <LuMenu size={18} aria-hidden="true" />
          </IconButton>
          <Image src="/logo.svg" alt="" boxSize="24px" flexShrink={0} />
          <Text fontWeight="semibold" fontSize="sm" letterSpacing="tight" truncate>
            {activeLabel}
          </Text>
        </HStack>
        <Box
          boxSize="8px"
          rounded="full"
          bg={statusColor}
          flexShrink={0}
          mr={1}
          title={
            backendOnline === null
              ? 'Checking backend'
              : backendOnline
                ? 'Backend online'
                : 'Backend offline'
          }
          aria-hidden="true"
        />
      </HStack>

      {/* Mobile slide-out drawer */}
      <Drawer.Root
        open={mobileOpen}
        placement="start"
        size="xs"
        onOpenChange={(e) => {
          if (!e.open) closeMobile()
        }}
      >
        <Portal>
          <Drawer.Backdrop />
          <Drawer.Positioner>
            <Drawer.Content
              bg="sidebarBg"
              borderRightWidth="1px"
              borderColor="sidebarBorder"
              width="260px"
              maxW="82vw"
              padding={0}
            >
              <Drawer.Title srOnly>Navigation</Drawer.Title>
              <Box as="nav" aria-label="Primary" height="100%">
                <SidebarContent
                  view={view}
                  collapsed={false}
                  isMobileDrawer
                  onNavigate={handleMobileNavigate}
                  onCloseMobile={closeMobile}
                  backendOnline={backendOnline}
                  onRetryHealth={onRetryHealth}
                  rosterPendingCount={rosterPendingCount}
                />
              </Box>
            </Drawer.Content>
          </Drawer.Positioner>
        </Portal>
      </Drawer.Root>

      {/* Desktop sticky collapsible rail */}
      <Box
        as="nav"
        aria-label="Primary"
        display={{ base: 'none', md: 'flex' }}
        flexDirection="column"
        width={collapsed ? '68px' : '240px'}
        transition="width 0.18s ease"
        flexShrink={0}
        bg="sidebarBg"
        borderRightWidth="1px"
        borderColor="sidebarBorder"
        position="sticky"
        top={0}
        height="100dvh"
        overflow="hidden"
      >
        <SidebarContent
          view={view}
          collapsed={collapsed}
          onNavigate={onNavigate}
          onToggleCollapse={toggleCollapsed}
          backendOnline={backendOnline}
          onRetryHealth={onRetryHealth}
          rosterPendingCount={rosterPendingCount}
        />
      </Box>
    </>
  )
}
