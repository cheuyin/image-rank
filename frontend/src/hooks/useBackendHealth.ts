/** Backend health probe: null while checking, then online/offline + retry. */

import { useCallback, useEffect, useState } from 'react'

import { getHealth } from '../api/client'

export function useBackendHealth() {
  const [online, setOnline] = useState<boolean | null>(null)

  const check = useCallback(() => {
    getHealth()
      .then(() => setOnline(true))
      .catch(() => setOnline(false))
  }, [])

  useEffect(() => {
    check()
  }, [check])

  return { online, retry: check }
}
