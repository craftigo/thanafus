import { supabase } from '@/utils/supabase'
import { CLEARED_AT_KEY, LAST_PUSH_KEY, readStoredTime, writeStoredTime } from '@/lib/stateMerge'

const STATE_ROW_ID = 'main'

export interface SyncableFestData {
  colleges?: unknown[]
  participants?: unknown[]
  events?: unknown[]
  registrations?: unknown[]
  schedule?: unknown[]
  programs?: unknown[]
  scheduleSettings?: unknown
  judges?: unknown[]
  scores?: unknown[]
  resultVersions?: unknown[]
  penalties?: unknown[]
  appeals?: unknown[]
  replacements?: unknown[]
  tasks?: unknown[]
  committeeMembers?: unknown[]
  news?: unknown[]
  certificates?: unknown[]
  announcements?: unknown[]
  users?: unknown[]
  tickets?: unknown[]
  incidents?: unknown[]
  participationLimits?: unknown
  registrationOpen?: boolean
  /** Registration open/closed per gateway: { "Gateway 1 · Azhiyur": false }. */
  registrationGateways?: Record<string, boolean>
  judgeScoringOpen?: boolean
  mediaAccessCode?: string
  updatedAt?: number
  clearedAt?: number
}

let tableMissing = false
let lastRemoteError: string | null = null

function parseTimestamp(raw: unknown): number | undefined {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : undefined
  if (typeof raw === 'string' && raw.trim()) {
    const ms = Date.parse(raw)
    return Number.isNaN(ms) ? undefined : ms
  }
  return undefined
}

export function getLastRemoteSyncError(): string | null {
  return lastRemoteError
}

export function resetRemoteSyncError(): void {
  lastRemoteError = null
  tableMissing = false
}

async function hasSession(): Promise<boolean> {
  if (!supabase) return false
  try {
    const { data } = await supabase.auth.getSession()
    return Boolean(data.session)
  } catch {
    return false
  }
}

/** What a signed-in leader may read: the fest plus only their own college's data. */
export async function fetchLeaderSnapshot(): Promise<SyncableFestData | null> {
  if (!supabase) return null
  try {
    const { data, error } = await supabase.rpc('leader_snapshot')
    if (error) {
      // A refused read is not an empty college. Keep the reason so the page can say
      // what went wrong instead of printing zeros as if they were the roster.
      lastRemoteError = error.message || error.code || 'Leader view read failed'
      console.warn('[Supabase] fetchLeaderSnapshot failed:', error)
      return null
    }
    if (!data || typeof data !== 'object') {
      lastRemoteError = 'The leader view came back empty'
      return null
    }
    const raw = data as SyncableFestData & { clearedAt?: unknown }
    const payload = { ...raw } as SyncableFestData
    payload.clearedAt = parseTimestamp(raw.clearedAt)
    if (Object.keys(payload).length === 0) {
      lastRemoteError = 'The leader view came back empty'
      return null
    }
    lastRemoteError = null
    return payload
  } catch (err) {
    lastRemoteError = err instanceof Error ? err.message : 'Network error reading the leader view'
    console.warn('[Supabase] fetchLeaderSnapshot exception:', err)
    return null
  }
}

/**
 * What a signed-in judge may read: the programs assigned to them, the entries in those
 * programs by code letter, and the scores already recorded for them. No student names.
 */
export async function fetchJudgeSnapshot(): Promise<SyncableFestData | null> {
  if (!supabase) return null
  try {
    const { data, error } = await supabase.rpc('judge_snapshot')
    if (error) {
      // A refused read is not an empty program list. Keep the reason so the page can say
      // what went wrong instead of showing "No programs loaded yet" as if it were true.
      lastRemoteError = error.message || error.code || 'Judge view read failed'
      console.warn('[Supabase] fetchJudgeSnapshot failed:', error)
      return null
    }
    if (!data || typeof data !== 'object') {
      lastRemoteError = 'The judge view came back empty'
      return null
    }
    const raw = data as SyncableFestData & { clearedAt?: unknown }
    const payload = { ...raw } as SyncableFestData
    payload.clearedAt = parseTimestamp(raw.clearedAt)
    lastRemoteError = null
    return payload
  } catch (err) {
    lastRemoteError = err instanceof Error ? err.message : 'Network error reading the judge view'
    console.warn('[Supabase] fetchJudgeSnapshot exception:', err)
    return null
  }
}

/** What a visitor who is not signed in may read: the public view of the fest. */
export async function fetchPublicSnapshot(): Promise<SyncableFestData | null> {
  if (!supabase) return null
  try {
    const { data, error } = await supabase.rpc('public_snapshot')
    if (error) {
      lastRemoteError = error.message || error.code || 'Public view read failed'
      console.warn('[Supabase] fetchPublicSnapshot failed:', error)
      return null
    }
    if (!data || typeof data !== 'object') {
      lastRemoteError = 'The public view came back empty'
      return null
    }
    const raw = data as SyncableFestData & { clearedAt?: unknown }
    const payload = { ...raw } as SyncableFestData
    payload.clearedAt = parseTimestamp(raw.clearedAt)
    if (Object.keys(payload).length === 0) {
      lastRemoteError = 'The public view came back empty'
      return null
    }
    lastRemoteError = null
    return payload
  } catch (err) {
    lastRemoteError = err instanceof Error ? err.message : 'Network error reading the public view'
    console.warn('[Supabase] fetchPublicSnapshot exception:', err)
    return null
  }
}

