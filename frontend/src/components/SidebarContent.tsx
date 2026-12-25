/** Shared navigation rail body used by both desktop sidebar and mobile drawer. */

import {
  ActionIcon,
  Badge,
  Box,
  Group,
  Indicator,
  NavLink,
  ScrollArea,
  Stack,
  Text,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core'
import {
  LuMoon,
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuRotateCw,
  LuSun,
  LuX,
} from 'react-icons/lu'

import { NAV_ITEMS } from './navItems'
import type { ViewId } from '../hooks/useHashView'
import classes from './SidebarContent.module.css'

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
  const { setColorScheme } = useMantineColorScheme()
  const computedColorScheme = useComputedColorScheme('dark', { getInitialValueInEffect: true })
  const isDark = computedColorScheme === 'dark'
  const toggleColorScheme = () => setColorScheme(isDark ? 'light' : 'dark')

  const statusLabel =
    backendOnline === null
      ? 'Checking backend'
      : backendOnline
        ? 'Backend online'
        : 'Backend offline'
  const statusClass =
    backendOnline === true
      ? classes.statusOnline
      : backendOnline === null
        ? classes.statusChecking
        : classes.statusOffline

  return (
    <Box className={classes.root}>
      <Box className={classes.header}>
        {collapsed ? (
          <Stack gap="xs" align="center">
            <img src="/logo.svg" alt="" className={classes.logo} />
            <span className="sr-only">Image Rank</span>
            {onToggleCollapse && (
              <Tooltip label="Expand sidebar" position="right" openDelay={120}>
                <ActionIcon
                  variant="default"
                  size="sm"
                  className={classes.railAction}
                  aria-label="Expand sidebar"
                  onClick={onToggleCollapse}
                >
                  <LuPanelLeftOpen size={15} aria-hidden="true" />
                </ActionIcon>
              </Tooltip>
            )}
          </Stack>
        ) : (
          <Group justify="space-between" wrap="nowrap" gap="xs">
            <Group gap="xs" wrap="nowrap" miw={0}>
              <img src="/logo.svg" alt="" className={classes.logo} />
              <Stack gap={0} miw={0}>
                <Text fw={600} size="sm" className={classes.brandTitle} truncate>
                  Image Rank
                </Text>
                <Text size="xs" className={classes.subtitle} truncate>
                  Local image eval rig
                </Text>
              </Stack>
            </Group>
            {isMobileDrawer && onCloseMobile ? (
              <ActionIcon
                variant="default"
                size="sm"
                className={classes.railAction}
                aria-label="Close navigation"
                onClick={onCloseMobile}
              >
                <LuX size={15} aria-hidden="true" />
              </ActionIcon>
            ) : (
              onToggleCollapse && (
                <Tooltip label="Collapse sidebar" position="right" openDelay={120}>
                  <ActionIcon
                    variant="default"
                    size="sm"
                    className={classes.railAction}
                    aria-label="Collapse sidebar"
                    onClick={onToggleCollapse}
                  >
                    <LuPanelLeftClose size={15} aria-hidden="true" />
                  </ActionIcon>
                </Tooltip>
              )
            )}
          </Group>
        )}
      </Box>

      <ScrollArea className={classes.navScroll}>
        <Tooltip.Group openDelay={120}>
          <Stack gap={4} className={classes.navSection} align={collapsed ? 'center' : 'stretch'}>
            {!collapsed && (
              <Text size="xs" fw={600} className={classes.sectionLabel}>
                Workspace
              </Text>
            )}
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = view === item.id
              const pending = item.id === 'roster' ? rosterPendingCount : 0
              const tooltipText = pending > 0 ? `${item.label} (${pending} pending)` : item.label

              if (collapsed) {
                return (
                  <Tooltip key={item.id} label={tooltipText} position="right">
                    <Indicator color="yellow" size={8} offset={4} disabled={pending === 0}>
                      <ActionIcon
                        size="lg"
                        variant={active ? 'filled' : 'default'}
                        className={active ? classes.railActionActive : classes.railAction}
                        aria-label={tooltipText}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => onNavigate(item.id)}
                      >
                        <Icon size={18} aria-hidden="true" />
                      </ActionIcon>
                    </Indicator>
                  </Tooltip>
                )
              }

              return (
                <NavLink
                  key={item.id}
                  active={active}
                  variant="filled"
                  autoContrast
                  label={item.label}
                  leftSection={<Icon size={18} aria-hidden="true" />}
                  rightSection={
                    pending > 0 ? (
                      <Badge size="xs" color="yellow" autoContrast>
                        {pending}
                      </Badge>
                    ) : undefined
                  }
                  className={classes.navLink}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onNavigate(item.id)}
                />
              )
            })}
          </Stack>
        </Tooltip.Group>
      </ScrollArea>

      <Box className={classes.footer}>
        <span className="sr-only" aria-live="polite">
          {backendOnline === null
            ? 'Checking backend connection'
            : backendOnline
              ? 'Backend online'
              : 'Backend offline. The ranking queue needs the backend.'}
        </span>

        {collapsed ? (
          <Tooltip.Group openDelay={120}>
            <Stack gap="xs" align="center">
              <Tooltip
                label={backendOnline === false ? 'Backend offline (click to retry)' : statusLabel}
                position="right"
              >
                <ActionIcon
                  size="sm"
                  variant="default"
                  className={classes.railAction}
                  aria-label={backendOnline === false ? 'Retry backend connection' : statusLabel}
                  onClick={backendOnline === false ? onRetryHealth : undefined}
                >
                  <span className={`${classes.statusDot} ${statusClass}`} aria-hidden="true" />
                </ActionIcon>
              </Tooltip>
              <Tooltip
                label={isDark ? 'Light mode (Mod+J)' : 'Dark mode (Mod+J)'}
                position="right"
              >
                <ActionIcon
                  size="sm"
                  variant="default"
                  className={classes.railAction}
                  aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                  aria-pressed={isDark}
                  onClick={toggleColorScheme}
                >
                  {isDark ? <LuSun size={15} aria-hidden="true" /> : <LuMoon size={15} aria-hidden="true" />}
                </ActionIcon>
              </Tooltip>
            </Stack>
          </Tooltip.Group>
        ) : (
          <Stack gap="xs">
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <Group gap="xs" wrap="nowrap" miw={0}>
                <span className={`${classes.statusDot} ${statusClass}`} aria-hidden="true" />
                <Text size="xs" fw={500} className={classes.statusText} truncate>
                  {statusLabel}
                </Text>
              </Group>
              {backendOnline === false && (
                <ActionIcon
                  size="sm"
                  variant="default"
                  className={classes.railAction}
                  aria-label="Retry backend connection"
                  onClick={onRetryHealth}
                >
                  <LuRotateCw size={14} aria-hidden="true" />
                </ActionIcon>
              )}
            </Group>
            {backendOnline === false && (
              <Text size="xs" className={classes.subtitle}>
                Start the backend with ./start.sh, then retry.
              </Text>
            )}
            <Group justify="space-between" wrap="nowrap">
              <Text size="xs" className={classes.subtitle}>
                {isDark ? 'Dark theme' : 'Light theme'}
              </Text>
              <Tooltip label="Toggle theme (Mod+J)" position="right" openDelay={120}>
                <ActionIcon
                  size="sm"
                  variant="default"
                  className={classes.railAction}
                  aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                  aria-pressed={isDark}
                  onClick={toggleColorScheme}
                >
                  {isDark ? <LuSun size={15} aria-hidden="true" /> : <LuMoon size={15} aria-hidden="true" />}
                </ActionIcon>
              </Tooltip>
            </Group>
          </Stack>
        )}
      </Box>
    </Box>
  )
}
