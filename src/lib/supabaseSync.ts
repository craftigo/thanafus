import { supabase } from '@/utils/supabase'
import { LAST_PUSH_KEY, readStoredTime, writeStoredTime } from '@/lib/stateMerge'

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
  mediaAccessCode?: string
  updatedAt?: number
  clearedAt?: number
}

let tableMissing = false
let lastRemoteError: string | null = null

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
    if (error || !data || typeof data !== 'object') return null
    const payload = data as SyncableFestData
    return Object.keys(payload).length > 0 ? payload : null
  } catch {
    return null
  }
}

/** What a visitor who is not signed in may read: the public view of the fest. */
export async function fetchPublicSnapshot(): Promise<SyncableFestData | null> {
  if (!supabase) return null
  try {
    const { data, error } = await supabase.rpc('public_snapshot')
    if (error || !data || typeof data !== 'object') return null
    const payload = data as SyncableFestData
    return Object.keys(payload).length > 0 ? payload : null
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
    const clearedAt = (data as { cleared_at?: string | null }).cleared_at
    return { ...payload, clearedAt: clearedAt ? Date.parse(clearedAt) : undefined }
  } catch (err) {
    lastRemoteError = err instanceof Error ? err.message : 'Network error reading database'
    console.warn('[Supabase] fetchRemoteFestState exception:', err)
    return null
  }
}

export async function pushRemoteFestState(
  payload: SyncableFestData,
  updatedAt = Date.now(),
  allowRetry = true,
): Promise<boolean> {
  if (!supabase || tableMissing) return false
  if (!(await hasSession())) return false
  try {
    const { data, error } = await supabase.rpc('save_state', {
      p_payload: { ...payload, updatedAt },
      p_client_last_push: new Date(readStoredTime(LAST_PUSH_KEY)).toISOString(),
    })
    if (error) {
      if (error.code === '42P01') {
        tableMissing = true
      }
      console.warn('[Supabase] pushRemoteFestState failed:', error)
      return false
    }
    const result = data as { ok?: boolean; reason?: string; clearedAt?: string } | null
    if (!result?.ok) {
      // A clear made in the database (not from this browser) refuses every push from a
      // browser whose last push is older than it, and that browser could never catch up.
      // Take the clear's own stamp, then try once more with the copy it already holds.
      if (allowRetry && result?.reason === 'stale' && result.clearedAt) {
        const cleared = Date.parse(result.clearedAt)
        if (!Number.isNaN(cleared)) {
          writeStoredTime(LAST_PUSH_KEY, cleared + 1000)
          return pushRemoteFestState(payload, updatedAt, false)
        }
      }
      return false
    }
    writeStoredTime(LAST_PUSH_KEY, updatedAt)
    return true
  } catch (err) {
    console.warn('[Supabase] pushRemoteFestState exception:', err)
    return false
  }
}

/** A clear writes the payload and stamps cleared_at, which no client push can overwrite. */
export async function clearRemoteFestState(payload: SyncableFestData): Promise<boolean> {
  if (!supabase) return false
  try {
    const { data, error } = await supabase.rpc('clear_state', { p_payload: payload })
    if (error) return false
    const result = data as { ok?: boolean; clearedAt?: string } | null
    if (!result?.ok) return false
    const clearedMs = result.clearedAt ? Date.parse(result.clearedAt) : Date.now()
    writeStoredTime(LAST_PUSH_KEY, clearedMs + 1000)
    return true
  } catch {
    return false
  }
}

