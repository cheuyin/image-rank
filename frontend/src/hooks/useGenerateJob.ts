/** Mock generation job lifecycle: timer owned here, cleaned up on unmount (N5). */

import { useEffect, useRef, useState } from 'react'

export function useGenerateJob() {
  const [generating, setGenerating] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    },
    [],
  )

  function start(durationMs: number, onComplete: () => void) {
    setGenerating(true)
    timerRef.current = setTimeout(() => {
      setGenerating(false)
      onComplete()
    }, durationMs)
  }

  function cancel() {
    if (timerRef.current) clearTimeout(timerRef.current)
    setGenerating(false)
  }

  return { generating, start, cancel }
}
