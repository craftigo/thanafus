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
  knownRemoteIds?: Set<string> | null
): { merged: T[]; added: number } {
  const base = Array.isArray(remote) ? remote : []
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
