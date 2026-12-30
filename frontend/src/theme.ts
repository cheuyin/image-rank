import { Button, createTheme, Drawer, Kbd, Modal } from '@mantine/core'

import classes from './theme.module.css'

/**
 * App theme (Mantine 9.9.2): uses Mantine's default indigo, gray, and dark
 * palettes with primaryShade kept at 6 in both modes for dark-mode contrast.
 */
export const theme = createTheme({
  primaryColor: 'indigo',
  primaryShade: { light: 6, dark: 6 },
  autoContrast: true,
  defaultRadius: 'md',
  fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
  fontFamilyMonospace: '"JetBrains Mono", ui-monospace, monospace',
  headings: {
    fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
    fontWeight: '700',
  },
  shadows: {
    xs: '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 0.4px 2.3px -0.2px rgba(15, 23, 42, 0.08)',
    sm: '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 0.8px 4.5px -0.4px rgba(15, 23, 42, 0.08)',
    md: '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 1.6px 9px -0.9px rgba(15, 23, 42, 0.08)',
    lg: '0 1px 2.7px 0 rgba(15, 23, 42, 0.04), 0 3.2px 18px -1.8px rgba(15, 23, 42, 0.08)',
    xl: '0 1.1px 4.5px 0 rgba(15, 23, 42, 0.04), 0 5.3px 30px -3px rgba(15, 23, 42, 0.08)',
  },
  components: {
    Button: Button.extend({
      classNames: {
        root: classes.buttonRoot,
      },
    }),
    Kbd: Kbd.extend({
      classNames: {
        root: classes.kbdRoot,
      },
    }),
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
