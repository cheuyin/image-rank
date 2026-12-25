import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react'

/**
 * App theme (Chakra v3 createSystem): sleek monochrome black + white
 * palette with semantic tokens so light and dark modes stay crisp.
 */
const config = defineConfig({
  globalCss: {
    '::selection': { background: '#3f3f46', color: '#fafafa' },
    '*::-webkit-scrollbar': { width: '10px', height: '10px' },
    '*::-webkit-scrollbar-thumb': {
      background: '#52525b',
      borderRadius: 'full',
      border: '3px solid transparent',
      backgroundClip: 'padding-box',
    },
    '*::-webkit-scrollbar-track': { background: 'transparent' },
  },
  theme: {
    keyframes: {
      pairIn: {
        from: { opacity: '0', transform: 'translateY(6px)' },
        to: { opacity: '1', transform: 'translateY(0)' },
      },
    },
    tokens: {
      animations: {
        pairIn: { value: 'pairIn 0.18s ease-out' },
      },
      colors: {
        /* Monochrome neutral scale for brand tokens across the app. */
        brand: {
          50: { value: '#fafafa' },
          100: { value: '#f4f4f5' },
          200: { value: '#e4e4e7' },
          300: { value: '#d4d4d8' },
          400: { value: '#a1a1aa' },
          500: { value: '#71717a' },
          600: { value: '#3f3f46' },
          700: { value: '#27272a' },
          800: { value: '#18181b' },
          900: { value: '#09090b' },
          950: { value: '#050506' },
        },
      },
      fonts: {
        heading: { value: 'Inter, system-ui, sans-serif' },
        body: { value: 'Inter, system-ui, sans-serif' },
        mono: { value: '"JetBrains Mono", ui-monospace, monospace' },
      },
    },
    semanticTokens: {
      colors: {
        /* High-contrast inverted monochrome CTA surfaces. */
        primarySolid: {
          value: { base: '#09090b', _dark: '#fafafa' },
        },
        primarySolidFg: {
          value: { base: '#fafafa', _dark: '#09090b' },
        },
        /* Status surfaces that must pass contrast in both color modes. */
        dangerText: {
          value: { base: '{colors.red.600}', _dark: '{colors.red.300}' },
        },
        /* Clean neutral navigation rail matched to the canvas in both modes. */
        sidebarBg: {
          value: { base: '#f4f4f5', _dark: '#0f0f11' },
        },
        sidebarBorder: {
          value: { base: '#e4e4e7', _dark: '#27272a' },
        },
        sidebarFgMuted: {
          value: { base: '#52525b', _dark: '#a1a1aa' },
        },
        sidebarHoverBg: {
          value: { base: 'rgba(9, 9, 11, 0.05)', _dark: 'rgba(255, 255, 255, 0.07)' },
        },
        sidebarActiveBg: {
          value: { base: 'rgba(9, 9, 11, 0.09)', _dark: 'rgba(255, 255, 255, 0.12)' },
        },
        sidebarActiveFg: {
          value: { base: '#09090b', _dark: '#fafafa' },
        },
      },
    },
  },
})

export const system = createSystem(defaultConfig, config)
