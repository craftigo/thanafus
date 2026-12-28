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

/**
 * Which account this browser is actually signed in as.
 *
 * "Signed in" is not one thing. A browser can hold the Super Admin's session, a judge's,
 * another college's, or none at all, while the app still shows a college leader's panel
 * from its saved role. The database only accepts an entry from the college's own session,
 * so every write asks this first and says what it found.
 */
export type LeaderSessionState =
  | { kind: 'no-supabase' }
  | { kind: 'signed-out' }
  | { kind: 'admin' }
  | { kind: 'other' }
  | { kind: 'college'; collegeId: string }

export async function describeLeaderSession(): Promise<LeaderSessionState> {
  if (!supabase || !isSupabaseConfigured) return { kind: 'no-supabase' }
  if (!(await hasSupabaseSession())) return { kind: 'signed-out' }
  try {
    const { data, error } = await supabase.rpc('current_college_id')
    if (!error && typeof data === 'string' && data) return { kind: 'college', collegeId: data }
  } catch {
    // Fall through: the answer is "signed in, but not a college" until proven otherwise.
  }
  try {
    const { data } = await supabase.rpc('is_app_admin')
    if (data === true) return { kind: 'admin' }
  } catch {
    // Fall through to the generic answer.
  }
  return { kind: 'other' }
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

/**
 * A code-letter coordinator signs in with an email and a password, the same way a judge
 * does: coordinator_login() checks the credentials row, then the browser is signed into
 * Supabase Auth as coord-<id>@thanafus.local so the database can tell who is asking.
 */
export interface CoordinatorIdentity {
  id: string
  name: string
  email: string
  gateway: string
}

export const coordinatorAuthEmail = (coordinatorId: string) => `coord-${coordinatorId}@thanafus.local`

export async function signInCoordinator(email: string, password: string): Promise<SignInResult<CoordinatorIdentity>> {
  if (!supabase) return { status: 'invalid' }
  try {
    const { data, error } = await supabase.rpc('coordinator_login', {
      p_email: email,
      p_password: password,
    })
    if (error || !Array.isArray(data) || data.length === 0) return { status: 'invalid' }
    const row = data[0] as {
      coordinator_id: string | null
      coordinator_name: string | null
      coordinator_email: string | null
      gateway: string | null
      locked?: boolean
    }
    if (row.locked) return { status: 'locked' }
    if (!row.coordinator_id) return { status: 'invalid' }
    if (!(await signInAs(coordinatorAuthEmail(row.coordinator_id), password))) return { status: 'invalid' }
    return {
      status: 'ok',
      identity: {
        id: row.coordinator_id,
        name: row.coordinator_name ?? 'Code Letters',
        email: row.coordinator_email ?? email,
        gateway: row.gateway ?? '',
      },
    }
  } catch {
    return { status: 'invalid' }
  }
}

export interface ParticipantSignIn {
  id: string
  fullName: string
  chestNumber: string
  codeLetter: string
  collegeId: string
}

/**
 * The student behind a chest number or the code letter printed on their ID card.
 *
 * A visitor's copy of the fest carries the chest number but not the code letter, and
 * the letters should not be published to every visitor just to sign in, so the lookup
 * happens in the database. Null means no match, a college code that belongs to another
 * college, or a database that does not have the lookup yet; the page then falls back to
 * the numbers it holds itself, which is exactly the old behaviour.
 */
export async function resolveParticipantSignIn(
  identifier: string,
  collegeCode: string,
): Promise<ParticipantSignIn | null> {
  if (!supabase) return null
  try {
    const { data, error } = await supabase.rpc('participant_signin', {
      p_identifier: identifier,
      p_college_code: collegeCode,
    })
    if (error || !data || typeof data !== 'object') return null
    const row = data as Record<string, unknown>
    const id = String(row.id ?? '')
    if (!id) return null
    return {
      id,
      fullName: String(row.fullName ?? ''),
      chestNumber: String(row.chestNumber ?? ''),
      codeLetter: String(row.codeLetter ?? ''),
      collegeId: String(row.collegeId ?? ''),
    }
  } catch {
    return null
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
/**
 * Why an entry did not reach the shared database, in the words the college reads.
 *
 * The entry is on their screen either way. Saying "approved and live" when the write was
 * refused is how a college loses a whole programme without noticing, so every refusal
 * comes back with a reason a leader can act on.
 */
export type RegistrationSyncFailure =
  | 'not-configured'
  | 'not-signed-in'
  | 'admin-account'
  | 'not-college-account'
  | 'pre-clear'
  | 'timeout'
  | 'wrong-college'
  | 'closed-gateway'
  | 'server'

export type RegistrationSyncResult =
  | { ok: true }
  | { ok: false; reason: RegistrationSyncFailure; message: string; retryable: boolean }

const SIGN_IN_AS_COLLEGE =
  "Sign out, sign in with this college's own username and password, then press Retry save."

export function registrationFailureMessage(reason: RegistrationSyncFailure, serverMessage?: string): string {
  switch (reason) {
    case 'not-configured':
      return 'This build is not connected to the shared database, so the entry is only on this device.'
    case 'not-signed-in':
      return `This browser is not signed in to the shared database, so the entry is only on this device. ${SIGN_IN_AS_COLLEGE}`
    case 'admin-account':
      return `This browser is signed in as the Super Admin, not as the college. The shared database only accepts entries from the college's own login, so the entry is only on this device. ${SIGN_IN_AS_COLLEGE}`
    case 'not-college-account':
      return `This browser is signed in with an account that is not a college account, so the shared database refused the entry. ${SIGN_IN_AS_COLLEGE}`
    case 'pre-clear':
      return 'This page was loaded before the board was last cleared. Reload the page, then save the entry again.'
    case 'timeout':
      return 'The shared database did not answer in time, so the entry is only on this device. It usually clears in a moment - retry.'
    case 'wrong-college':
      return `This browser is signed in to a different college, so the shared database refused the entry. ${SIGN_IN_AS_COLLEGE}`
    case 'closed-gateway':
      return 'Registration is closed for this gateway, so the entry was not saved. Ask the admin if it should be open.'
    default:
      return serverMessage
        ? `The shared database refused the entry: ${serverMessage}`
        : 'The shared database refused the entry, so it is only on this device.'
  }
}

/** Only a refusal the database may take back on its own is worth retrying blindly. */
function retryableFailure(reason: RegistrationSyncFailure): boolean {
  return reason === 'timeout' || reason === 'server'
}

function registrationFailureReason(error: { message?: string; code?: string } | null): RegistrationSyncFailure {
  const message = error?.message ?? ''
  if (error?.code === '57014' || /statement timeout|canceling statement/i.test(message)) return 'timeout'
  if (/before the last clear/i.test(message)) return 'pre-clear'
  if (/does not belong to your college/i.test(message)) return 'wrong-college'
  if (/registration is closed/i.test(message)) return 'closed-gateway'
  if (/not a college account/i.test(message)) return 'not-college-account'
  return 'server'
}

/** The college an entry is filed under, when the caller sent one. */
function collegeIdOf(registration: unknown): string {
  if (!registration || typeof registration !== 'object') return ''
  const value = (registration as { collegeId?: unknown }).collegeId
  return typeof value === 'string' ? value : ''
}

/** Submit one entry, and say exactly why when it is refused. Never throws. */
export async function submitRegistrationRemoteDetailed(registration: unknown): Promise<RegistrationSyncResult> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, reason: 'not-configured', message: registrationFailureMessage('not-configured'), retryable: false }
  }
  // Who is this browser, before the entry is offered to the database? A browser signed in
  // as the Super Admin (or as any other account) can fill the whole form, and the database
  // then refuses the entry with "not a college account" - which used to read as an expired
  // sign-in and invited a retry that could never work. Name the real account instead.
  const session = await describeLeaderSession()
  if (session.kind === 'signed-out' || session.kind === 'no-supabase') {
    return { ok: false, reason: 'not-signed-in', message: registrationFailureMessage('not-signed-in'), retryable: false }
  }
  if (session.kind === 'admin') {
    return { ok: false, reason: 'admin-account', message: registrationFailureMessage('admin-account'), retryable: false }
  }
  if (session.kind === 'other') {
    return {
      ok: false,
      reason: 'not-college-account',
      message: registrationFailureMessage('not-college-account'),
      retryable: false,
    }
  }
  const wantedCollege = collegeIdOf(registration)
  if (wantedCollege && session.collegeId !== wantedCollege) {
    return { ok: false, reason: 'wrong-college', message: registrationFailureMessage('wrong-college'), retryable: false }
  }
  try {
    const { error } = await supabase.rpc('submit_registration', {
      p_registration: registration,
      p_client_cleared_at: clearStampForWrites(),
    })
    if (!error) return { ok: true }
    const reason = registrationFailureReason(error)
    return { ok: false, reason, message: registrationFailureMessage(reason, error.message), retryable: retryableFailure(reason) }
  } catch (err) {
    const message = err instanceof Error ? err.message : ''
    const reason: RegistrationSyncFailure = /timeout|fetch failed|network/i.test(message) ? 'timeout' : 'server'
    return { ok: false, reason, message: registrationFailureMessage(reason, message), retryable: retryableFailure(reason) }
  }
}

