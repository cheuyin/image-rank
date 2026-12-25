/** Responsive navigation chrome: mobile header bar + drawer + desktop rail. */

import { AppShell, Burger, Drawer, Group, Text } from '@mantine/core'

import { NAV_ITEMS } from './navItems'
import SidebarContent from './SidebarContent'
import classes from './SidebarContent.module.css'
import type { ViewId } from '../hooks/useHashView'

interface Props {
  view: ViewId
  collapsed: boolean
  mobileOpen: boolean
  onOpenMobile: () => void
  onCloseMobile: () => void
  onToggleCollapse: () => void
  onNavigate: (view: ViewId) => void
  backendOnline: boolean | null
  onRetryHealth: () => void
  rosterPendingCount?: number
}

export default function ShellSidebar({
  view,
  collapsed,
  mobileOpen,
  onOpenMobile,
  onCloseMobile,
  onToggleCollapse,
  onNavigate,
  backendOnline,
  onRetryHealth,
  rosterPendingCount = 0,
}: Props) {
  const activeLabel = NAV_ITEMS.find((item) => item.id === view)?.label ?? 'Image Rank'
  const statusClass =
    backendOnline === true
      ? classes.statusOnline
      : backendOnline === null
        ? classes.statusChecking
        : classes.statusOffline

  const handleMobileNavigate = (next: ViewId) => {
    onNavigate(next)
    onCloseMobile()
  }

  return (
    <>
      <AppShell.Header hiddenFrom="sm" className={classes.mobileHeader}>
        <Group h="100%" px="sm" justify="space-between" wrap="nowrap">
          <Group gap="xs" wrap="nowrap" miw={0}>
            <Burger
              opened={mobileOpen}
              onClick={onOpenMobile}
              size="sm"
              color="#f8fafc"
              aria-label="Open navigation"
            />
            <img src="/logo.svg" alt="" className={classes.mobileLogo} />
            <Text fw={600} size="sm" className={classes.brandTitle} truncate>
              {activeLabel}
            </Text>
          </Group>
          <span
            className={`${classes.statusDot} ${statusClass}`}
            title={
              backendOnline === null
                ? 'Checking backend'
                : backendOnline
                  ? 'Backend online'
                  : 'Backend offline'
            }
            aria-hidden="true"
          />
        </Group>
      </AppShell.Header>

      <Drawer
        opened={mobileOpen}
        onClose={onCloseMobile}
        size={260}
        padding={0}
        withCloseButton={false}
        hiddenFrom="sm"
        title="Navigation"
        styles={{ header: { display: 'none' } }}
      >
        <nav aria-label="Primary" className={classes.drawerNav}>
          <SidebarContent
            view={view}
            collapsed={false}
            isMobileDrawer
            onNavigate={handleMobileNavigate}
            onCloseMobile={onCloseMobile}
            backendOnline={backendOnline}
            onRetryHealth={onRetryHealth}
            rosterPendingCount={rosterPendingCount}
          />
        </nav>
      </Drawer>

      <AppShell.Navbar visibleFrom="sm" p={0} withBorder={false} className={classes.navbarSurface}>
        <nav aria-label="Primary" className={classes.railNav}>
          <SidebarContent
            view={view}
            collapsed={collapsed}
            onNavigate={onNavigate}
            onToggleCollapse={onToggleCollapse}
            backendOnline={backendOnline}
            onRetryHealth={onRetryHealth}
            rosterPendingCount={rosterPendingCount}
          />
        </nav>
      </AppShell.Navbar>
    </>
  )
}