/**
 * The row's version, without the row.
 *
 * Every write bumps fest_state.updated_at, so this number is all a poll needs to know
 * whether anything changed. It is a few dozen bytes instead of the whole payload, which
 * is what lets the page tick keep running without re-downloading the fest every beat.
 *
 * Returns null when the database does not answer or does not have the function yet; the
 * caller then falls back to reading the payload on every tick, exactly as before.
 */
let versionCheckUnavailable = false

export async function fetchStateVersion(): Promise<number | null> {
  if (!supabase || versionCheckUnavailable) return null
  try {
    const { data, error } = await supabase.rpc('state_version')
    if (error) {
      // An older database has no state_version(): stop asking on every tick.
      if (/could not find the function|does not exist/i.test(`${error.message ?? ''} ${error.code ?? ''}`)) {
        versionCheckUnavailable = true
      }
      return null
    }
    if (data === null || data === undefined) return null
    const raw = typeof data === 'object' ? (data as { updatedAt?: unknown }).updatedAt : data
    return parseTimestamp(raw) ?? null
  } catch {
    return null
  }
}

export async function fetchRemoteFestState(): Promise<SyncableFestData | null> {
  if (!supabase || tableMissing) return null
  if (!(await hasSession())) {
    lastRemoteError = 'No active Supabase login session'
    return null
  }
  try {
    const { data, error } = await supabase
      .from('fest_state')
      .select('data, updated_at, cleared_at')
      .eq('id', STATE_ROW_ID)
      .maybeSingle()

    if (error) {
      lastRemoteError = error.message || error.code || 'Database read failed'
      if (error.code === '42P01') {
        tableMissing = true
      }
      console.warn('[Supabase] fetchRemoteFestState failed:', error)
      return null
    }
    lastRemoteError = null
    if (!data || !data.data || typeof data.data !== 'object') return null
    const payload = data.data as SyncableFestData
    if (Object.keys(payload).length === 0) return null
    const clearedAt = parseTimestamp((data as { cleared_at?: string | null }).cleared_at)
    const sqlUpdatedAt = parseTimestamp((data as { updated_at?: string | null }).updated_at)
    const mergedUpdatedAt = Math.max(payload.updatedAt ?? 0, sqlUpdatedAt ?? 0) || undefined
    return { ...payload, updatedAt: mergedUpdatedAt, clearedAt }
  } catch (err) {
    lastRemoteError = err instanceof Error ? err.message : 'Network error reading database'
    console.warn('[Supabase] fetchRemoteFestState exception:', err)
    return null
  }
}

export interface PushResult {
  ok: boolean
  /** 'cleared' means the shared row was cleared after this browser's copy was made. */
  reason?: string
  clearedAt?: number
}

export async function pushRemoteFestState(
  payload: SyncableFestData,
  updatedAt = Date.now(),
): Promise<PushResult> {
  if (!supabase || tableMissing) return { ok: false }
  if (!(await hasSession())) return { ok: false }
  try {
    // The clear this browser's copy was built from. The server refuses a payload whose
    // clear is older than the row's, so a browser holding a copy from before a clear can
    // never write its entries back, however new its own timestamp looks.
    const clearedStamp = readStoredTime(CLEARED_AT_KEY)
    const lastPushStamp = readStoredTime(LAST_PUSH_KEY)
    const { data, error } = await supabase.rpc('save_state', {
      p_payload: { ...payload, updatedAt },
      p_client_last_push: lastPushStamp ? new Date(lastPushStamp).toISOString() : null,
      p_client_cleared_at: clearedStamp ? new Date(clearedStamp).toISOString() : null,
    })
    if (error) {
      lastRemoteError = error.message || error.code || 'Database save failed'
      if (error.code === '42P01') {
        tableMissing = true
      }
      console.warn('[Supabase] pushRemoteFestState failed:', error)
      return { ok: false }
    }
    const result = data as { ok?: boolean; reason?: string; clearedAt?: string } | null
    if (!result?.ok) {
      // Never re-send a copy the row already refused: that is how an old board came back.
      const cleared = parseTimestamp(result?.clearedAt)
      if (result?.reason) {
        lastRemoteError = `Save refused by server (${result.reason})`
      }
      return {
        ok: false,
        reason: result?.reason,
        clearedAt: cleared,
      }
    }
    lastRemoteError = null
    writeStoredTime(LAST_PUSH_KEY, updatedAt)
    return { ok: true }
  } catch (err) {
    lastRemoteError = err instanceof Error ? err.message : 'Network error saving database'
    console.warn('[Supabase] pushRemoteFestState exception:', err)
    return { ok: false }
  }
}

/** A clear writes the payload and stamps cleared_at, which no client push can overwrite. */
export async function clearRemoteFestState(payload: SyncableFestData): Promise<boolean> {
  if (!supabase) return false
  try {
    const { data, error } = await supabase.rpc('clear_state', { p_payload: payload })
    if (error) {
      lastRemoteError = error.message || error.code || 'Clear failed'
      return false
    }
    const result = data as { ok?: boolean; clearedAt?: string } | null
    if (!result?.ok) return false
    const clearedMs = parseTimestamp(result.clearedAt) ?? Date.now()
    writeStoredTime(CLEARED_AT_KEY, clearedMs)
    writeStoredTime(LAST_PUSH_KEY, clearedMs + 1000)
    lastRemoteError = null
    return true
  } catch {
    return false
  }
}

