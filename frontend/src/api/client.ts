/** Typed API client. The only frontend module that knows endpoint URLs. */

import type {
  GenerationResponse,
  HealthResponse,
  ImageModel,
  PromptResponse,
  RunCreatePayload,
  RunResponse,
} from '../types'

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  if (!response.ok) {
    throw new Error(`GET ${path} failed (${response.status})`)
  }
  return (await response.json()) as T
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`POST ${path} failed (${response.status})${detail ? `: ${detail.slice(0, 200)}` : ''}`)
  }
  return (await response.json()) as T
}

export function getHealth(): Promise<HealthResponse> {
  return getJson<HealthResponse>('/api/health')
}

export function getImageModels(): Promise<ImageModel[]> {
  return getJson<ImageModel[]>('/api/models')
}

export function getPrompts(): Promise<PromptResponse[]> {
  return getJson<PromptResponse[]>('/api/prompts')
}

export function createRun(payload: RunCreatePayload): Promise<RunResponse> {
  return postJson<RunResponse>('/api/runs', payload)
}

export function getRun(runId: string): Promise<RunResponse> {
  return getJson<RunResponse>(`/api/runs/${runId}`)
}

export function listGenerations(runId?: string, limit = 100): Promise<GenerationResponse[]> {
  const query = runId ? `?run_id=${encodeURIComponent(runId)}` : `?limit=${limit}`
  return getJson<GenerationResponse[]>(`/api/generations${query}`)
}
