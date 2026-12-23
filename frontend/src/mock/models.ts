/** Model catalog fixtures + shared category taxonomy. */

export interface MockModel {
  id: string
  name: string
  provider: string
  pricePerImageUsd: number
  latencySeconds: number
}
/** The one category taxonomy every view shares. */
export const CATEGORIES = ['Portraits', 'Text rendering', 'Landscapes', 'Products', 'Illustration'] as const
export type Category = (typeof CATEGORIES)[number]

/** Offline-fallback catalog: names, providers, and rough prices for known models. */
export const MOCK_MODELS: MockModel[] = [
  {
    id: 'openai/gpt-image-2',
    name: 'GPT Image 2',
    provider: 'OpenAI',
    pricePerImageUsd: 0.13,
    latencySeconds: 42,
  },
  {
    id: 'google/gemini-3-pro-image',
    name: 'Nano Banana Pro',
    provider: 'Google',
    pricePerImageUsd: 0.09,
    latencySeconds: 18,
  },
  {
    id: 'black-forest-labs/flux.2-pro',
    name: 'FLUX.2 Pro',
    provider: 'Black Forest Labs',
    pricePerImageUsd: 0.05,
    latencySeconds: 11,
  },
  {
    id: 'bytedance-seed/seedream-4.5',
    name: 'Seedream 4.5',
    provider: 'ByteDance',
    pricePerImageUsd: 0.046,
    latencySeconds: 9,
  },
  {
    id: 'qwen/qwen-image-3-pro',
    name: 'Qwen Image 3 Pro',
    provider: 'Qwen',
    pricePerImageUsd: 0.04,
    latencySeconds: 8,
  },
  {
    id: 'recraft/recraft-v4.1-flash',
    name: 'Recraft V4.1 Flash',
    provider: 'Recraft',
    pricePerImageUsd: 0.04,
    latencySeconds: 6,
  },
  {
    id: 'x-ai/grok-imagine-image-2.0',
    name: 'Grok Imagine 2.0',
    provider: 'xAI',
    pricePerImageUsd: 0.06,
    latencySeconds: 14,
  },
]