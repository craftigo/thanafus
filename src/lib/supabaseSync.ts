import { supabase } from '@/utils/supabase'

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
}

let tableMissing = false

export async function fetchRemoteFestState(): Promise<SyncableFestData | null> {
  if (!supabase || tableMissing) return null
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
    return true
  } catch {
    return false
  }
}

