/** Generation job polling: POST already happened; poll the run to a terminal
 * state. Cancel stops polling locally only (the server run keeps going). */

import { useCallback, useEffect, useRef, useState } from 'react'

import { getRun } from '../api/client'
import type { RunResponse } from '../types'

const POLL_INTERVAL_MS = 2000

export function useGenerateJob() {
  const [generating, setGenerating] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stop = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null
    setGenerating(false)
  }, [])

  useEffect(() => stop, [stop])

  const poll = useCallback(
    (runId: string, onDone: (run: RunResponse) => void, onError?: (error: unknown) => void) => {
      if (timerRef.current) clearInterval(timerRef.current)
      setGenerating(true)
      timerRef.current = setInterval(() => {
        getRun(runId)
          .then((run) => {
            if (run.status === 'completed' || run.status === 'failed') {
              stop()
              onDone(run)
            }
          })
          .catch((error: unknown) => {
            stop()
            onError?.(error)
          })
      }, POLL_INTERVAL_MS)
    },
    [stop],
  )

  return { generating, poll, cancel: stop }
}
