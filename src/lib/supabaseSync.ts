import { supabase } from '@/utils/supabase'
import { LAST_PUSH_KEY, writeStoredTime } from '@/lib/stateMerge'

const STATE_ROW_ID = 'main'

export interface SyncableFestData {
  colleges?: unknown[]
  participants?: unknown[]
  events?: unknown[]
  registrations?: unknown[]
  schedule?: unknown[]
  judges?: unknown[]
  scores?: unknown[]
  resultVersions?: unknown[]
  penalties?: unknown[]
  appeals?: unknown[]
  replacements?: unknown[]
  tasks?: unknown[]
  news?: unknown[]
  certificates?: unknown[]
  announcements?: unknown[]
  users?: unknown[]
  tickets?: unknown[]
  incidents?: unknown[]
  participationLimits?: unknown
  registrationOpen?: boolean
  updatedAt?: number
  clearedAt?: number
}

let tableMissing = false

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
  if (!(await hasSession())) return null
  try {
    const { data, error } = await supabase
      .from('fest_state')
      .select('data, updated_at')
      .eq('id', STATE_ROW_ID)
      .maybeSingle()

    if (error) {
      if (error.code === '42P01' || error.message?.includes('fest_state')) {
        tableMissing = true
      }
      return null
    }
    if (!data || !data.data || typeof data.data !== 'object') return null
    const payload = data.data as SyncableFestData
    if (Object.keys(payload).length === 0) return null
    return payload
  } catch {
    return null
  }
}

export async function pushRemoteFestState(
  payload: SyncableFestData,
  updatedAt = Date.now()
): Promise<boolean> {
  if (!supabase || tableMissing) return false
  if (!(await hasSession())) return false
  try {
    const { error } = await supabase
      .from('fest_state')
      .upsert(
        {
          id: STATE_ROW_ID,
          data: { ...payload, updatedAt },
          updated_at: new Date(updatedAt).toISOString(),
        },
        { onConflict: 'id' }
      )
    if (error) {
      if (error.code === '42P01' || error.message?.includes('fest_state')) {
        tableMissing = true
      }
      return false
    }
    writeStoredTime(LAST_PUSH_KEY, updatedAt)
    return true
  } catch {
    return false
  }
}

