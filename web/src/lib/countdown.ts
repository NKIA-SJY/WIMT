/** Remaining ms to `target`, measured on the server clock (offset = server_now - local fetch time). */
export function remainingMs(serverNow: string, fetchedAtLocal: number, target: string, nowLocal: number): number {
  const offset = Date.parse(serverNow) - fetchedAtLocal
  return Math.max(0, Date.parse(target) - (nowLocal + offset))
}

/** "16일 08:12:41", or "08:12:41" under a day. */
export function formatRemaining(ms: number): string {
  const s = Math.floor(ms / 1000)
  const p = (n: number) => String(n).padStart(2, '0')
  const hms = `${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`
  const d = Math.floor(s / 86400)
  return d > 0 ? `${d}일 ${hms}` : hms
}