export async function submitRegistrationRemote(registration: unknown): Promise<boolean> {
  const result = await submitRegistrationRemoteDetailed(registration)
  return result.ok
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
/**
 * Why a score did not reach the shared database, in words a judge can act on.
 *
 * A judge believing a score is recorded when it is not is the same failure as a college
 * losing an entry: the sheet looks finished and the result never exists.
 */
export type ScoreSyncFailure = 'not-configured' | 'not-signed-in' | 'not-assigned' | 'timeout' | 'server'

export type ScoreSyncResult = { ok: true } | { ok: false; reason: ScoreSyncFailure; message: string }

export function scoreFailureMessage(reason: ScoreSyncFailure, serverMessage?: string): string {
  switch (reason) {
    case 'not-configured':
      return 'This build is not connected to the shared database, so the score is only on this device.'
    case 'not-signed-in':
      return 'This browser is not signed in to the shared database (or the sign-in has expired), so the score is only on this device. Sign in again, then retry.'
    case 'not-assigned':
      return 'The database refused the score because this event is not assigned to you. Ask the admin to assign it, then retry.'
    case 'timeout':
      return 'The shared database did not answer in time, so the score is only on this device. It usually clears in a moment - retry.'
    default:
      return serverMessage
        ? `The shared database refused the score: ${serverMessage}`
        : 'The shared database refused the score, so it is only on this device.'
  }
}

function scoreFailureReason(error: { message?: string; code?: string } | null): ScoreSyncFailure {
  const message = error?.message ?? ''
  if (error?.code === '57014' || /statement timeout|canceling statement/i.test(message)) return 'timeout'
  if (/not assigned to you/i.test(message)) return 'not-assigned'
  if (/not a judge account/i.test(message)) return 'not-signed-in'
  return 'server'
}

/** Submit one score, and say exactly why when it is refused. Never throws. */
export async function submitScoreRemoteDetailed(score: unknown): Promise<ScoreSyncResult> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, reason: 'not-configured', message: scoreFailureMessage('not-configured') }
  }
  try {
    const { error } = await supabase.rpc('submit_score', { p_score: score })
    if (!error) return { ok: true }
    const reason = scoreFailureReason(error)
    return { ok: false, reason, message: scoreFailureMessage(reason, error.message) }
  } catch (err) {
    const message = err instanceof Error ? err.message : ''
    const reason: ScoreSyncFailure = /timeout|fetch failed|network/i.test(message) ? 'timeout' : 'server'
    return { ok: false, reason, message: scoreFailureMessage(reason, message) }
  }
}

