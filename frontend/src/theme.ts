import { createTheme, Drawer, Modal } from '@mantine/core'

import classes from './theme.module.css'

/**
 * App theme (Mantine 9.9.2): sleek monochrome black + white palette using a
 * neutral zinc ramp (`ink`). Shade 9 in light mode and shade 1 in dark mode
 * give inverted high-contrast filled controls with `autoContrast`.
 */
export const theme = createTheme({
  primaryColor: 'ink',
  primaryShade: { light: 9, dark: 1 },
  autoContrast: true,
  defaultRadius: 'md',
  fontFamily: 'Inter, system-ui, sans-serif',
  fontFamilyMonospace: '"JetBrains Mono", ui-monospace, monospace',
  headings: {
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  colors: {
    ink: [
      '#fafafa',
      '#f4f4f5',
      '#e4e4e7',
      '#d4d4d8',
      '#a1a1aa',
      '#71717a',
      '#52525b',
      '#3f3f46',
      '#18181b',
      '#09090b',
    ],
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
