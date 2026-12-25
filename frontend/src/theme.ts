import { createTheme, Drawer, Modal, virtualColor, type MantineColorsTuple } from '@mantine/core'

import classes from './theme.module.css'

const INK_LIGHT: MantineColorsTuple = [
  '#fafafa',
  '#f4f4f5',
  '#e4e4e7',
  '#d4d4d8',
  '#a1a1aa',
  '#52525b',
  '#09090b',
  '#27272a',
  '#18181b',
  '#09090b',
]

const INK_DARK: MantineColorsTuple = [
  '#fafafa',
  '#f4f4f5',
  '#e4e4e7',
  '#e4e4e7',
  '#e4e4e7',
  '#a1a1aa',
  '#71717a',
  '#f4f4f5',
  '#e4e4e7',
  '#3f3f46',
]

/**
 * App theme (Mantine 9.9.2): sleek monochrome black + white palette using a
 * `virtualColor` (`ink`) backed by separate light and dark zinc ramps.
 * Using `virtualColor` ensures Mantine emits `--mantine-color-ink-contrast`
 * per color scheme (`white` in light, `black` in dark) while keeping semantic
 * colors (`red`, `yellow`, `green`) at normal shades `6`/`7`.
 */
export const theme = createTheme({
  primaryColor: 'ink',
  primaryShade: { light: 6, dark: 7 },
  autoContrast: true,
  defaultRadius: 'md',
  fontFamily: 'Inter, system-ui, sans-serif',
  fontFamilyMonospace: '"JetBrains Mono", ui-monospace, monospace',
  headings: {
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  colors: {
    inkLight: INK_LIGHT,
    inkDark: INK_DARK,
    ink: virtualColor({ name: 'ink', light: 'inkLight', dark: 'inkDark' }),
  },
  components: {
    Modal: Modal.extend({
      classNames: {
        title: classes.dialogTitle,
      },
    }),
    Drawer: Drawer.extend({
      classNames: {
        title: classes.dialogTitle,
      },
    }),
  },
})