export async function submitScoreRemote(score: unknown): Promise<boolean> {
  const result = await submitScoreRemoteDetailed(score)
  return result.ok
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

/** Admin side: username (and optionally password) on the credentials row. */
export async function adminSetCredentialResult(
  collegeId: string,
  username: string,
  password: string,
): Promise<{ ok: boolean; error?: string }> {
  const sessionProblem = await adminSessionProblem()
  if (sessionProblem) return { ok: false, error: sessionProblem }
  if (!supabase) return { ok: false, error: 'This build is not connected to the shared database.' }
  try {
    const { error } = await supabase.rpc('admin_set_credential', {
      p_college_id: collegeId,
      p_username: username,
      p_password: password,
    })
    if (error) return { ok: false, error: `${error.message ?? ''}`.trim() || 'The username could not be saved.' }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error while saving the username.' }
  }
}

export async function adminSetCredential(collegeId: string, username: string, password: string): Promise<boolean> {
  return (await adminSetCredentialResult(collegeId, username, password)).ok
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

/**
 * An admin write with no live database session fails silently in the browser: the
 * dashboard keeps working, the form still says saved, and the database never hears it.
 * Every admin write asks this first and shows the answer instead of pretending.
 */
export const NO_ADMIN_SESSION =
  'Your database session has ended, so nothing was saved. Sign in again at the login page, then try once more.'

export async function adminSessionProblem(): Promise<string | null> {
  if (!supabase || !isSupabaseConfigured) {
    return 'This build is not connected to the shared database, so nothing was saved.'
  }
  return (await hasSupabaseSession()) ? null : NO_ADMIN_SESSION
}

/**
 * Sets a leader's password in Supabase Auth and in the credentials table together.
 * The caller needs the reason when this fails, so the admin is never told a password
 * changed when it did not.
 */
export async function adminSetLeaderPasswordResult(
  collegeId: string,
  password: string,
): Promise<{ ok: boolean; error?: string }> {
  const sessionProblem = await adminSessionProblem()
  if (sessionProblem) return { ok: false, error: sessionProblem }
  if (!supabase) return { ok: false, error: 'This build is not connected to the shared database.' }
  try {
    const { data, error } = await supabase.rpc('admin_set_leader_password', {
      p_college_id: collegeId,
      p_password: password,
    })
    if (error) {
      const raw = `${error.message ?? ''} ${error.details ?? ''}`.trim()
      if (/could not find the function|does not exist/i.test(raw)) {
        return { ok: false, error: 'The server does not have the password function yet. Ask for the database update to be applied.' }
      }
      if (/admin only/i.test(raw)) {
        return { ok: false, error: 'Only the Super Admin can set a college password. Sign in again as admin.' }
      }
      return { ok: false, error: raw || 'The database refused the password change.' }
    }
    if (data !== true) {
      return { ok: false, error: 'This college has no login account yet, so no password could be set.' }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error while setting the password.' }
  }
}

/** Sets a leader's password in Supabase Auth and in the credentials table together. */
export async function adminSetLeaderPassword(collegeId: string, password: string): Promise<boolean> {
  return (await adminSetLeaderPasswordResult(collegeId, password)).ok
}

/** One row of public.password_reset_requests, as the admin panel reads it. */
export interface PasswordResetRequestRow {
  id: string
  college_id: string
  username: string | null
  display_name: string | null
  status: 'pending' | 'approved' | 'rejected'
  requested_at: string
  resolved_at: string | null
  note: string | null
}

export type ResetActionResult = { ok: true; alreadyPending?: boolean } | { ok: false; error: string }

/**
 * A college asks the Super Admin for a new password from the signed-out login page.
 * The request is a row in the database, so it reaches the admin on any device. The
 * college sends only its college id: no password is sent, stored or needed.
 */
export async function requestPasswordResetRemote(collegeId: string): Promise<ResetActionResult> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'This build is not connected to the shared database, so the request was not sent.' }
  }
  try {
    const { data, error } = await supabase.rpc('request_password_reset', { p_college_id: collegeId })
    if (error) {
      const raw = `${error.message ?? ''} ${error.details ?? ''}`.trim()
      if (/could not find the function|does not exist/i.test(raw)) {
        return { ok: false, error: 'The server is not ready for reset requests yet. Tell the admin.' }
      }
      return { ok: false, error: raw || 'The request could not be sent.' }
    }
    const result = data as { ok?: boolean; already_pending?: boolean; error?: string } | null
    if (!result || result.ok === false) {
      return { ok: false, error: result?.error === 'unknown college' ? 'That college is not registered.' : 'The request could not be sent.' }
    }
    return { ok: true, alreadyPending: result.already_pending === true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error while sending the request.' }
  }
}

/** Admin side: every request, newest first. Only an admin may read these. */
export async function listPasswordResetRequests(): Promise<{
  ok: boolean
  requests: PasswordResetRequestRow[]
  error?: string
}> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, requests: [], error: 'This build is not connected to the shared database.' }
  }
  try {
    const { data, error } = await supabase
      .from('password_reset_requests')
      .select('id, college_id, username, display_name, status, requested_at, resolved_at, note')
      .order('requested_at', { ascending: false })
      .limit(200)
    if (error) {
      const raw = `${error.message ?? ''} ${error.details ?? ''}`.trim()
      if (/does not exist|schema cache/i.test(raw)) {
        return { ok: false, requests: [], error: 'The reset-request table is not on the server yet.' }
      }
      if (/permission denied|row-level security|policy/i.test(raw)) {
        return { ok: false, requests: [], error: 'Only the Super Admin can see reset requests. Sign in again as admin.' }
      }
      return { ok: false, requests: [], error: raw || 'Could not load reset requests.' }
    }
    return { ok: true, requests: (data ?? []) as PasswordResetRequestRow[] }
  } catch (err) {
    return { ok: false, requests: [], error: err instanceof Error ? err.message : 'Network error while loading requests.' }
  }
}

/** Admin side: mark one request approved or rejected. */
export async function resolvePasswordResetRequest(
  requestId: string,
  status: 'approved' | 'rejected',
  note?: string,
): Promise<ResetActionResult> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'This build is not connected to the shared database.' }
  }
  try {
    const { data, error } = await supabase
      .from('password_reset_requests')
      .update({ status, resolved_at: new Date().toISOString(), note: note ?? null })
      .eq('id', requestId)
      .eq('status', 'pending')
      .select('id')
    if (error) {
      return { ok: false, error: `${error.message ?? ''}`.trim() || 'The request could not be updated.' }
    }
    if (!Array.isArray(data) || data.length === 0) {
      return { ok: false, error: 'That request is no longer pending. Press Refresh.' }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error while updating the request.' }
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
