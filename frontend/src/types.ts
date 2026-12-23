/** Shared API types — mirror backend/src/evalrig/api/schemas.py. */

export interface HealthResponse {
  status: string
  service: string
}

export interface ImageModel {
  id: string
  name: string
  supports_seed: boolean
  input_modalities: string[]
}
