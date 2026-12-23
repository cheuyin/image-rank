/** Container: owns fetching/state, delegates rendering to components. */

import { useCallback, useEffect, useState } from 'react'

import { getHealth, getImageModels } from './api/client'
import ModelList from './components/ModelList'
import type { HealthResponse, ImageModel } from './types'

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [models, setModels] = useState<ImageModel[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [healthData, modelData] = await Promise.all([getHealth(), getImageModels()])
      setHealth(healthData)
      setModels(modelData)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <main className="app">
      <header>
        <h1>image-eval-rig</h1>
        <p className="muted">
          Backend:{' '}
          {health ? (
            <span className="ok">
              {health.service} — {health.status}
            </span>
          ) : (
            'unreachable'
          )}
        </p>
      </header>

      {error && (
        <div className="error" role="alert">
          <p>{error}</p>
          <p className="muted">Is the backend running on port 8000? See README.</p>
          <button type="button" onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}

      <section>
        <h2>Image models ({models.length})</h2>
        {loading ? <p className="muted">Loading…</p> : <ModelList models={models} />}
      </section>
    </main>
  )
}
