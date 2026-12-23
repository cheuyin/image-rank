/** sessionStorage JSON helper: parsed value or caller-provided fallback. */

export function loadJson<T>(key: string, fallback: () => T): T {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback()
  } catch {
    return fallback()
  }
}

export function saveJson(key: string, value: unknown): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full/unavailable: session simply will not persist */
  }
}
