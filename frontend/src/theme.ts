import { Button, createTheme, Drawer, Kbd, Modal, type MantineColorsTuple } from '@mantine/core'

import classes from './theme.module.css'

/** Perceptually balanced Royal Indigo / Cobalt ramp (hue ~238 deg, shade 6 = #4f46e5). */
const COBALT: MantineColorsTuple = [
  '#eef2ff',
  '#e0e7ff',
  '#c7d2fe',
  '#a5b4fc',
  '#818cf8',
  '#6366f1',
  '#4f46e5',
  '#4338ca',
  '#3730a3',
  '#312e81',
]

/** Cool slate-tinted light neutrals (hue ~220 deg) so light borders and surfaces stay crisp. */
const COOL_GRAY: MantineColorsTuple = [
  '#f8fafc',
  '#f1f5f9',
  '#e2e8f0',
  '#cbd5e1',
  '#94a3b8',
  '#64748b',
  '#475569',
  '#334155',
  '#1e293b',
  '#0f172a',
]

/** Deep obsidian-slate dark ramp (hue ~226 deg) for layered, low-glare dark surfaces. */
const OBSIDIAN_DARK: MantineColorsTuple = [
  '#e2e8f0',
  '#cbd5e1',
  '#94a3b8',
  '#64748b',
  '#2d3548',
  '#22293d',
  '#171c2b',
  '#121622',
  '#0b0d14',
  '#080a10',
]

/**
 * App theme (Mantine 9.9.2): 60-30-10 color-theory palette pairing a pure
 * gallery canvas (60%) and deep obsidian sidebar rail (30%) with a focused
 * Royal Indigo / Cobalt accent (10%) over analogous cool-slate neutrals.
 */
export const theme = createTheme({
  primaryColor: 'cobalt',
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
  colors: {
    cobalt: COBALT,
    gray: COOL_GRAY,
    dark: OBSIDIAN_DARK,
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
