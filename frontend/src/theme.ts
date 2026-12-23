import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react'

/**
 * App theme (Chakra v3 createSystem). Semantic/design tokens only —
 * components should prefer semantic tokens (bg.subtle, fg.muted, …) so
 * light/dark mode both work without per-component color logic.
 */
const config = defineConfig({
  theme: {
    tokens: {
      colors: {
        brand: {
          50: { value: '#f0fdfa' },
          100: { value: '#ccfbf1' },
          200: { value: '#99f6e4' },
          300: { value: '#5eead4' },
          400: { value: '#2dd4bf' },
          500: { value: '#14b8a6' },
          600: { value: '#0d9488' },
          700: { value: '#0f766e' },
          800: { value: '#115e59' },
          900: { value: '#134e4a' },
          950: { value: '#042f2e' },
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
        /* Solid primary surfaces: white text on brand.600 measures 3.7:1
           (detector F59); 700 passes WCAG AA in both color modes. Palette
           roles: brand=primary, green/blue/red=status, purple=seed, orange=mock. */
        primarySolid: {
          value: { base: '{colors.brand.700}', _dark: '{colors.brand.700}' },
        },
        /* Status surfaces that must pass contrast in BOTH color modes (N7):
           static dark backgrounds broke in light mode. */
        heldOutBg: {
          value: { base: '{colors.orange.50}', _dark: '{colors.orange.950}' },
        },
        heldOutBorder: {
          value: { base: '{colors.orange.300}', _dark: '{colors.orange.800}' },
        },
        heldOutFg: {
          value: { base: '{colors.orange.900}', _dark: '{colors.orange.100}' },
        },
        dangerText: {
          value: { base: '{colors.red.600}', _dark: '{colors.red.300}' },
        },
      },
    },
  },
})

export const system = createSystem(defaultConfig, config)
