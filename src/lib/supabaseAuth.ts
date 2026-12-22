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

/** What a roster save did, and — when it failed — the words the college should read. */
export type RosterSyncResult =
  | { ok: true }
  | { ok: false; reason: 'not-configured' | 'not-signed-in' | 'rejected'; message: string }

const ROSTER_SYNC_MESSAGES: Record<'not-configured' | 'not-signed-in' | 'rejected', string> = {
  'not-configured':
    'This build is not connected to the shared database, so the roster is only in this browser.',
  'not-signed-in':
    'This browser is not signed in to the shared database, so the roster was not saved. Sign in again, then retry.',
  rejected:
    'The shared database refused the roster save. Your students are safe in this browser — retry, and tell the admin if it keeps failing.',
}

export interface EntryChangeResult {
  ok: boolean
  error?: string
  /** True on a build with no database: the change only exists in this browser. */
  localOnly?: boolean
}

/** Turns a database refusal into something a college leader can act on. */
function entryChangeError(error: { message?: string; details?: string } | null): string {
  const raw = `${error?.message ?? ''} ${error?.details ?? ''}`.trim()
  if (!raw) return 'The database refused the change. Try again.'
  if (/could not find the function|does not exist/i.test(raw)) {
    return 'The server does not have the entry editor yet. Ask the admin to finish the update.'
  }
  if (/pre_clear|before the last (reset|clear)/i.test(raw)) {
    return 'This page is from before the last reset. Reload, then try again.'
  }
  return raw
}

/**
 * A leader changes the event, the artists, the captain or the team name on one of
 * their own entries. The database checks the college, the entry and the registration
 * window again, so a closed window or another college's entry is refused even here.
 */
export async function updateRegistrationRemote(
  registrationId: string,
  patch: Record<string, unknown>,
): Promise<EntryChangeResult> {
  if (!supabase || !isSupabaseConfigured) return { ok: true, localOnly: true }
  try {
    const { data, error } = await supabase.rpc('leader_update_registration', {
      p_registration_id: registrationId,
      p_patch: patch,
      p_client_cleared_at: clearStampForWrites(),
    })
    if (error) return { ok: false, error: entryChangeError(error) }
    const result = data as { ok?: boolean; error?: string } | null
    if (result && result.ok === false) {
      return { ok: false, error: result.error || 'The database refused the change.' }
    }
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error while saving the entry.',
    }
  }
}

/** A leader removes one of their own entries for good, while the window is open. */
export async function deleteRegistrationRemote(registrationId: string): Promise<EntryChangeResult> {
  if (!supabase || !isSupabaseConfigured) return { ok: true, localOnly: true }
  try {
    const { data, error } = await supabase.rpc('leader_delete_registration', {
      p_registration_id: registrationId,
      p_client_cleared_at: clearStampForWrites(),
    })
    if (error) return { ok: false, error: entryChangeError(error) }
    const result = data as { ok?: boolean; error?: string } | null
    if (result && result.ok === false) {
      return { ok: false, error: result.error || 'The database refused the removal.' }
    }
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error while removing the entry.',
    }
  }
}

/**
 * A college uploads its own roster into the shared row. The server keeps every
 * other college's records untouched, never drops a record the college did not
 * remove, and only accepts rows for the caller's own college.
 *
 * The caller must read the result: a roster that never reached the row is how a
 * college's students went missing for a day without anyone noticing.
 */
export async function syncCollegeParticipants(
  participants: unknown[],
  removed: string[] = [],
): Promise<RosterSyncResult> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, reason: 'not-configured', message: ROSTER_SYNC_MESSAGES['not-configured'] }
  }
  if (!Array.isArray(participants)) {
    return { ok: false, reason: 'rejected', message: ROSTER_SYNC_MESSAGES.rejected }
  }
  // Nothing to send is not a failure: the college simply has no students and removed none.
  if (participants.length === 0 && removed.length === 0) return { ok: true }
  try {
    if (!(await hasSupabaseSession())) {
      return { ok: false, reason: 'not-signed-in', message: ROSTER_SYNC_MESSAGES['not-signed-in'] }
    }
    const { error } = await supabase.rpc('sync_college_participants', {
      p_participants: participants,
      p_removed: removed,
      p_client_cleared_at: clearStampForWrites(),
    })
    if (error) return { ok: false, reason: 'rejected', message: ROSTER_SYNC_MESSAGES.rejected }
    return { ok: true }
  } catch {
    return { ok: false, reason: 'rejected', message: ROSTER_SYNC_MESSAGES.rejected }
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
