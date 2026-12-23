import type { Category } from './models'

/** Prompt bank fixtures (dev + held-out). */

export interface PromptPreset {
  id: string
  label: string
  category: Category
  prompt: string
}
export interface BankPrompt extends PromptPreset {
  /** Held-out prompts are never tuned against: generation is allowed, tuning comparisons are not. */
  heldOut: boolean
}
export const PROMPT_PRESETS: BankPrompt[] = [
  {
    id: 'portrait-1',
    label: 'Portrait: golden hour',
    category: 'Portraits',
    heldOut: false,
    prompt:
      'Editorial portrait of a fisherwoman in her 60s, golden-hour harbour light, weathered hands mending a net, shallow depth of field, photorealistic',
  },
  {
    id: 'text-1',
    label: 'Text rendering: café sign',
    category: 'Text rendering',
    heldOut: true,
    prompt:
      'Street photograph of a café storefront at dusk, hand-painted sign reading exactly "True North Coffee: est. 2016", warm window glow, wet pavement reflections',
  },
  {
    id: 'landscape-1',
    label: 'Landscape: Banff dawn',
    category: 'Landscapes',
    heldOut: false,
    prompt:
      'Wide alpine landscape at dawn, Moraine Lake turquoise water, snow-capped peaks with alpenglow, pine forest foreground, crisp air, photorealistic',
  },
  {
    id: 'product-1',
    label: 'Product: watch flat lay',
    category: 'Products',
    heldOut: false,
    prompt:
      'Minimal product flat lay of a matte-black chronograph watch on slate, soft directional light, subtle shadow, studio photography',
  },
  {
    id: 'portrait-2',
    label: 'Portrait: studio',
    category: 'Portraits',
    heldOut: true,
    prompt:
      'Studio portrait of a cellist holding her instrument, Rembrandt lighting, deep charcoal backdrop, editorial magazine quality',
  },
  {
    id: 'landscape-2',
    label: 'Landscape: desert road',
    category: 'Landscapes',
    heldOut: false,
    prompt:
      'Empty desert highway at blue hour, single car with headlights, mesas silhouetted, long shadows, cinematic wide shot',
  },
  {
    id: 'illustration-1',
    label: 'Illustration: tiny library',
    category: 'Illustration',
    heldOut: false,
    prompt:
      'Isometric illustration of a tiny library built inside a hollow oak tree, warm lantern light, miniature details, storybook style',
  },
  {
    id: 'text-2',
    label: 'Text rendering: poster',
    category: 'Text rendering',
    heldOut: false,
    prompt:
      'Bauhaus exhibition poster with large headline text "FORM FOLLOWS FUNCTION", red black and cream geometric shapes, print texture',
  },
]