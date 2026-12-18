/**
 * Union merge used when a browser holds entries the shared row does not have yet.
 *
 * The remote list is the base. A local item is rescued (appended) only when its id
 * is missing from the remote list and was never seen in the remote list before by
 * this browser. That covers a device that collected entries while it could not
 * publish them, and it still lets a deletion made on another device stick: an item
 * this browser has already seen in the row is not put back once the row drops it.
 * Nothing is ever removed here, so the merge can only grow the list.
 */
export function mergeMissingById<T extends { id?: string }>(
  remote: T[] | undefined,
  local: T[],
  knownRemoteIds?: Set<string> | null,
  allowRescue = true
): { merged: T[]; added: number } {
  const base = Array.isArray(remote) ? remote : []
  if (!allowRescue) return { merged: base, added: 0 }
  const seenRemote = new Set(base.map((item) => item.id))
  const rescue = local.filter(
    (item) => item.id && !seenRemote.has(item.id) && !(knownRemoteIds && knownRemoteIds.has(item.id))
  )
  if (rescue.length === 0) return { merged: base, added: 0 }
  return { merged: [...base, ...rescue], added: rescue.length }
}

const SEEN_PREFIX = 'thanafus-sync-seen-'

/** Ids this browser has already seen in the shared row, per bucket. Null when never recorded. */
export function loadSeenIds(bucket: string): Set<string> | null {
  try {
    const raw = localStorage.getItem(SEEN_PREFIX + bucket)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return null
    return new Set(parsed.filter((id): id is string => typeof id === 'string'))
  } catch {
    return null
  }
}

export function saveSeenIds(bucket: string, ids: (string | undefined)[]): void {
  try {
    localStorage.setItem(SEEN_PREFIX + bucket, JSON.stringify(ids.filter((id): id is string => Boolean(id))))
  } catch {
    // storage unavailable or full; the rescue simply runs again next load
  }
}

/** A clear wipes every copy that was made before it, on every device. */
export const CLEARED_AT_KEY = 'thanafus-cleared-at'
export const LAST_PUSH_KEY = 'thanafus-last-push'

export function readStoredTime(key: string): number {
  try {
    const raw = localStorage.getItem(key)
    return raw ? Number(raw) || 0 : 0
  } catch {
    return 0
  }
}

export function writeStoredTime(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value))
  } catch {
    // storage unavailable; the next load simply rescues again
  }
}

/**
 * True when this browser may still contribute local entries. A clear recorded in the
 * shared row invalidates every local copy older than it, including one on a device that
 * has never synced, so a deleted entry cannot be pushed back by a stale browser.
 */
export function canRescueLocalEntries(remoteClearedAt?: number | null): boolean {
  const cleared = Number(remoteClearedAt ?? 0) || 0
  if (!cleared) return true
  const lastPush = readStoredTime(LAST_PUSH_KEY)
  const localClear = readStoredTime(CLEARED_AT_KEY)
  return cleared <= Math.max(lastPush, localClear)
}
