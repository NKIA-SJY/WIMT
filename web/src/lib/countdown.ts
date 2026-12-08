/** Remaining ms to `target`, measured on the server clock (offset = server_now - local fetch time). */
export function remainingMs(serverNow: string, fetchedAtLocal: number, target: string, nowLocal: number): number {
  const offset = Date.parse(serverNow) - fetchedAtLocal
  return Math.max(0, Date.parse(target) - (nowLocal + offset))
}
