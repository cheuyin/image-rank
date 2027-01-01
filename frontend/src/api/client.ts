/** Typed API client. The only frontend module that knows endpoint URLs. */

import type {
  CatalogModelResponse,
  CostEstimateResponse,
  EvalPairResponse,
  EvalVoteResponse,
  HealthResponse,
  ImageModel,
  LeaderboardResponse,
  ModelOptionsResponse,
  PromptCreatePayload,
  PromptResponse,
  PromptUpdatePayload,
  QualifyPreviewResponse,
  RosterEntryResponse,
  RosterProposalResponse,
  RosterResponse,
  RosterSettingsResponse,
  RosterSettingsUpdatePayload,
  RosterSyncResponse,
  RunResponse,
  TestGenerationCreatePayload,
  TestGenerationResponse,
  VoteRecord,
} from '../types'

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, signal ? { signal } : undefined)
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

async function patchJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`PATCH ${path} failed (${response.status})${detail ? `: ${detail.slice(0, 200)}` : ''}`)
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

export function createPrompt(payload: PromptCreatePayload): Promise<PromptResponse> {
  return postJson<PromptResponse>('/api/prompts', payload)
}

export function updatePrompt(id: string, payload: PromptUpdatePayload): Promise<PromptResponse> {
  return patchJson<PromptResponse>(`/api/prompts/${encodeURIComponent(id)}`, payload)
}

export function generatePromptSample(id: string): Promise<PromptResponse> {
  return postJson<PromptResponse>(`/api/prompts/${encodeURIComponent(id)}/sample`, {})
}

export function listRuns(limit = 20): Promise<RunResponse[]> {
  return getJson<RunResponse[]>(`/api/runs?limit=${limit}`)
}

export function listOpenPairs(limit = 200): Promise<EvalPairResponse[]> {
  return getJson<EvalPairResponse[]>(`/api/eval/pairs?limit=${limit}`)
}

export function createPairsFromRun(runId: string): Promise<EvalPairResponse[]> {
  return postJson<EvalPairResponse[]>('/api/eval/pairs/from-run', { run_id: runId })
}

export function submitVote(pairId: string, record: VoteRecord): Promise<EvalVoteResponse> {
  return postJson<EvalVoteResponse>(`/api/eval/pairs/${pairId}/votes`, {
    vote: record.vote,
    reason_codes: [],
    note: '',
  })
}

export function getLeaderboard(): Promise<LeaderboardResponse> {
  return getJson<LeaderboardResponse>('/api/leaderboard')
}

export function getRoster(): Promise<RosterResponse> {
  return getJson<RosterResponse>('/api/roster')
}

export function updateRosterSettings(
  payload: RosterSettingsUpdatePayload,
): Promise<RosterSettingsResponse> {
  return patchJson<RosterSettingsResponse>('/api/roster/settings', payload)
}

export function getRosterCatalog(options?: {
  require_2k?: boolean
  max_price_usd?: number | null
}): Promise<CatalogModelResponse[]> {
  const params = new URLSearchParams()
  if (options?.require_2k !== undefined) {
    params.set('require_2k', String(options.require_2k))
  }
  if (options && 'max_price_usd' in options) {
    if (options.max_price_usd === null) {
      params.set('uncapped', 'true')
    } else if (options.max_price_usd !== undefined) {
      params.set('max_price_usd', String(options.max_price_usd))
    }
  }
  const qs = params.toString()
  return getJson<CatalogModelResponse[]>(`/api/roster/catalog${qs ? `?${qs}` : ''}`)
}

export function refreshRoster(): Promise<RosterSyncResponse> {
  return postJson<RosterSyncResponse>('/api/roster/refresh', {})
}

export function listProposals(): Promise<RosterProposalResponse[]> {
  return getJson<RosterProposalResponse[]>('/api/roster/proposals')
}

export function previewQualify(proposalId: string): Promise<QualifyPreviewResponse> {
  return getJson<QualifyPreviewResponse>(
    `/api/roster/proposals/${encodeURIComponent(proposalId)}/preview`,
  )
}

export function approveQualify(proposalId: string): Promise<RosterProposalResponse> {
  return postJson<RosterProposalResponse>(
    `/api/roster/proposals/${encodeURIComponent(proposalId)}/approve`,
    {},
  )
}

export function dismissProposal(proposalId: string): Promise<RosterProposalResponse> {
  return postJson<RosterProposalResponse>(
    `/api/roster/proposals/${encodeURIComponent(proposalId)}/dismiss`,
    {},
  )
}

export function retireRosterEntry(entryId: string): Promise<RosterEntryResponse> {
  return postJson<RosterEntryResponse>(
    `/api/roster/entries/${encodeURIComponent(entryId)}/retire`,
    {},
  )
}

export async function voidPair(pairId: string): Promise<void> {
  const response = await fetch(`/api/eval/pairs/${encodeURIComponent(pairId)}/void`, {
    method: 'POST',
  })
  if (!response.ok) {
    throw new Error(`POST /api/eval/pairs/${pairId}/void failed (${response.status})`)
  }
}

export async function deleteVote(pairId: string): Promise<void> {
  const response = await fetch(`/api/eval/pairs/${pairId}/votes`, { method: 'DELETE' })
  if (!response.ok) {
    throw new Error(`DELETE /api/eval/pairs/${pairId}/votes failed (${response.status})`)
  }
}

export function getModelOptions(
  modelSlug: string,
  options?: { refresh?: boolean; signal?: AbortSignal },
): Promise<ModelOptionsResponse> {
  const params = new URLSearchParams({ model: modelSlug })
  if (options?.refresh) params.set('refresh', 'true')
  return getJson<ModelOptionsResponse>(`/api/models/options?${params.toString()}`, options?.signal)
}

export function getModelEstimate(
  params: {
    model: string
    quality?: string | null
    resolution?: string | null
    aspect_ratio?: string | null
  },
  signal?: AbortSignal,
): Promise<CostEstimateResponse> {
  const query = new URLSearchParams({ model: params.model })
  if (params.quality) query.set('quality', params.quality)
  if (params.resolution) query.set('resolution', params.resolution)
  if (params.aspect_ratio) query.set('aspect_ratio', params.aspect_ratio)
  return getJson<CostEstimateResponse>(`/api/models/estimate?${query.toString()}`, signal)
}

export function createTestGeneration(
  payload: TestGenerationCreatePayload,
): Promise<TestGenerationResponse> {
  return postJson<TestGenerationResponse>('/api/test-generations', payload)
}

export function listTestGenerations(limit = 100): Promise<TestGenerationResponse[]> {
  return getJson<TestGenerationResponse[]>(`/api/test-generations?limit=${limit}`)
}

export async function deleteTestGeneration(id: string): Promise<void> {
  const response = await fetch(`/api/test-generations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(
      `DELETE /api/test-generations/${id} failed (${response.status})${detail ? `: ${detail.slice(0, 200)}` : ''}`,
    )
  }
}
