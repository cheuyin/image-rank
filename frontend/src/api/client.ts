/** Typed API client. The only frontend module that knows endpoint URLs. */

import type { HealthResponse, ImageModel } from '../types'

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  if (!response.ok) {
    throw new Error(`GET ${path} failed (${response.status})`)
  }
  return (await response.json()) as T
}

export function getHealth(): Promise<HealthResponse> {
  return getJson<HealthResponse>('/api/health')
}

export function getImageModels(): Promise<ImageModel[]> {
  return getJson<ImageModel[]>('/api/models')
}
