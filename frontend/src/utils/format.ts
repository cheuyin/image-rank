/** Single currency/number formatting conventions for the whole UI (F52). */

/** Standard money: $1.23 */
export function formatMoney(usd: number): string {
  return `$${usd.toFixed(2)}`
}

/** Per-image prices are sub-cent to dimes: three decimals keep them distinct. */
export function formatPerImage(usd: number): string {
  return `$${usd.toFixed(3)}`
}

/** Latency in seconds: 42s / 1.5s (one decimal max, recorded ms are noisy) */
export function formatLatency(seconds: number): string {
  return `${Number(seconds.toFixed(1))}s`
}

/** Relative age label for history cards (e.g. "just now", "5m ago", "2h ago", "3d ago"). */
export function formatRelativeAge(iso: string, nowMs = Date.now()): string {
  const createdMs = Date.parse(iso)
  if (Number.isNaN(createdMs)) return '–'
  const diffSec = Math.max(0, Math.floor((nowMs - createdMs) / 1000))
  if (diffSec < 60) return 'just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDays = Math.floor(diffHr / 24)
  return `${diffDays}d ago`
}

/** Remaining retention countdown (e.g. "expires in 6d", "expires in 12h", "expiring soon"). */
export function formatExpiryCountdown(expiresIso: string, nowMs = Date.now()): string {
  const expiresMs = Date.parse(expiresIso)
  if (Number.isNaN(expiresMs)) return '–'
  const diffSec = Math.floor((expiresMs - nowMs) / 1000)
  if (diffSec < 3600) return 'expiring soon'
  const diffHr = Math.floor(diffSec / 3600)
  if (diffHr < 24) return `expires in ${diffHr}h`
  const diffDays = Math.floor(diffHr / 24)
  return `expires in ${diffDays}d`
}

/** Format per-token billing rates cleanly without scientific notation. */
export function formatTokenRate(usdPerToken: number): string {
  const trimmed = usdPerToken.toFixed(8).replace(/0+$/, '').replace(/\.$/, '')
  return `$${trimmed}/tok`
}
