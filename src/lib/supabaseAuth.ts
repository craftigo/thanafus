import { supabase, isSupabaseConfigured } from '@/utils/supabase'
import { CLEARED_AT_KEY, readStoredTime } from '@/lib/stateMerge'

/** The three account families all sign in through Supabase Auth; the local part of the
 *  address only namespaces them inside the project. */
export const ADMIN_AUTH_EMAIL = 'admin@thanafus.local'
export const collegeAuthEmail = (collegeId: string) => `leader-${collegeId}@thanafus.local`
export const judgeAuthEmail = (judgeId: string) => `judge-${judgeId}@thanafus.local`

export interface LeaderIdentity {
  id: string
  code: string | null
  name: string | null
  username: string
}

export interface JudgeIdentity {
  id: string
  name: string | null
  email: string | null
}

export async function hasSupabaseSession(): Promise<boolean> {
  if (!supabase) return false
  try {
    const { data } = await supabase.auth.getSession()
    return Boolean(data.session)
  } catch {
    return false
  }
}

async function signInAs(email: string, password: string): Promise<boolean> {
  if (!supabase) return false
  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return !error
  } catch {
    return false
  }
}

export async function signInAdmin(password: string): Promise<boolean> {
  return signInAs(ADMIN_AUTH_EMAIL, password)
}

export type SignInResult<T> =
  | { status: 'ok'; identity: T }
  | { status: 'locked' }
  | { status: 'invalid' }

export async function signInCollege(username: string, password: string): Promise<SignInResult<LeaderIdentity>> {
  if (!supabase) return { status: 'invalid' }
  try {
    const { data, error } = await supabase.rpc('leader_login', {
      p_username: username,
      p_password: password,
    })
    if (error || !Array.isArray(data) || data.length === 0) return { status: 'invalid' }
    const row = data[0] as {
      college_id: string | null
      college_code: string | null
      college_name: string | null
      college_username: string | null
      locked?: boolean
    }
    if (row.locked) return { status: 'locked' }
    if (!row.college_id) return { status: 'invalid' }
    if (!(await signInAs(collegeAuthEmail(row.college_id), password))) return { status: 'invalid' }
    return {
      status: 'ok',
      identity: {
        id: row.college_id,
        code: row.college_code,
        name: row.college_name,
        username: row.college_username ?? username,
      },
    }
  } catch {
    return { status: 'invalid' }
  }
}

export async function signInJudge(email: string, password: string): Promise<SignInResult<JudgeIdentity>> {
  if (!supabase) return { status: 'invalid' }
  try {
    const { data, error } = await supabase.rpc('judge_login', {
      p_email: email,
      p_password: password,
    })
    if (error || !Array.isArray(data) || data.length === 0) return { status: 'invalid' }
    const row = data[0] as {
      judge_id: string | null
      judge_name: string | null
      judge_email: string | null
      locked?: boolean
    }
    if (row.locked) return { status: 'locked' }
    if (!row.judge_id) return { status: 'invalid' }
    if (!(await signInAs(judgeAuthEmail(row.judge_id), password))) return { status: 'invalid' }
    return { status: 'ok', identity: { id: row.judge_id, name: row.judge_name, email: row.judge_email } }
  } catch {
    return { status: 'invalid' }
  }
}

/** The clear this browser's copy was built from, so the server can refuse stale writes. */
function clearStampForWrites(): string | null {
  const stamp = readStoredTime(CLEARED_AT_KEY)
  return stamp ? new Date(stamp).toISOString() : null
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return
  try {
    await supabase.auth.signOut()
  } catch {
    // nothing to do; the local session is cleared by the store either way
  }
}

/** Leader submission: adds one registration for the signed-in college. */
export async function submitRegistrationRemote(registration: unknown): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false
  try {
    const { error } = await supabase.rpc('submit_registration', {
      p_registration: registration,
      p_client_cleared_at: clearStampForWrites(),
    })
    return !error
  } catch {
    return false
  }
}

/**
 * A college uploads its own roster into the shared row. The server keeps every
 * other college's records untouched, never drops a record the college did not
 * remove, and only accepts rows for the caller's own college.
 */
export async function syncCollegeParticipants(
  participants: unknown[],
  removed: string[] = [],
): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false
  if (!Array.isArray(participants)) return false
  if (participants.length === 0 && removed.length === 0) return false
  try {
    const { error } = await supabase.rpc('sync_college_participants', {
      p_participants: participants,
      p_removed: removed,
      p_client_cleared_at: clearStampForWrites(),
    })
    return !error
  } catch {
    return false
  }
}

/** Judge submission: adds one score for one of the judge's own events. */
export async function submitScoreRemote(score: unknown): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false
  try {
    const { error } = await supabase.rpc('submit_score', { p_score: score })
    return !error
  } catch {
    return false
  }
}

export async function changeCollegePassword(currentPassword: string, newPassword: string): Promise<boolean> {
  if (!supabase) return false
  try {
    const { data, error } = await supabase.rpc('leader_change_password', {
      p_current: currentPassword,
      p_new: newPassword,
    })
    return !error && data === true
  } catch {
    return false
  }
}

/** The admin password vault reads and writes the credentials table through these. */
export async function adminListCredentials(): Promise<Record<string, string>> {
  if (!supabase) return {}
  try {
    const { data, error } = await supabase.rpc('admin_list_credentials')
    if (error || !Array.isArray(data)) return {}
    const map: Record<string, string> = {}
    for (const row of data as Array<{ college_id: string; password: string }>) {
      if (row?.college_id) map[row.college_id] = row.password
    }
    return map
  } catch {
    return {}
  }
}

export async function adminSetCredential(collegeId: string, username: string, password: string): Promise<boolean> {
  if (!supabase) return false
  try {
    const { error } = await supabase.rpc('admin_set_credential', {
      p_college_id: collegeId,
      p_username: username,
      p_password: password,
    })
    return !error
  } catch {
    return false
  }
}

export async function adminSetJudgeCredential(judgeId: string, email: string, password: string): Promise<boolean> {
  if (!supabase) return false
  try {
    const { error } = await supabase.rpc('admin_set_judge_credential', {
      p_judge_id: judgeId,
      p_email: email,
      p_password: password,
    })
    return !error
  } catch {
    return false
  }
}

/** Sets a leader's password in Supabase Auth and in the credentials table together. */
export async function adminSetLeaderPassword(collegeId: string, password: string): Promise<boolean> {
  if (!supabase) return false
  try {
    const { data, error } = await supabase.rpc('admin_set_leader_password', {
      p_college_id: collegeId,
      p_password: password,
    })
    return !error && data === true
  } catch {
    return false
  }
}

export async function adminSetJudgePassword(judgeId: string, password: string): Promise<boolean> {
  if (!supabase) return false
  try {
    const { data, error } = await supabase.rpc('admin_set_judge_password', {
      p_judge_id: judgeId,
      p_password: password,
    })
    return !error && data === true
  } catch {
    return false
  }
}
