/** Shared mock helpers. */

export function mockImageUrl(seed: string, width = 800, height = 520): string {
  return `https://picsum.photos/seed/${encodeURIComponent(seed)}/${width}/${height}`
}