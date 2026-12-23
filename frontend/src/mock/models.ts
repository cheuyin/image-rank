/** Category taxonomy + display names for known model slugs. */

export interface MockModel {
  id: string
  name: string
  provider: string
}
/** The one category taxonomy every view shares. */
export const CATEGORIES = ['Portraits', 'Text rendering', 'Landscapes', 'Products', 'Illustration'] as const
export type Category = (typeof CATEGORIES)[number]

/** Friendly names for slugs the ranked set has used; unknown slugs display their tail. */
export const MOCK_MODELS: MockModel[] = [
  { id: 'openai/gpt-image-2', name: 'GPT Image 2', provider: 'OpenAI' },
  { id: 'google/gemini-nano-banana-3', name: 'Gemini Nano Banana 3', provider: 'Google' },
  { id: 'google/gemini-3-pro-image', name: 'Nano Banana Pro', provider: 'Google' },
  { id: 'black-forest-labs/flux.2-max', name: 'FLUX.2 Max', provider: 'Black Forest Labs' },
  { id: 'black-forest-labs/flux.2-pro', name: 'FLUX.2 Pro', provider: 'Black Forest Labs' },
  { id: 'bytedance-seed/seedream-4.5', name: 'Seedream 4.5', provider: 'ByteDance' },
  { id: 'qwen/qwen-image-3-pro', name: 'Qwen Image 3 Pro', provider: 'Qwen' },
  { id: 'recraft/recraft-v4.1-flash', name: 'Recraft V4.1 Flash', provider: 'Recraft' },
  { id: 'recraft/recraft-v2', name: 'Recraft V2', provider: 'Recraft' },
  { id: 'sourceful/riverflow-v2.7-pro', name: 'Riverflow 2.7 Pro', provider: 'Sourceful' },
  { id: 'meta/muse-image-2', name: 'Muse Image 2', provider: 'Meta' },
  { id: 'x-ai/grok-imagine-image-2.0', name: 'Grok Imagine 2.0', provider: 'xAI' },
]
