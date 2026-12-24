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
