import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { clearRemoteFestState, fetchJudgeSnapshot, fetchLeaderSnapshot, fetchPublicSnapshot, fetchRemoteFestState, fetchStateVersion, getLastRemoteSyncError, pushRemoteFestState, resetRemoteSyncError, type SyncableFestData } from '@/lib/supabaseSync'
import { isSupabaseConfigured } from '@/utils/supabase'
import { adminSetLeaderPasswordResult, deleteRegistrationRemote, describeLeaderSession, hasSupabaseSession, listPasswordResetRequests, requestPasswordResetRemote, resolvePasswordResetRequest, submitRegistrationRemoteDetailed, submitScoreRemoteDetailed, syncCollegeParticipants, updateRegistrationRemote, type RosterSyncResult } from '@/lib/supabaseAuth'
import { CLEARED_AT_KEY, LAST_PUSH_KEY, addDeletedId, canRescueLocalEntries, loadDeletedIds, loadSeenIds, mergeMissingById, readStoredTime, saveSeenIds, withoutDeleted, writeStoredTime } from '@/lib/stateMerge'
import { INITIAL_COLLEGES } from '@/data/mock/colleges'
import { contestantCounts, entriesByProgram } from '@/utils/contestants'
import {
  DEFAULT_SCHEDULE_SETTINGS,
  autoScheduleGateway,
  defaultVenueFor,
  normaliseSettings,
  type ScheduleSettings,
  type UnscheduledProgram,
} from '@/lib/scheduleEngine'
import {
  GATEWAYS,
  collegeGateway,
  entryGateway,
  gatewayClosedNotice,
  gatewayRegistrationOpen,
  gatewayShort,
  rankCollegesInGateways,
} from '@/utils/gateways'
import { programPlaces, restorePublicationOrder } from '@/utils/resultPublication'
import {
  buildFestWideCodeLetterPlan,
  buildCodeLetterRenumber,
  buildGatewayCodeLetterRenumber,
  normalizeParticipantCodes,
  type GatewayCodeBlock,
} from '@/utils/participantCodes'
import { categoryFromDob } from '@/config/ageCategories'
import { saveRosterBackup } from '@/utils/rosterRescue'
import {
  cachedPhoto,
  fetchCollegePhotos,
  fetchParticipantPhoto,
  isPhotoStored,
  rememberCollegePhotos,
  saveParticipantPhoto,
  type CollegePhotoMap,
} from '@/lib/participantPhotos'
import { INITIAL_EVENTS } from '@/data/mock/events'
import { circularTimePatch } from '@/data/circularEventTimes'
import { INITIAL_PROGRAMS, balanceGatewayPrograms, dedupePrograms, programDedupeKey, programIdentity } from '@/data/mock/schedulePrograms'
import { EVENT_SECTION_VERSION, withEventSections } from '@/utils/eventSection'
import { INITIAL_PARTICIPANTS } from '@/data/mock/participants'
import {
  INITIAL_ALBUMS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_APPEALS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CERTIFICATES,
  INITIAL_COMMITTEES,
  INITIAL_JUDGES,
  INITIAL_NEWS,
  INITIAL_PENALTIES,
  INITIAL_REGISTRATIONS,
  INITIAL_REPLACEMENTS,
  INITIAL_RESULT_VERSIONS,
  INITIAL_SCHEDULE,
  INITIAL_SCORES,
  INITIAL_TASKS,
  INITIAL_VENUES,
} from '@/data/mock/operations'
import type {
  Announcement,
  Appeal,
  AuditLog,
  CertificateRecord,
  College,
  Committee,
  CommitteeMember,
  DemoRole,
  DemoUserAccount,
  EventItem,
  FestProgram,
  IncidentReport,
  Judge,
  MediaAlbum,
  MediaCreatedPost,
  MediaFrameTemplate,
  NewsUpdate,
  Participant,
  Penalty,
  ProgramPlacement,
  ProgramStatus,
  Registration,
  ReplacementRequest,
  ResultVersion,
  ScheduleSlot,
  ScoreEntry,
  SupportTicket,
  TaskItem,
  Venue,
} from '@/types'

/** How the last roster save to the shared row went, so the college can see it. */
export interface RosterSyncState {
  status: 'idle' | 'saving' | 'saved' | 'failed'
  /** What went wrong, in words a college leader can act on. Null while all is well. */
  message: string | null
  at: string | null
}

const IDLE_ROSTER_SYNC: RosterSyncState = { status: 'idle', message: null, at: null }

/**
 * What the read of the shared database has done so far in this page load.
 *
 * A dashboard used to render the browser's own saved copy while the first read was
 * still running (or after it had failed), so a college with 11 students on the board
 * printed "Participants 0" and "0/45" as if those were the real numbers. Nothing that
 * counts students, entries or colleges may be drawn until this says the data on screen
 * came from the database.
 */
export interface RemoteSyncStatus {
  phase: 'idle' | 'loading' | 'ready' | 'failed'
  /** The view the data on screen came from. Null until a read succeeds. */
  source: 'fest_state' | 'leader_snapshot' | 'judge_snapshot' | 'public_snapshot' | null
  /** True only when that view carries everything this role needs; the public view does not. */
  authoritative: boolean
  attempts: number
  /** The last failure, kept even after a success so a stale refresh can be shown. */
  error: string | null
  lastSuccessAt: number | null
}

/**
 * An entry that is on this screen but not in the shared row yet.
 *
 * A college believing an entry is saved when it is not is how a whole programme goes
 * missing: the entry, its PDF and its code letter all look finished, and the admin never
 * sees it. So an entry stays listed, marked with the reason, until the server accepts it.
 */
export interface PendingRegistrationInfo {
  id: string
  message: string
  attempts: number
  at: number
}

/** Two quick retries: a refused write is usually a lapsed session or a spike, not a rule. */
const REGISTRATION_RETRY_DELAYS_MS = [1200, 3000]

/**
 * A score that is on the judge's screen but not in the shared row yet.
 *
 * A judge believing a score is recorded when it is not is the same failure as a college
 * losing an entry: the sheet looks finished and the result never exists.
 */
export interface PendingScoreInfo {
  id: string
  message: string
  attempts: number
  at: number
}

const SCORE_RETRY_DELAYS_MS = [1200, 3000]

const INITIAL_REMOTE_SYNC: RemoteSyncStatus = {
  phase: 'idle',
  source: null,
  authoritative: false,
  attempts: 0,
  error: null,
  lastSuccessAt: null,
}

/**
 * A college's roster only ever lived in that college's browser, so an admin could
 * see an entry but never who was on it. This copies the roster into the shared row
 * when the college opens its panel and after every roster change. The server merges
 * it: other colleges are untouched, and nothing is dropped unless the college itself
 * removed it.
 *
 * It returns the save so the caller can report a failure: a roster that silently
 * never reached the row is how a college lost its students for a day.
 */
function pushCollegeRoster(
  session: { authenticatedRole: DemoRole | null; currentCollegeId: string },
  participants: Participant[],
): Promise<RosterSyncResult> | null {
  if (session.authenticatedRole !== 'college_leader') return null
  // The photo is its own row now (save_participant_photo); the roster never carries it,
  // so this write stays small however many students the college has.
  const roster = participants
    .filter((p) => p.collegeId === session.currentCollegeId)
    .map((p) => (p.photoUrl ? { ...p, photoUrl: '' } : p))
  const removed = [...loadDeletedIds('participants')]
  // An empty roster is still worth sending when the college deleted its last student.
  if (roster.length === 0 && removed.length === 0) return null
  return syncCollegeParticipants(roster, removed)
}

/**
 * Photos are not in the payload any more, so a read replaces the roster with rows that
 * carry none. Put back the photos this page already holds, and write any photo that is
 * not stored yet to its own row.
 */
let isMergingPhotos = false
const photoWriteQueue = new Set<string>()
let photoWriteRun: Promise<void> | null = null
let photoWriteFailureReported = false
/**
 * Photos that are on the roster but not in the database yet. They stay on the card while
 * they are retried, so a slow save never looks like a lost photo.
 */
const pendingPhotos = new Map<string, { photo: string; lastAttemptAt: number }>()
const PHOTO_RETRY_DELAYS_MS = [1500, 4000]
const PHOTO_RETRY_AFTER_MS = 60_000

function restoreCachedPhotos(participants: Participant[]): Participant[] | null {
  let changed = false
  const next = participants.map((person) => {
    if (person.photoUrl) return person
    const photo = cachedPhoto(person.id) ?? pendingPhotos.get(person.id)?.photo
    if (!photo) return person
    changed = true
    return { ...person, photoUrl: photo }
  })
  return changed ? next : null
}

/** Merge one college's photos into the roster in memory. Never into the saved copy. */
function applyCollegePhotos(collegeId: string, photos: CollegePhotoMap): void {
  rememberCollegePhotos(collegeId, photos)
  const state = useFestStore.getState()
  let changed = false
  const participants = state.participants.map((person) => {
    if (person.collegeId !== collegeId) return person
    const photo = photos[person.id]
    if (!photo || person.photoUrl === photo) return person
    changed = true
    return { ...person, photoUrl: photo }
  })
  if (!changed) return
  isMergingPhotos = true
  try {
    useFestStore.setState({ participants })
  } finally {
    isMergingPhotos = false
  }
}

function queuePhotoWrite(participants: Participant[]): void {
  const role = useFestStore.getState().authenticatedRole
  if (role !== 'college_leader' && role !== 'super_admin') return
  let queued = false
  const now = Date.now()
  for (const person of participants) {
    if (!person.photoUrl) continue
    if (isPhotoStored(person.id, person.photoUrl)) continue
    // A photo that already failed its retries is not hammered on every refresh; it is
    // tried again a minute later, and the card keeps showing it meanwhile.
    const pending = pendingPhotos.get(person.id)
    if (pending && pending.photo === person.photoUrl && now - pending.lastAttemptAt < PHOTO_RETRY_AFTER_MS) {
      continue
    }
    pendingPhotos.set(person.id, { photo: person.photoUrl, lastAttemptAt: now })
    photoWriteQueue.add(person.id)
    queued = true
  }
  if (queued) void flushPhotoWrites()
}

async function flushPhotoWrites(): Promise<void> {
  if (photoWriteRun) return photoWriteRun
  photoWriteRun = (async () => {
    while (photoWriteQueue.size > 0) {
      const ids = [...photoWriteQueue]
      photoWriteQueue.clear()
      for (const id of ids) {
        let person = useFestStore.getState().participants.find((p) => p.id === id)
        if (!person?.photoUrl) continue
        if (isPhotoStored(person.id, person.photoUrl)) {
          pendingPhotos.delete(id)
          continue
        }
        let ok = await saveParticipantPhoto(person.id, person.collegeId, person.photoUrl)
        // Two quick retries: a spike in the database is the usual reason a save fails,
        // and it clears in seconds.
        for (let attempt = 0; !ok && attempt < PHOTO_RETRY_DELAYS_MS.length; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, PHOTO_RETRY_DELAYS_MS[attempt]))
          person = useFestStore.getState().participants.find((p) => p.id === id)
          if (!person?.photoUrl) break
          if (isPhotoStored(person.id, person.photoUrl)) {
            ok = true
            break
          }
          ok = await saveParticipantPhoto(person.id, person.collegeId, person.photoUrl)
        }
        if (ok) {
          pendingPhotos.delete(id)
          continue
        }
        if (!photoWriteFailureReported) {
          photoWriteFailureReported = true
          const name = useFestStore.getState().participants.find((p) => p.id === id)?.fullName ?? 'this student'
          useFestStore
            .getState()
            .showToast(
              `The photo for ${name} has not reached the database yet. It is still on this device - it will retry by itself.`,
            )
        }
      }
    }
  })().finally(() => {
    photoWriteRun = null
  })
  return photoWriteRun
}

/**
 * Which college a panel is looking at lives in its own small key.
 *
 * The saved snapshot holds every student and photo, so it can reach the browser's
 * storage limit; when a write is refused the whole snapshot stays as it was, and the
 * panel comes back on whichever college that older copy was showing. A few bytes for
 * the selection always fit, so the college a person picked survives a reload even then.
 */
const SELECTED_COLLEGE_KEY = 'thanafus-selected-college'

let storageFailureReported = false

/**
 * The saved copy must never stop saving without anyone hearing about it. A refused
 * write says so once per page load instead of leaving a panel quietly stale.
 */
const guardedLocalStorage: Storage = {
  get length() {
    return window.localStorage.length
  },
  key: (index: number) => window.localStorage.key(index),
  getItem: (key: string) => window.localStorage.getItem(key),
  setItem: (key: string, value: string) => {
    try {
      window.localStorage.setItem(key, value)
    } catch (error) {
      if (!storageFailureReported) {
        storageFailureReported = true
        const message =
          error instanceof Error && error.name === 'QuotaExceededError'
            ? 'This browser is out of storage, so changes may not survive a reload. The shared database still has them.'
            : 'This browser refused to save its copy, so changes may not survive a reload. The shared database still has them.'
        try {
          useFestStore.getState().showToast(message)
        } catch {
          // The store is still being created; the console keeps the record.
          console.warn('[Storage]', message)
        }
      }
    }
  },
  removeItem: (key: string) => window.localStorage.removeItem(key),
  clear: () => window.localStorage.clear(),
}

function rememberSelectedCollege(collegeId: string): void {
  if (!collegeId) return
  try {
    localStorage.setItem(SELECTED_COLLEGE_KEY, collegeId)
  } catch {
    // Storage unavailable; the saved snapshot still carries the selection.
  }
}

/**
 * Put the panel back on the college it was showing, as long as that college is still
 * in the list. A signed-in college leader is pinned to their own college and is left
 * alone.
 */
function restoreSelectedCollege(): void {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(SELECTED_COLLEGE_KEY)
  } catch {
    return
  }
  if (!saved) return
  const state = useFestStore.getState()
  if (state.lockedCollegeSession) return
  if (state.currentCollegeId === saved) return
  if (!state.colleges.some((college) => college.id === saved)) return
  useFestStore.setState({ currentCollegeId: saved })
}

export interface ScheduleConflict {
  slotId: string
  type: 'stage_overlap' | 'judge_double_booking'
  message: string
}

/** What asking the admin for a new password did, and why it failed when it did. */
export interface ResetRequestOutcome {
  ok: boolean
  error?: string
  /** True when this college already had a request waiting, so no second one was made. */
  alreadyPending?: boolean
}

/**
 * One row of public.password_reset_requests, as the admin panel reads it. The college
 * only asks; the password itself is typed by the admin and never travels through this.
 */
export interface PasswordResetRequest {
  id: string
  collegeId: string
  username: string
  displayName: string
  status: 'pending' | 'approved' | 'rejected'
  requestedAt: string
  resolvedAt: string | null
  note: string | null
}

/** What a college leader may change on an entry they already submitted. */
export interface LeaderEntryPatch {
  /** A different event is allowed for the admin; the database refuses it for a leader. */
  eventId?: string
  participantIds: string[]
  captainId?: string
  teamName?: string
  /** The people on the entry, so the admin can read the names without this roster. */
  participants?: Registration['participants']
}

export interface EntryChangeResult {
  ok: boolean
  error?: string
  /** True on a build with no database: the change only exists in this browser. */
  localOnly?: boolean
}

export interface ParticipationLimits {
  maxIndividualPerStudent: number
  maxGroupPerStudent: number
  maxHifzPerStudent: number
  maxEntriesPerCollegePerItem: number
  categories: {
    junior: { stageIndividual: number; stageGroup: number; nonStageIndividual: number; nonStageGroup: number }
    senior: { stageIndividual: number; stageGroup: number; nonStageIndividual: number; nonStageGroup: number }
    general: { stageIndividual: number; stageGroup: number; nonStageIndividual: number; nonStageGroup: number }
  }
}

/** The gateway an entry belongs to: its own, or the one its college competes in. */
const entryGatewayOf = (reg: { gateway?: string; collegeId: string }, colleges: College[]): string =>
  entryGateway(reg, colleges)

/**
 * The college's gateway when that gateway's registration is closed, and null when it is
 * open. Every leader action reads this, so the window is one answer, not three checks.
 */
const closedGatewayFor = (
  state: {
    registrationOpen: boolean
    registrationGateways?: Record<string, boolean>
    colleges: College[]
  },
  collegeId: string,
): string | null => {
  const college = state.colleges.find((c) => c.id === collegeId)
  // A college this browser has never held is not evidence that its gateway is closed,
  // so an unknown college is never locked out here; the database has the real row.
  if (!college) return null
  const gateway = collegeGateway(college)
  return gatewayRegistrationOpen(state, gateway) ? null : gateway
}

/** A per-gateway map that came back from the database, or nothing at all. */
const isGatewayMap = (value: unknown): value is Record<string, boolean> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

const DEFAULT_PARTICIPATION_LIMITS: ParticipationLimits = {
  maxIndividualPerStudent: 4,
  maxGroupPerStudent: 3,
  maxHifzPerStudent: 1,
  maxEntriesPerCollegePerItem: 1,
  categories: {
    junior: { stageIndividual: 4, stageGroup: 0, nonStageIndividual: 4, nonStageGroup: 0 },
    senior: { stageIndividual: 4, stageGroup: 0, nonStageIndividual: 4, nonStageGroup: 0 },
    general: { stageIndividual: 4, stageGroup: 3, nonStageIndividual: 4, nonStageGroup: 3 },
  },
}

interface FestState {
  // Session state
  currentRole: DemoRole
  authenticatedRole: DemoRole | null
  authenticatedUsername: string | null
  currentCollegeId: string
  lockedCollegeSession: string | null
  lockedParticipantId: string | null
  /** One shared code the media team signs in with; the admin sets it. */
  mediaAccessCode: string
  currentJudgeId: string
  currentParticipantId: string
  dashboardTheme: 'dark' | 'light'
  /** The whole fest's registration switch. A gateway is open only when it is open and this is. */
  registrationOpen: boolean
  /**
   * Registration open/closed per gateway, because each gateway runs on its own day.
   * A gateway missing from the map is open; see gatewayRegistrationOpen().
   */
  registrationGateways: Record<string, boolean>
  judgeScoringOpen: boolean
  registrationDeadline: string
  participationLimits: ParticipationLimits
  toastMessage: string | null
  /** The last college-roster save to the shared row, shown to the college that made it. */
  rosterSync: RosterSyncState
  /** Whether what is on screen came from the shared database, is still loading, or failed. */
  remoteSync: RemoteSyncStatus

  // Domain entities
  colleges: College[]
  participants: Participant[]
  events: EventItem[]
  registrations: Registration[]
  venues: Venue[]
  schedule: ScheduleSlot[]
  /** The gateway schedule manager: one entry per program, with its slot and venue. */
  programs: FestProgram[]
  /** Which pass of the Dawa/Hifz re-file this state has been through. */
  eventSectionVersion: number
  /** Gateway dates, slot windows and the venue list the timetable runs on. */
  scheduleSettings: ScheduleSettings
  judges: Judge[]
  scores: ScoreEntry[]
  resultVersions: ResultVersion[]
  penalties: Penalty[]
  appeals: Appeal[]
  replacements: ReplacementRequest[]
  committees: Committee[]
  committeeMembers: CommitteeMember[]
  tasks: TaskItem[]
  albums: MediaAlbum[]
  mediaFrames: MediaFrameTemplate[]
  mediaPosts: MediaCreatedPost[]
  news: NewsUpdate[]
  certificates: CertificateRecord[]
  auditLogs: AuditLog[]
  announcements: Announcement[]
  users: DemoUserAccount[]
  tickets: SupportTicket[]
  incidents: IncidentReport[]
  passwordResetRequests: PasswordResetRequest[]
  passwordResetsLoading: boolean
  passwordResetsError: string | null
  passwordResetsLoadedAt: string | null

  // Actions
  setRole: (role: DemoRole) => void
  setCurrentCollege: (collegeId: string) => void
  loginAdminSession: (username: string) => void
  loginCollegeSession: (collegeId: string) => void
  loginJudgeSession: (judgeId: string, username: string) => void
  loginMediaSession: (name: string) => void
  loginParticipantSession: (participantId: string) => void
  setMediaAccessCode: (code: string) => void
  logoutCollegeSession: () => void
  logoutSession: () => void
  setCurrentJudge: (judgeId: string) => void
  addJudge: (input: { name: string; email: string; phone: string; password: string }) => Judge
  updateJudge: (id: string, patch: Partial<Judge>) => void
  deleteJudge: (id: string) => void
  setDashboardTheme: (theme: 'dark' | 'light') => void
  toggleRegistrationOpen: () => void
  /** Open or close one gateway's registration window (Gateway 1 / 2 / 3). */
  setGatewayRegistrationOpen: (gateway: string, open: boolean) => void
  toggleJudgeScoringOpen: () => void
  updateParticipationLimits: (patch: Partial<ParticipationLimits>) => void
  showToast: (msg: string) => void
  clearToast: () => void
  /** Send this college's roster again after a failed save. */
  retryRosterSync: () => Promise<void>
  /** Read one or more colleges' photos and put them on the roster in memory. */
  ensurePhotosForColleges: (collegeIds: string[], force?: boolean) => Promise<void>
  /** Read one student's photo, for a page that shows a single person. */
  ensurePhotoForParticipant: (participantId: string) => Promise<void>
  /** Write one student's photo to its own row now. */
  savePhotoNow: (participantId: string) => Promise<boolean>

  // Participants & Colleges
  addParticipant: (
    input: Omit<Participant, 'id' | 'chestNumber' | 'individualPoints' | 'avatarSeed'> & {
      chestNumber?: string
    }
  ) => Participant
  /** Renumber every student in the fest from T11 upward, one series across all colleges. */
  assignFestWideCodeLetters: () => { total: number; changed: number; firstTime: number }
  /**
   * Renumber every student in the fest in one run: Gateway 1 from HFZ001, Gateway 2
   * carrying on from where Gateway 1 ended, Gateway 3 after that. A letter someone
   * already holds is replaced, so the series has no gaps and no repeats anywhere.
   */
  renumberCodeLetters: () => {
    blocks: GatewayCodeBlock[]
    total: number
    /** Students whose old letter was cleared before the new one was handed out. */
    cleared: number
    replaced: number
  }
  /**
   * Renumber one gateway on its own: only that gateway's students, numbered after the
   * highest number in use anywhere at that moment. Gateway 1 is never touched, and a
   * new number can never land on one that is already held.
   */
  renumberGatewayCodeLetters: (gateway: string) => {
    gateway: string
    blocks: GatewayCodeBlock[]
    total: number
    /** Students of this gateway whose old letter was cleared before the new one came. */
    cleared: number
    replaced: number
    firstNumber: string
    lastNumber: string
  }
  /** Put students that exist only on this device (or only on old entries) into the roster. */
  adoptRoster: (rows: Participant[]) => number
  updateParticipant: (id: string, patch: Partial<Participant>) => void
  deleteParticipant: (id: string) => void
  toggleCheckIn: (chestOrId: string) => Participant | null
  updateCollegeStatus: (collegeId: string, status: College['status']) => void
  addCollege: (input: { name: string; shortName: string; city: string; district: string; principal: string; leaderName: string }) => College
  updateCollege: (collegeId: string, patch: Partial<College>) => void
  deleteCollege: (collegeId: string) => void
  extendCollegeDeadline: (collegeId: string, untilDate: string) => void
  addEvent: (input: Omit<EventItem, 'id'>) => void
  updateEvent: (eventId: string, patch: Partial<EventItem>) => void
  deleteEvent: (eventId: string) => void

  // Users, Tickets, Incidents & Stage Calls
  addUser: (user: Omit<DemoUserAccount, 'id' | 'lastActive'>) => void
  toggleUserStatus: (userId: string) => void
  addTicket: (ticket: Omit<SupportTicket, 'id' | 'status' | 'createdAt'>) => void
  resolveTicket: (ticketId: string) => void
  addIncident: (incident: Omit<IncidentReport, 'id' | 'status' | 'timestamp'>) => void
  resolveIncident: (incidentId: string) => void
  updateStageCall: (slotId: string, message: string) => void
  requestReplacement: (req: Omit<ReplacementRequest, 'id' | 'status' | 'submittedAt'>) => void
  publishNewsItem: (newsId: string) => void
  /** A college asks the Super Admin for a new password. Works from the signed-out login page. */
  requestPasswordReset: (collegeId: string) => Promise<ResetRequestOutcome>
  /** Admin: read pending and recent requests from the database. */
  loadPasswordResetRequests: () => Promise<void>
  /** Admin: set a new password for the college, then mark the request approved. */
  approvePasswordReset: (requestId: string, newPassword: string) => Promise<ResetRequestOutcome>
  /** Admin: mark the request rejected without changing any password. */
  dismissPasswordReset: (requestId: string) => Promise<ResetRequestOutcome>

  // Registrations
  submitRegistration: (reg: Omit<Registration, 'id' | 'codeLetter' | 'status' | 'submittedAt'>) => {
    ok: boolean
    error?: string
    /** The new entry's id, so the page can show whether that entry reached the database. */
    id?: string
  }
  /** Push one held entry to the shared database again, retries included. Never drops it. */
  saveRegistrationNow: (registrationId: string) => Promise<{ ok: boolean; message?: string }>
  /**
   * Push every entry this browser is holding to the shared database, once the browser is
   * signed in as a college. Called after a college sign-in and on load, so an entry that
   * was kept on the phone while the sign-in was wrong lands without the leader having to
   * find the Retry button.
   */
  resumePendingRegistrations: () => Promise<void>
  /** Entries on this device that the shared row does not have yet, with the reason. */
  pendingRegistrations: PendingRegistrationInfo[]
  deleteRegistration: (regId: string) => void
  updateRegistration: (
    regId: string,
    patch: Partial<Pick<Registration, 'eventId' | 'participantIds' | 'captainId' | 'teamName' | 'codeLetter' | 'accompanistsCount'>>,
  ) => void
  updateRegistrationCodeLetters: (updates: Array<{ registrationId: string; codeLetter: string }>) => void
  reviewRegistration: (regId: string, status: 'approved' | 'rejected', remarks?: string) => void
  /**
   * A college leader fixes the artists, captain or team name on one of its own entries.
   * Refused once the registration window closes, and by the database as well.
   */
  leaderUpdateEntry: (regId: string, patch: LeaderEntryPatch) => Promise<EntryChangeResult>
  /** A college leader removes one of its own entries, while the registration window is open. */
  leaderDeleteEntry: (regId: string) => Promise<EntryChangeResult>

  // Scheduling & Conflict Detection
  addScheduleSlot: (slot: Omit<ScheduleSlot, 'id'>) => void
  generateScheduleFromEvents: () => number
  autoScheduleGateway: (
    gateway: string,
    orderedEventIds: string[],
  ) => {
    created: number
    kept: number
    unscheduled: string[]
    avoided: { eventTitle: string; artists: string[]; placedAt: string }[]
  }
  clearGatewaySchedule: (gateway: string) => void
  deleteScheduleSlot: (slotId: string) => void
  updateScheduleSlot: (slotId: string, patch: Partial<ScheduleSlot>) => void
  getScheduleConflicts: () => ScheduleConflict[]
  addProgram: (program: FestProgram) => void
  updateProgram: (programId: string, patch: Partial<FestProgram>) => void
  deleteProgram: (programId: string) => void
  /** Put the standard program list back, for a browser that lost it. */
  restoreSeedPrograms: () => number
  /** Place a program by hand; a locked placement survives "Auto-Schedule Day". */
  moveProgram: (programId: string, placement: ProgramPlacement, lock?: boolean) => void
  pinProgram: (programId: string, placement: ProgramPlacement) => void
  unpinProgram: (programId: string) => void
  autoSchedulePrograms: (gateway: string) => {
    placed: number
    keptLocked: number
    unscheduled: UnscheduledProgram[]
  }
  setGatewayProgramStatus: (gateway: string, status: ProgramStatus) => number
  /** Put every item of one gateway day onto another day, skipping what is there. */
  copyGatewayPrograms: (fromGateway: string, toGateway: string) => number
  /** Drop duplicate copies of a program on a day, keeping the copy that carries work. */
  tidyProgramList: () => number
  /** Put the circular's event times onto the saved programs, by their event. */
  applyCircularEventTimes: () => number
  /**
   * Give every program that has no stage of its own the stage the circular puts
   * its item on, for one gateway or for all of them. A stage already set, a time
   * already set and a lock are left alone. Returns how many programs changed.
   */
  applyCircularStages: (gateway?: string) => number
  setScheduleSettings: (settings: ScheduleSettings) => void

  // Judging & Scoring
  saveScore: (entry: Omit<ScoreEntry, 'id' | 'updatedAt'>) => void
  /** Push one held score to the shared database again, retries included. Never drops it. */
  saveScoreNow: (scoreId: string) => Promise<{ ok: boolean; message?: string }>
  /** Scores on this device that the shared row does not have yet, with the reason. */
  pendingScores: PendingScoreInfo[]
  updateScoreEntry: (scoreId: string, patch: Partial<ScoreEntry>) => void
  deleteScoreEntry: (scoreId: string) => void
  lockEventScores: (eventId: string) => void
  unlockEventScores: (eventId: string) => void
  publishEventResults: (eventId: string, publish: boolean) => void
  /** Publish one program: an item on one gateway's day (null = every gateway with scores). */
  publishProgramResults: (eventId: string, gateway: string | null, publish: boolean) => void
  rollbackResultVersion: (versionId: string) => void

  // Penalties, Appeals, Replacements
  addPenalty: (penalty: Omit<Penalty, 'id' | 'status'>) => void
  revokePenalty: (penaltyId: string) => void
  resolveAppeal: (appealId: string, status: Appeal['status'], decision: string) => void
  deleteAppeal: (appealId: string) => void
  deleteReplacement: (repId: string) => void
  submitAppeal: (appeal: Omit<Appeal, 'id' | 'status' | 'submittedAt'>) => void
  resolveReplacement: (repId: string, status: 'approved' | 'rejected') => void

  // Coordination, Media & Announcements
  moveTask: (taskId: string, status: TaskItem['status']) => void
  addTask: (task: Omit<TaskItem, 'id' | 'commentsCount'>) => void
  addCommitteeMember: (member: Omit<CommitteeMember, 'id' | 'createdAt' | 'slug'> & { slug?: string }) => CommitteeMember
  updateCommitteeMember: (id: string, patch: Partial<CommitteeMember>) => void
  deleteCommitteeMember: (id: string) => void
  addNewsUpdate: (item: Omit<NewsUpdate, 'id' | 'date'>) => void
  addMediaFrame: (frame: Omit<MediaFrameTemplate, 'id' | 'createdAt'>) => MediaFrameTemplate
  deleteMediaFrame: (id: string) => void
  addMediaPost: (post: Omit<MediaCreatedPost, 'id' | 'createdAt'>) => MediaCreatedPost
  toggleMediaPostStatus: (id: string) => void
  deleteMediaPost: (id: string) => void
  addAnnouncement: (ann: Omit<Announcement, 'id' | 'createdAt'>) => void
  issueCertificate: (cert: Omit<CertificateRecord, 'id' | 'verificationCode' | 'issuedDate'>) => void

  // Reset
  resetDemoData: () => void
  clearAllEventData: () => Promise<boolean>
}

const MEDIA_STUDIO_STORAGE_KEY = 'thanafus-media-studio-v1'

function loadMediaStudioBucket(): {
  mediaFrames: MediaFrameTemplate[]
  mediaPosts: MediaCreatedPost[]
} {
  if (typeof window === 'undefined') return { mediaFrames: [], mediaPosts: [] }
  try {
    const raw = window.localStorage.getItem(MEDIA_STUDIO_STORAGE_KEY)
    if (!raw) return { mediaFrames: [], mediaPosts: [] }
    const parsed = JSON.parse(raw) as {
      mediaFrames?: MediaFrameTemplate[]
      mediaPosts?: MediaCreatedPost[]
    }
    return {
      mediaFrames: Array.isArray(parsed.mediaFrames) ? parsed.mediaFrames : [],
      mediaPosts: Array.isArray(parsed.mediaPosts) ? parsed.mediaPosts : [],
    }
  } catch {
    return { mediaFrames: [], mediaPosts: [] }
  }
}

function saveMediaStudioBucket(
  mediaFrames: MediaFrameTemplate[],
  mediaPosts: MediaCreatedPost[]
): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      MEDIA_STUDIO_STORAGE_KEY,
      JSON.stringify({ mediaFrames, mediaPosts })
    )
  } catch {
    // Ignore storage quota errors cleanly so UI stays responsive.
  }
}

/**
 * A participant's category follows their date of birth, never a hand-picked value:
 * every roster that arrives from storage or the shared row is re-filed on load.
 */
function refileCategories<T extends { dob?: string; ageCategory?: string }>(list: T[]): T[] {
  return list.map((person) => {
    const derived = person.dob ? categoryFromDob(person.dob) : null
    return derived && person.ageCategory !== derived ? { ...person, ageCategory: derived } : person
  })
}

function recalculateColleges(colleges: College[], scores: ScoreEntry[], penalties: Penalty[], events: EventItem[]): College[] {
  const publishedEventIds = new Set(events.filter((e) => e.resultsPublished).map((e) => e.id))
  // An item published gateway by gateway counts only the rows that are published: the
  // other gateways' marks are still being entered, so they must not move the board.
  const perGateway = new Set(
    events.filter((e) => (e.publishedGateways?.length ?? 0) > 0).map((e) => e.id),
  )

  // Base baseline points from initial colleges so 50 colleges keep rich standings, plus live delta from published scores
  const updated = colleges.map((col) => {
    const colScores = scores.filter(
      (s) =>
        s.collegeId === col.id &&
        (s.status === 'published' || (publishedEventIds.has(s.eventId) && !perGateway.has(s.eventId))),
    )
    const initialCol = INITIAL_COLLEGES.find((c) => c.id === col.id)
    const initialEarned = initialCol ? initialCol.earnedPoints : col.earnedPoints

    const initialScoreSum = INITIAL_SCORES.filter((s) => s.collegeId === col.id).reduce((acc, s) => acc + s.pointsAwarded, 0)
    const currentScoreSum = colScores.reduce((acc, s) => acc + s.pointsAwarded, 0)
    const earnedPoints = Math.max(0, initialEarned - initialScoreSum + currentScoreSum)

    const activePenalty = penalties
      .filter((p) => p.collegeId === col.id && p.status === 'active')
      .reduce((acc, p) => acc + p.points, 0)

    return {
      ...col,
      earnedPoints,
      penaltyPoints: activePenalty,
      totalPoints: Math.max(0, earnedPoints - activePenalty),
    }
  })

  // Ranks are gateway-wise: each gateway is its own competition, so a college is
  // ranked only against the colleges in its gateway and every gateway has a #1.
  const sorted = [...updated].sort((a, b) => b.totalPoints - a.totalPoints)
  const nextRankInGateway = new Map<string, number>()
  const ranked = sorted.map((col) => {
    const gateway = collegeGateway(col)
    const next = (nextRankInGateway.get(gateway) ?? 0) + 1
    nextRankInGateway.set(gateway, next)
    return { ...col, previousRank: col.rank, rank: next }
  })
  return ranked
}

const getInitialState = () => ({
  currentRole: 'super_admin' as DemoRole,
  authenticatedRole: null as DemoRole | null,
  authenticatedUsername: null as string | null,
  currentCollegeId: 'col-1',
  lockedCollegeSession: null as string | null,
  lockedParticipantId: null as string | null,
  mediaAccessCode: 'TMEDIA@1',
  currentJudgeId: 'jdg-1',
  currentParticipantId: 'part-1',
  dashboardTheme: 'dark' as const,
  registrationOpen: true,
  registrationGateways: {} as Record<string, boolean>,
  judgeScoringOpen: true,
  registrationDeadline: '2026-12-18',
  participationLimits: DEFAULT_PARTICIPATION_LIMITS,
  toastMessage: null,
  rosterSync: IDLE_ROSTER_SYNC,
  remoteSync: INITIAL_REMOTE_SYNC,
  colleges: INITIAL_COLLEGES,
  participants: INITIAL_PARTICIPANTS,
  events: INITIAL_EVENTS,
  registrations: INITIAL_REGISTRATIONS,
  venues: INITIAL_VENUES,
  schedule: INITIAL_SCHEDULE,
  programs: INITIAL_PROGRAMS,
  eventSectionVersion: EVENT_SECTION_VERSION,
  scheduleSettings: DEFAULT_SCHEDULE_SETTINGS,
  judges: INITIAL_JUDGES,
  scores: INITIAL_SCORES,
  pendingScores: [] as PendingScoreInfo[],
  pendingRegistrations: [] as PendingRegistrationInfo[],
  resultVersions: INITIAL_RESULT_VERSIONS,
  penalties: INITIAL_PENALTIES,
  appeals: INITIAL_APPEALS,
  replacements: INITIAL_REPLACEMENTS,
  committees: INITIAL_COMMITTEES,
  committeeMembers: [],
  tasks: INITIAL_TASKS,
  albums: INITIAL_ALBUMS,
  mediaFrames: loadMediaStudioBucket().mediaFrames,
  mediaPosts: loadMediaStudioBucket().mediaPosts,
  news: INITIAL_NEWS,
  certificates: INITIAL_CERTIFICATES,
  auditLogs: INITIAL_AUDIT_LOGS,
  passwordResetRequests: [] as PasswordResetRequest[],
  passwordResetsLoading: false,
  passwordResetsError: null,
  passwordResetsLoadedAt: null,
  announcements: INITIAL_ANNOUNCEMENTS,
  users: [
    { id: 'usr-1', name: 'Controller Imtiaz Ali', email: 'admin@demo.thanafus.edu', role: 'super_admin' as DemoRole, collegeOrUnit: 'University Secretariat', status: 'active' as const, lastActive: 'Just now' },
    { id: 'usr-2', name: 'Zaid K.', email: 'leader.alqalam@demo.thanafus.edu', role: 'college_leader' as DemoRole, collegeOrUnit: 'Al-Qalam College', status: 'active' as const, lastActive: '12m ago' },
    { id: 'usr-3', name: 'Ustad Farhan Nizami', email: 'judge.farhan@demo.thanafus.edu', role: 'judge' as DemoRole, collegeOrUnit: 'Classical Music Panel', status: 'active' as const, lastActive: '18m ago' },
    { id: 'usr-4', name: 'Nihaara S.', email: 'media.nihaara@demo.thanafus.edu', role: 'media_team' as DemoRole, collegeOrUnit: 'Media & Press Desk', status: 'active' as const, lastActive: '25m ago' },
    { id: 'usr-5', name: 'Arjun Menon', email: 'coord.arjun@demo.thanafus.edu', role: 'coordinator' as DemoRole, collegeOrUnit: 'Stage Committee', status: 'active' as const, lastActive: '5m ago' },
  ],
  tickets: [
    { id: 'tkt-1', subject: 'Requesting extra 10 mins for Amphitheatre soundcheck', fromName: 'Zaid K. (Al-Qalam)', role: 'college_leader' as DemoRole, priority: 'high' as const, status: 'open' as const, createdAt: '11:40 AM' },
    { id: 'tkt-2', subject: 'Audio track upload format clarification (WAV vs MP3)', fromName: 'Hana M. (Darul Hikma)', role: 'college_leader' as DemoRole, priority: 'medium' as const, status: 'resolved' as const, createdAt: '10:15 AM' },
  ],
  incidents: [
    { id: 'inc-1', venueName: 'Main Stage — Amphitheatre Noor', title: 'Wireless mic battery swap needed for Q12', severity: 'medium' as const, status: 'open' as const, reportedBy: 'Arjun Menon', timestamp: '12:45 PM' },
    { id: 'inc-2', venueName: 'Atelier Gallery Studio', title: 'Extra A2 cotton sheets delivered', severity: 'low' as const, status: 'resolved' as const, reportedBy: 'Shabnam K.', timestamp: '10:30 AM' },
  ],
})

export const useFestStore = create<FestState>()(
  persist(
    (set, get) => {
      /**
       * Save this college's roster to the shared row and report the answer. The old
       * code fired the save and dropped the result, so a college never learned that
       * its roster stayed in its own browser.
       */
      const saveRoster = (participants: Participant[]): Promise<void> => {
        const pending = pushCollegeRoster(get(), participants)
        if (!pending) return Promise.resolve()
        const startedAt = new Date().toISOString()
        set({ rosterSync: { status: 'saving', message: null, at: startedAt } })
        return pending.then((result) => {
          const at = new Date().toISOString()
          if (result.ok) {
            set({ rosterSync: { status: 'saved', message: null, at } })
            return
          }
          set({
            rosterSync: { status: 'failed', message: result.message, at },
            toastMessage: `Roster not saved: ${result.message}`,
          })
        })
      }

      return {
        ...getInitialState(),

        setRole: (role) => {
          const state = get()
          const nextRole = state.lockedCollegeSession ? 'college_leader' : role
          const enteringLeaderPanel =
            nextRole === 'college_leader' && state.currentRole !== 'college_leader'
          set({ currentRole: nextRole })
          // An admin opening the leader panel in this browser must see the shared row, not
          // whatever this browser saved last. One silent read on the way in; the tick and
          // the leader pages' own reads keep it current after that.
          if (enteringLeaderPanel && state.authenticatedRole === 'super_admin') {
            void syncFestStateFromSupabase()
          }
        },
        setCurrentCollege: (collegeId) => {
          rememberSelectedCollege(collegeId)
          set((state) => ({
            currentCollegeId: state.lockedCollegeSession ?? collegeId,
          }))
        },
        loginAdminSession: (username) => {
          set({
            authenticatedRole: 'super_admin',
            authenticatedUsername: username,
            lockedCollegeSession: null,
            currentRole: 'super_admin',
          })
          // A fresh sign-in is exactly when the shared row should replace this browser's copy.
          void syncFestStateFromSupabase()
          // Reset requests live in their own table, so they arrive with the sign-in too.
          void get().loadPasswordResetRequests()
        },
        loginCollegeSession: (collegeId) => {
          set((state) => {
            const col = state.colleges.find((c) => c.id === collegeId)
            return {
              authenticatedRole: 'college_leader',
              authenticatedUsername: col?.username || col?.code || collegeId,
              lockedCollegeSession: collegeId,
              currentCollegeId: collegeId,
              currentRole: 'college_leader',
            }
          })
          rememberSelectedCollege(collegeId)
          // Opening the panel puts this college's roster in the shared row, so the
          // admin can read the names on entries that are already registered.
          void saveRoster(get().participants)
          // Signing in is exactly when the shared copy should replace this browser's own,
          // and when every entry this browser was holding is offered to the database again.
          void (async () => {
            await syncFestStateFromSupabase(true)
            await get().resumePendingRegistrations()
          })()
        },
        loginJudgeSession: (judgeId, username) => {
          set({
            authenticatedRole: 'judge',
            authenticatedUsername: username,
            lockedCollegeSession: null,
            currentJudgeId: judgeId,
            currentRole: 'judge',
          })
          void syncFestStateFromSupabase()
        },
        loginMediaSession: (name) =>
          set({
            authenticatedRole: 'media_team',
            authenticatedUsername: name || 'Media Team',
            lockedCollegeSession: null,
            currentRole: 'media_team',
          }),
        loginParticipantSession: (participantId) =>
          set((state) => {
            const person = state.participants.find((each) => each.id === participantId)
            return {
              authenticatedRole: 'participant',
              authenticatedUsername: person?.chestNumber || person?.fullName || participantId,
              lockedCollegeSession: null,
              lockedParticipantId: participantId,
              currentParticipantId: participantId,
              currentRole: 'participant',
            }
          }),
        setMediaAccessCode: (code) =>
          set({ mediaAccessCode: code.trim(), toastMessage: code.trim() ? 'Media team code saved' : 'Media team code cleared' }),
        logoutCollegeSession: () =>
          set({
            authenticatedRole: null,
            authenticatedUsername: null,
            lockedCollegeSession: null,
            toastMessage: 'Signed out successfully',
          }),
        logoutSession: () =>
          set({
            authenticatedRole: null,
            authenticatedUsername: null,
            lockedCollegeSession: null,
            lockedParticipantId: null,
            // The reset list is admin-only; it must not linger for the next role.
            passwordResetRequests: [],
            passwordResetsLoadedAt: null,
            toastMessage: 'Signed out successfully',
          }),
        setCurrentJudge: (judgeId) => set({ currentJudgeId: judgeId }),
        addJudge: (input) => {
          const state = get()
          const created: Judge = {
            id: `jdg-${Date.now()}`,
            name: input.name.trim(),
            email: input.email.trim(),
            phone: input.phone.trim(),
            specialty: 'music',
            affiliation: 'Official Adjudication Panel',
            available: true,
            assignedEventIds: state.events.map((e) => e.id),
            bio: 'Official THANAFUS 7.0 Judge',
            createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          }
          set({
            judges: [created, ...state.judges],
            toastMessage: `Created Judge account: ${created.name}`,
          })
          return created
        },
        updateJudge: (id, patch) =>
          set((state) => ({
            judges: state.judges.map((j) => (j.id === id ? { ...j, ...patch } : j)),
            toastMessage: 'Judge details updated',
          })),
        deleteJudge: (id) =>
          set((state) => ({
            judges: state.judges.filter((j) => j.id !== id),
            toastMessage: 'Judge removed',
          })),
        setDashboardTheme: (dashboardTheme) => set({ dashboardTheme }),
        toggleRegistrationOpen: () =>
          set((state) => ({
            registrationOpen: !state.registrationOpen,
            toastMessage: !state.registrationOpen ? 'Registration window opened (Demo)' : 'Registration window closed (Demo)',
          })),
        /**
         * One gateway's window. Opening a gateway also lifts the fest-wide switch, because
         * "open Gateway 2" cannot mean anything while the whole fest is closed.
         */
        setGatewayRegistrationOpen: (gateway, open) =>
          set((state) => ({
            registrationGateways: { ...state.registrationGateways, [gateway]: open },
            registrationOpen: open ? true : state.registrationOpen,
            toastMessage: `${gatewayShort(gateway)} registration ${open ? 'open - colleges can add and change entries' : 'closed - entries are locked'}`,
          })),
        toggleJudgeScoringOpen: () =>
          set((state) => ({
            judgeScoringOpen: !state.judgeScoringOpen,
            toastMessage: !state.judgeScoringOpen
              ? 'Judge grade & prize editing enabled'
              : 'Judge grade & prize editing locked by Admin',
          })),
        updateParticipationLimits: (patch) =>
          set((state) => ({
            participationLimits: { ...state.participationLimits, ...patch },
            toastMessage: 'Participation limits saved & enforced',
          })),
        showToast: (toastMessage) => set({ toastMessage }),
        clearToast: () => set({ toastMessage: null }),
        retryRosterSync: () => saveRoster(get().participants),

        ensurePhotosForColleges: async (collegeIds, force = false) => {
          const unique = [...new Set(collegeIds.filter(Boolean))]
          let next = 0
          // Two at a time: a phone reading forty colleges does not need forty requests open.
          const worker = async () => {
            while (next < unique.length) {
              const collegeId = unique[next]
              next += 1
              const photos = await fetchCollegePhotos(collegeId, force)
              if (photos) applyCollegePhotos(collegeId, photos)
            }
          }
          await Promise.all([worker(), worker()])
        },

        ensurePhotoForParticipant: async (participantId) => {
          const photo = await fetchParticipantPhoto(participantId)
          if (!photo) return
          const state = get()
          const person = state.participants.find((p) => p.id === participantId)
          if (!person || person.photoUrl === photo) return
          isMergingPhotos = true
          try {
            set({
              participants: state.participants.map((p) =>
                p.id === participantId ? { ...p, photoUrl: photo } : p,
              ),
            })
          } finally {
            isMergingPhotos = false
          }
        },

        savePhotoNow: async (participantId) => {
          const person = get().participants.find((p) => p.id === participantId)
          if (!person?.photoUrl) return false
          // Goes through the same queue as every other photo, so the save the watcher
          // already started is the save this waits for - never two writes of one photo.
          pendingPhotos.set(person.id, { photo: person.photoUrl, lastAttemptAt: Date.now() })
          photoWriteQueue.add(person.id)
          // Wait for this photo's own turn, retries included, so the caller can show
          // "Saving photo..." for as long as the save really takes.
          for (let tick = 0; tick < 100; tick += 1) {
            await flushPhotoWrites()
            if (isPhotoStored(person.id, person.photoUrl)) return true
            if (!photoWriteRun && !photoWriteQueue.has(person.id)) return false
            await new Promise((resolve) => setTimeout(resolve, 200))
          }
          return isPhotoStored(person.id, person.photoUrl)
        },

        // One press renumbers every student in the fest from T11 upward, college by college
        // and by chest number inside a college. Entries and scores follow their student, and
        // the whole roster goes out in a single write.
        assignFestWideCodeLetters: () => {
          const state = get()
          const plan = buildFestWideCodeLetterPlan(state.participants, state.colleges)
          const letterByParticipant = new Map(plan.map((row) => [row.participantId, row.newLetter]))
          const participantsNext = state.participants.map((person) => {
            const letter = letterByParticipant.get(person.id)
            return letter && letter !== person.codeLetter ? { ...person, codeLetter: letter } : person
          })
          const registrationsNext = state.registrations.map((reg) => {
            const captainId = reg.captainId ?? reg.participantIds[0]
            const letter = captainId ? letterByParticipant.get(captainId) : undefined
            return letter && letter !== reg.codeLetter ? { ...reg, codeLetter: letter } : reg
          })
          const letterByRegistration = new Map(registrationsNext.map((reg) => [reg.id, reg.codeLetter]))
          const scoresNext = state.scores.map((score) => {
            const letter = letterByRegistration.get(score.registrationId)
            return letter && letter !== score.codeLetter ? { ...score, codeLetter: letter } : score
          })
          const changed = plan.filter((row) => row.oldLetter && row.oldLetter !== row.newLetter).length
          const firstTime = plan.filter((row) => !row.oldLetter).length
          set({ participants: participantsNext, registrations: registrationsNext, scores: scoresNext })
          saveRosterBackup(state.currentCollegeId, participantsNext)
          return { total: plan.length, changed, firstTime }
        },

        // One press renumbers every student in the fest: Gateway 1 from HFZ001, Gateway 2
        // carrying on from where Gateway 1 ended, Gateway 3 after that. An old letter is
        // replaced, entries and scores follow their student, and the roster goes out in a
        // single write.
        renumberCodeLetters: () => {
          const state = get()
          const run = buildCodeLetterRenumber(state.participants, state.colleges)
          // Step one, clear: every letter in the row goes, on students, entries and scores, so
          // an old letter like T11 cannot survive anywhere. A student the plan could not place
          // ends up with no letter rather than keeping a stale one.
          const clearedParticipants = state.participants.map((person) =>
            (person.codeLetter ?? '').trim() ? { ...person, codeLetter: '' } : person,
          )
          const clearedRegistrations = state.registrations.map((reg) =>
            (reg.codeLetter ?? '').trim() ? { ...reg, codeLetter: '' } : reg,
          )
          const clearedScores = state.scores.map((score) =>
            (score.codeLetter ?? '').trim() ? { ...score, codeLetter: '' } : score,
          )
          const cleared = state.participants.filter((person) => (person.codeLetter ?? '').trim()).length
          // Step two, assign: one plan built before anything changes, so the letters are known
          // in full first. Both steps land in one state update and one save, so the row can
          // never hold half a series.
          const letterByParticipant = new Map(run.entries.map((row) => [row.participantId, row.newLetter]))
          const participantsNext = clearedParticipants.map((person) => {
            const letter = letterByParticipant.get(person.id)
            return letter ? { ...person, codeLetter: letter } : person
          })
          const registrationsNext = clearedRegistrations.map((reg) => {
            const captainId = reg.captainId ?? reg.participantIds[0]
            const letter = captainId ? letterByParticipant.get(captainId) : undefined
            return letter ? { ...reg, codeLetter: letter } : reg
          })
          const letterByRegistration = new Map(registrationsNext.map((reg) => [reg.id, reg.codeLetter]))
          const scoresNext = clearedScores.map((score) => {
            const letter = letterByRegistration.get(score.registrationId)
            return letter ? { ...score, codeLetter: letter } : score
          })
          set({ participants: participantsNext, registrations: registrationsNext, scores: scoresNext })
          saveRosterBackup(state.currentCollegeId, participantsNext)
          return { blocks: run.blocks, total: run.total, cleared, replaced: run.replaced }
        },

        // One gateway on its own: Gateway 2 or Gateway 3 numbered after every number in
        // use anywhere, so Gateway 1's printed codes can never move. Only that gateway's
        // students, their entries and their scores are rewritten.
        renumberGatewayCodeLetters: (gateway) => {
          const state = get()
          const run = buildGatewayCodeLetterRenumber(state.participants, state.colleges, gateway)
          const inScope = new Set(run.entries.map((row) => row.participantId))
          const letterByParticipant = new Map(run.entries.map((row) => [row.participantId, row.newLetter]))
          const captainOf = (reg: { captainId?: string; participantIds: string[] }) =>
            reg.captainId ?? reg.participantIds[0]
          const captainByRegistration = new Map(state.registrations.map((reg) => [reg.id, captainOf(reg)]))

          // Step one, clear: a stale letter on one of these students, on their entries or
          // on their scores goes first, so an old letter cannot survive anywhere.
          const clearedParticipants = state.participants.map((person) =>
            inScope.has(person.id) && (person.codeLetter ?? '').trim() ? { ...person, codeLetter: '' } : person,
          )
          const clearedRegistrations = state.registrations.map((reg) => {
            const captain = captainOf(reg)
            return captain && inScope.has(captain) && (reg.codeLetter ?? '').trim()
              ? { ...reg, codeLetter: '' }
              : reg
          })
          const clearedScores = state.scores.map((score) => {
            const captain = captainByRegistration.get(score.registrationId)
            return captain && inScope.has(captain) && (score.codeLetter ?? '').trim()
              ? { ...score, codeLetter: '' }
              : score
          })
          const cleared = state.participants.filter(
            (person) => inScope.has(person.id) && (person.codeLetter ?? '').trim(),
          ).length

          // Step two, assign: the plan was built before anything changed, so the whole
          // series is known first and the row is never left half-numbered.
          const participantsNext = clearedParticipants.map((person) => {
            const letter = letterByParticipant.get(person.id)
            return letter ? { ...person, codeLetter: letter } : person
          })
          const registrationsNext = clearedRegistrations.map((reg) => {
            const captain = captainOf(reg)
            const letter = captain ? letterByParticipant.get(captain) : undefined
            return letter ? { ...reg, codeLetter: letter } : reg
          })
          const letterByRegistration = new Map(registrationsNext.map((reg) => [reg.id, reg.codeLetter]))
          const scoresNext = clearedScores.map((score) => {
            const letter = letterByRegistration.get(score.registrationId)
            return letter ? { ...score, codeLetter: letter } : score
          })

          set({ participants: participantsNext, registrations: registrationsNext, scores: scoresNext })
          saveRosterBackup(state.currentCollegeId, participantsNext)
          return {
            gateway,
            blocks: run.blocks,
            total: run.total,
            cleared,
            replaced: run.replaced,
            firstNumber: run.firstNumber,
            lastNumber: run.lastNumber,
          }
        },

        addParticipant: (input) => {
          const state = get()
          const nextNum = 101 + state.participants.length
          const parts = input.fullName.trim().split(/\s+/)
          const avatarSeed = `${parts[0]?.[0] ?? 'T'}${parts[1]?.[0] ?? 'H'}`.toUpperCase()
          const customChest = input.chestNumber?.trim().toUpperCase()
          const created: Participant = {
            ...input,
            id: `part-${Date.now()}`,
            chestNumber: customChest || `TF-${nextNum}`,
            avatarSeed,
            individualPoints: 0,
            codeLetter: input.codeLetter,
          }
          const nextParticipants = [created, ...state.participants]
          set({
            participants: nextParticipants,
            toastMessage: `Added ${created.fullName} (${created.chestNumber})`,
          })
          saveRosterBackup(state.currentCollegeId, nextParticipants)
          saveRoster(nextParticipants)
          return created
        },

        adoptRoster: (rows) => {
          const state = get()
          const byId = new Map(state.participants.map((p) => [p.id, p]))
          let added = 0
          rows.forEach((row) => {
            if (byId.has(row.id)) return
            byId.set(row.id, row)
            added += 1
          })
          if (added === 0) return 0
          const nextParticipants = [...byId.values()]
          set({
            participants: nextParticipants,
            toastMessage: `${added} student${added === 1 ? '' : 's'} put on the roster`,
          })
          saveRosterBackup(state.currentCollegeId, nextParticipants)
          saveRoster(nextParticipants)
          return added
        },

        updateParticipant: (id, patch) => {
          const state = get()
          const nextParticipants = state.participants.map((p) => (p.id === id ? { ...p, ...patch } : p))
          saveRosterBackup(state.currentCollegeId, nextParticipants)
          set({
            participants: nextParticipants,
            toastMessage: 'Participant profile updated',
          })
          saveRoster(nextParticipants)
        },

        deleteParticipant: (id) => {
          const state = get()
          addDeletedId('participants', id)
          const nextParticipants = state.participants.filter((p) => p.id !== id)
          set({
            participants: nextParticipants,
            toastMessage: 'Participant removed from the roster',
          })
          saveRoster(nextParticipants)
        },

        toggleCheckIn: (chestOrId) => {
          const state = get()
          const target = state.participants.find(
            (p) => p.id === chestOrId || p.chestNumber.toLowerCase() === chestOrId.trim().toLowerCase()
          )
          if (!target) return null
          const updated = { ...target, checkedIn: !target.checkedIn }
          set({
            participants: state.participants.map((p) => (p.id === target.id ? updated : p)),
            toastMessage: `${updated.fullName} (${updated.chestNumber}) ${updated.checkedIn ? 'checked in' : 'check-in cleared'}`,
          })
          return updated
        },

        updateCollegeStatus: (collegeId, status) =>
          set((state) => ({
            colleges: state.colleges.map((c) => (c.id === collegeId ? { ...c, status } : c)),
            toastMessage: `College status updated to ${status}`,
          })),

        submitRegistration: (reg) => {
          const state = get()
          const event = state.events.find((e) => e.id === reg.eventId)
          if (!event) return { ok: false, error: 'Event not found.' }
          // The gateway the entry belongs to, not the whole fest: each gateway closes on
          // its own day, so a college in Gateway 2 can still register while Gateway 1 is done.
          // A college this browser has never held is left to the database to judge.
          const entryCollege = state.colleges.find((c) => c.id === reg.collegeId)
          const entryGateway = entryCollege ? entryGatewayOf(reg, state.colleges) : ''
          if (entryGateway && !gatewayRegistrationOpen(state, entryGateway)) {
            return {
              ok: false,
              error: `${gatewayClosedNotice(entryGateway)} New entries cannot be added now. Ask the admin to open it.`,
            }
          }

          const limits = state.participationLimits || DEFAULT_PARTICIPATION_LIMITS
          const maxCollege = limits.maxEntriesPerCollegePerItem > 0 ? limits.maxEntriesPerCollegePerItem : event.maxEntriesPerCollege
          const existingCollegeEntries = state.registrations.filter(
            (r) => r.eventId === reg.eventId && r.collegeId === reg.collegeId && r.status !== 'rejected'
          )
          if (existingCollegeEntries.length >= maxCollege) {
            return {
              ok: false,
              error: `College Entry Limit: Maximum ${maxCollege} entry per college is allowed for ${event.title}.`,
            }
          }
          if (reg.participantIds.length < event.minMembers || reg.participantIds.length > event.maxMembers) {
            return {
              ok: false,
              error: `Team Size Rule: ${event.title} requires ${event.minMembers === event.maxMembers ? `strictly ${event.minMembers}` : `${event.minMembers}–${event.maxMembers}`} participant(s).`,
            }
          }

          const isHifzEvent = (title: string) => /\bhifz\b/i.test(title)
          const targetIsIndividual = event.participationType === 'individual'
          const targetIsHifz = isHifzEvent(event.title)

          for (const pid of reg.participantIds) {
            const student = state.participants.find((p) => p.id === pid)
            const studentLabel = student ? `${student.fullName} (${student.chestNumber})` : pid

            if (student && !event.ageCategories.includes('general')) {
              if (!event.ageCategories.includes(student.ageCategory)) {
                return {
                  ok: false,
                  error: `Category Rule: ${studentLabel} (${student.ageCategory}) is not eligible for ${event.title} (${event.ageCategories.join('/')}).`,
                }
              }
            }

            const studentRegs = state.registrations.filter(
              (r) => r.status !== 'rejected' && r.participantIds.includes(pid)
            )

            const indCount = studentRegs.filter((r) => {
              const ev = state.events.find((e) => e.id === r.eventId)
              return ev?.participationType === 'individual'
            }).length
            const grpCount = studentRegs.filter((r) => {
              const ev = state.events.find((e) => e.id === r.eventId)
              return ev && ev.participationType !== 'individual'
            }).length

            if (targetIsIndividual && limits.maxIndividualPerStudent > 0 && indCount >= limits.maxIndividualPerStudent) {
              return {
                ok: false,
                error: `Limit Reached: ${studentLabel} has already reached the maximum limit of ${limits.maxIndividualPerStudent} Individual items.`,
              }
            }
            if (!targetIsIndividual && limits.maxGroupPerStudent > 0 && grpCount >= limits.maxGroupPerStudent) {
              return {
                ok: false,
                error: `Limit Reached: ${studentLabel} has already reached the maximum limit of ${limits.maxGroupPerStudent} Group items.`,
              }
            }
            if (targetIsHifz && limits.maxHifzPerStudent > 0) {
              const hasHifzCount = studentRegs.filter((r) => {
                const ev = state.events.find((e) => e.id === r.eventId)
                return ev ? isHifzEvent(ev.title) : false
              }).length
              if (hasHifzCount >= limits.maxHifzPerStudent) {
                return {
                  ok: false,
                  error: `Hifz Limit Reached: ${studentLabel} is already registered in a Hifz item (max ${limits.maxHifzPerStudent} Hifz item per student).`,
                }
              }
            }
          }

          const college = state.colleges.find((c) => c.id === reg.collegeId)
          // No code letter is invented at registration any more. An entry carries the
          // captain's letter when the student already has one; otherwise it stays blank
          // until the fest-wide assignment runs, so two colleges can never mint the same
          // T-number behind the admin's back.
          const captain = state.participants.find((p) => p.id === (reg.captainId ?? reg.participantIds[0]))
          const codeLetter = captain?.codeLetter?.trim().toUpperCase() ?? ''
          // The names travel with the entry itself, so the admin can read who it is
          // even on a device that has never held this college's roster.
          const participantsOnEntry = reg.participantIds
            .map((pid) => state.participants.find((p) => p.id === pid))
            .filter((p): p is Participant => Boolean(p))
            .map((p) => ({ id: p.id, fullName: p.fullName, chestNumber: p.chestNumber }))
          const newReg: Registration = {
            ...reg,
            ...(participantsOnEntry.length > 0 ? { participants: participantsOnEntry } : {}),
            gateway: reg.gateway || college?.district || 'Gateway 1 · Azhiyur',
            id: `reg-${Date.now()}`,
            codeLetter,
            status: 'approved',
            submittedAt: new Date().toLocaleString(),
          }
          // The entry is on screen, and the toast says only that. Whether it is live is the
          // server's answer, and it is not assumed any more.
          set({
            registrations: [newReg, ...state.registrations],
            pendingRegistrations: [
              ...state.pendingRegistrations.filter((p) => p.id !== newReg.id),
              { id: newReg.id, message: 'Saving to the shared database...', attempts: 0, at: Date.now() },
            ],
            toastMessage: `Entry added for ${event.title} (Code ${codeLetter}) - saving to the shared database`,
          })
          void get().saveRegistrationNow(newReg.id)
          return { ok: true, id: newReg.id }
        },

        saveRegistrationNow: async (registrationId) => {
          const findReg = () => get().registrations.find((r) => r.id === registrationId)
          const mark = (message: string, attempts: number) =>
            set({
              pendingRegistrations: [
                ...get().pendingRegistrations.filter((p) => p.id !== registrationId),
                { id: registrationId, message, attempts, at: Date.now() },
              ],
            })
          const clear = () =>
            set({ pendingRegistrations: get().pendingRegistrations.filter((p) => p.id !== registrationId) })
          if (!findReg()) return { ok: false, message: 'That entry is no longer on this device.' }
          mark('Saving to the shared database...', 0)
          let last = { ok: false, message: 'The entry has not reached the shared database yet.' }
          for (let attempt = 0; attempt <= REGISTRATION_RETRY_DELAYS_MS.length; attempt += 1) {
            if (attempt > 0) {
              await new Promise((resolve) => setTimeout(resolve, REGISTRATION_RETRY_DELAYS_MS[attempt - 1]))
            }
            const reg = findReg()
            if (!reg) return { ok: false, message: 'That entry is no longer on this device.' }
            const result = await submitRegistrationRemoteDetailed(reg)
            if (result.ok) {
              clear()
              set({
                toastMessage: `Entry saved to the shared database${reg.codeLetter ? ` (Code ${reg.codeLetter})` : ''}`,
              })
              return { ok: true }
            }
            last = { ok: false, message: result.message }
            mark(result.message, attempt + 1)
            // A refusal that names the account (signed out, signed in as the admin, another
            // college) cannot be fixed by trying again: the leader has to sign in as the
            // college. Keep the entry and say so once.
            if (!result.retryable) break
          }
          // Still held: say so in plain words and keep the row until it is saved or discarded.
          set({
            toastMessage: `Entry not saved: ${last.message} It is still on this device - Retry when you are ready.`,
          })
          return last
        },

        resumePendingRegistrations: async () => {
          if (get().authenticatedRole !== 'college_leader') return
          if (get().pendingRegistrations.length === 0) return
          const session = await describeLeaderSession()
          // Only a college session can save an entry; anything else would be refused again.
          if (session.kind !== 'college') return
          const held = get().pendingRegistrations.map((p) => p.id)
          for (const id of held) {
            if (!get().registrations.find((r) => r.id === id)) continue
            await get().saveRegistrationNow(id)
          }
        },

        reviewRegistration: (regId, status, remarks) =>
          set((state) => ({
            registrations: state.registrations.map((r) =>
              r.id === regId ? { ...r, status, adminRemarks: remarks ?? r.adminRemarks } : r
            ),
            auditLogs: [
              {
                id: `aud-${Date.now()}`,
                actor: 'Super Admin (Demo)',
                role: 'super_admin',
                action: status === 'approved' ? 'APPROVED_REGISTRATION' : 'REJECTED_REGISTRATION',
                target: regId,
                timestamp: new Date().toLocaleTimeString(),
                severity: status === 'approved' ? 'info' : 'warning',
              },
              ...state.auditLogs,
            ],
            toastMessage: `Registration ${status}`,
          })),

        addScheduleSlot: (slot) =>
          set((state) => ({
            schedule: [...state.schedule, { ...slot, id: `slot-${Date.now()}` }],
            toastMessage: 'Schedule slot added',
          })),

        generateScheduleFromEvents: () => {
          const state = get()
          const scheduled = new Set(state.schedule.map((s) => s.eventId))
          const pending = state.events
            .filter((e) => !scheduled.has(e.id))
            .sort((a, b) => a.day - b.day || a.code.localeCompare(b.code))
          if (pending.length === 0) return 0
          const fmt = (minutes: number) =>
            `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
          const cursor: Record<number, number> = { 1: 9 * 60, 2: 9 * 60, 3: 9 * 60, 4: 9 * 60 }
          const created: ScheduleSlot[] = pending.map((ev) => {
            const day = (ev.day >= 1 && ev.day <= 4 ? ev.day : 1) as 1 | 2 | 3 | 4
            const duration = Math.max(ev.durationMinutes || 20, 20)
            const start = cursor[day] ?? 9 * 60
            const end = start + duration
            cursor[day] = end + 10
            return {
              id: `slot-${ev.id}`,
              eventId: ev.id,
              venueId: ev.venueId,
              day,
              startTime: fmt(start),
              endTime: fmt(end),
              judgeIds: ev.assignedJudgeIds ?? [],
              status: 'scheduled' as const,
            }
          })
          set({
            schedule: [...state.schedule, ...created],
            toastMessage: `${created.length} schedule slots created from events`,
          })
          return created.length
        },

        autoScheduleGateway: (gateway, orderedEventIds) => {
          const state = get()
          const toMins = (t: string) => {
            const [h, m] = t.split(':').map(Number)
            return (h || 0) * 60 + (m || 0)
          }
          const fmt = (minutes: number) =>
            `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

          // This gateway's programs: every event that has an entry from a college
          // sitting in the gateway.
          const gatewayRegs = state.registrations.filter((r) => {
            const col = state.colleges.find((c) => c.id === r.collegeId)
            const gw = r.gateway || col?.district || ''
            return gw === gateway && r.status !== 'rejected'
          })
          const eventIds = Array.from(new Set(gatewayRegs.map((r) => r.eventId)))
          const ordered = [
            ...orderedEventIds.filter((id) => eventIds.includes(id)),
            ...eventIds
              .filter((id) => !orderedEventIds.includes(id))
              .sort((a, b) =>
                (state.events.find((e) => e.id === a)?.code ?? '').localeCompare(
                  state.events.find((e) => e.id === b)?.code ?? '',
                ),
              ),
          ]

          const participantsFor = (eventId: string) => {
            const ids = new Set<string>()
            state.registrations.forEach((r) => {
              if (r.eventId === eventId && r.status !== 'rejected') r.participantIds.forEach((p) => ids.add(p))
            })
            return ids
          }

          const DAY_START = 9 * 60
          const DAY_END = 20 * 60
          const others = state.schedule.filter((s) => s.gateway !== gateway)
          const existing = state.schedule.filter((s) => s.gateway === gateway)

          // Manual work survives a re-generate. A time lock keeps a slot exactly where it
          // is; a date lock keeps only its day, so it may still be re-timed inside that day.
          const fixedSlots = existing.filter((s) => s.lockedTime)
          const dateOnlySlots = existing.filter((s) => s.lockedDate && !s.lockedTime)
          const fixedEventIds = new Set(fixedSlots.map((s) => s.eventId))
          const dateLockedEventIds = new Set(dateOnlySlots.map((s) => s.eventId))

          const created: ScheduleSlot[] = []
          const unscheduled: string[] = []
          const avoided: { eventTitle: string; artists: string[]; placedAt: string }[] = []
          const gatewayTag = (gateway.split('·')[0] || 'gateway').replace(/\s+/g, '').toLowerCase()

          const place = (ev: EventItem, duration: number, artists: Set<string>, days: number[]) => {
            const clashArtists = new Set<string>()
            for (const day of days) {
              let start = DAY_START
              while (start + duration <= DAY_END) {
                const end = start + duration
                let conflictEnd: number | null = null
                for (const s of [...others, ...fixedSlots, ...created]) {
                  if (s.day !== day) continue
                  const sStart = toMins(s.startTime)
                  const sEnd = toMins(s.endTime)
                  if (!(start < sEnd && sStart < end)) continue
                  const otherArtists = participantsFor(s.eventId)
                  const sharedArtists = Array.from(artists).filter((p) => otherArtists.has(p))
                  const sharedJudge = (s.judgeIds ?? []).some((j) => (ev.assignedJudgeIds ?? []).includes(j))
                  if (s.venueId === ev.venueId || sharedArtists.length > 0 || sharedJudge) {
                    conflictEnd = Math.max(conflictEnd ?? 0, sEnd)
                    sharedArtists.forEach((pid) => clashArtists.add(pid))
                  }
                }
                if (conflictEnd === null) return { day, start, end, clashArtists }
                start = Math.ceil(conflictEnd / 5) * 5
              }
            }
            return null
          }

          const build = (ev: EventItem, day: number, start: number, end: number): ScheduleSlot => ({
            id: `slot-${gatewayTag}-${ev.id}`,
            eventId: ev.id,
            venueId: ev.venueId,
            day: day as 1 | 2 | 3 | 4,
            startTime: fmt(start),
            endTime: fmt(end),
            durationMinutes: end - start,
            judgeIds: ev.assignedJudgeIds ?? [],
            status: 'scheduled' as const,
            gateway,
          })

          // 1. Slots with a locked date but a free time: keep the day, find a free time on it.
          for (const eventId of ordered) {
            if (!dateLockedEventIds.has(eventId)) continue
            const ev = state.events.find((e) => e.id === eventId)
            const current = dateOnlySlots.find((s) => s.eventId === eventId)
            if (!ev || !current) continue
            const duration = Math.max(current.durationMinutes ?? ev.durationMinutes ?? 20, 5)
            const artists = participantsFor(eventId)
            const placed = place(ev, duration, artists, [current.day])
            if (placed) {
              created.push({ ...build(ev, placed.day, placed.start, placed.end), lockedDate: true })
              if (placed.clashArtists.size > 0) {
                avoided.push({
                  eventTitle: ev.title,
                  artists: Array.from(placed.clashArtists).map(
                    (pid) => state.participants.find((pp) => pp.id === pid)?.fullName ?? pid,
                  ),
                  placedAt: `Day ${placed.day}, ${fmt(placed.start)}-${fmt(placed.end)}`,
                })
              }
            } else {
              // Locked to a day it no longer fits on: leave it exactly where it is and let
              // the conflict panel flag it rather than silently dropping the admin's slot.
              created.push(current)
            }
          }

          // 2. Everything else: place in the order the admin set, around the locked slots.
          for (const eventId of ordered) {
            if (fixedEventIds.has(eventId) || dateLockedEventIds.has(eventId)) continue
            const ev = state.events.find((e) => e.id === eventId)
            if (!ev) continue
            const previous = existing.find((s) => s.eventId === eventId)
            const duration = Math.max(previous?.durationMinutes ?? ev.durationMinutes ?? 20, 5)
            const artists = participantsFor(eventId)
            const preferredDay = ev.day >= 1 && ev.day <= 4 ? ev.day : 1
            const dayOrder = [preferredDay, ...[1, 2, 3, 4].filter((d) => d !== preferredDay)]
            const placed = place(ev, duration, artists, dayOrder)
            if (placed) {
              created.push(build(ev, placed.day, placed.start, placed.end))
              if (placed.clashArtists.size > 0) {
                avoided.push({
                  eventTitle: ev.title,
                  artists: Array.from(placed.clashArtists).map(
                    (pid) => state.participants.find((pp) => pp.id === pid)?.fullName ?? pid,
                  ),
                  placedAt: `Day ${placed.day}, ${fmt(placed.start)}-${fmt(placed.end)}`,
                })
              }
            } else unscheduled.push(ev.title)
          }

          const scheduled = created.length + fixedSlots.length
          set({
            schedule: [...others, ...fixedSlots, ...created],
            toastMessage:
              scheduled === 0
                ? `Nothing scheduled for ${gateway}`
                : `${created.length} slot${created.length === 1 ? '' : 's'} scheduled for ${gateway}${fixedSlots.length ? `, ${fixedSlots.length} locked slot${fixedSlots.length === 1 ? '' : 's'} kept` : ''
                }${unscheduled.length ? `, ${unscheduled.length} could not fit` : ''}`,
          })
          return { created: created.length, kept: fixedSlots.length, unscheduled, avoided }
        },

        addProgram: (program) =>
          set((state) => ({
            programs: [...state.programs, program],
            toastMessage: 'Program added to the day',
          })),

        updateProgram: (programId, patch) =>
          set((state) => ({
            programs: state.programs.map((program) =>
              program.id === programId ? { ...program, ...patch } : program
            ),
          })),

        deleteProgram: (programId) =>
          set((state) => ({
            programs: state.programs.filter((program) => program.id !== programId),
            toastMessage: 'Program removed from the day',
          })),

        restoreSeedPrograms: () => {
          const state = get()
          const have = new Set(state.programs.map((program) => program.id))
          // A program already on the day under another id (an older list, an import)
          // counts as present: restoring never makes a second copy of it.
          const haveKey = new Set(state.programs.map(programDedupeKey))
          const missing = INITIAL_PROGRAMS.filter(
            (program) => !have.has(program.id) && !haveKey.has(programDedupeKey(program)),
          )
          if (missing.length === 0) {
            set({ toastMessage: 'The standard program list is already there' })
            return 0
          }
          set({
            programs: [...state.programs, ...missing],
            toastMessage: `${missing.length} programs restored: run Auto-Schedule Day to place them`,
          })
          return missing.length
        },

        // A hand-placed program is locked, so re-running the day leaves it exactly there.
        moveProgram: (programId, placement, lock = true) =>
          set((state) => ({
            programs: state.programs.map((program) =>
              program.id === programId
                ? { ...program, placement, pinnedSlot: null, isLocked: lock }
                : program
            ),
            toastMessage: lock ? 'Program moved and locked in place' : 'Program moved',
          })),

        pinProgram: (programId, placement) =>
          set((state) => ({
            programs: state.programs.map((program) =>
              program.id === programId
                ? { ...program, placement, pinnedSlot: null, isLocked: true }
                : program
            ),
            toastMessage: 'Program placed: the next auto-schedule keeps it here',
          })),

        unpinProgram: (programId) =>
          set((state) => ({
            programs: state.programs.map((program) =>
              program.id === programId ? { ...program, pinnedSlot: null, isLocked: false } : program
            ),
            toastMessage: 'Program unpinned',
          })),

        copyGatewayPrograms: (fromGateway, toGateway) => {
          const state = get()
          if (fromGateway === toGateway) return 0
          const source = state.programs.filter((program) => program.gateway === fromGateway)
          const target = state.programs.filter((program) => program.gateway === toGateway)
          const have = new Set(target.map(programIdentity))
          const targetColleges = state.colleges
            .filter((college) => (college.district ?? '') === toGateway)
            .map((college) => ({ name: college.shortName, id: college.id }))
          const additions: FestProgram[] = []
          source.forEach((program, index) => {
            if (have.has(programIdentity(program))) return
            const college = targetColleges.length > 0 ? targetColleges[index % targetColleges.length] : undefined
            additions.push({
              ...program,
              id: `prog-${toGateway.replace(/\W+/g, '').toLowerCase()}-${program.eventId ?? index}-${Date.now()}-${index}`,
              gateway: toGateway,
              collegeName: college?.name ?? program.collegeName,
              collegeId: college?.id ?? program.collegeId,
              // A copied item starts unscheduled: the day is his to plan.
              placement: null,
              pinnedSlot: null,
              isLocked: false,
              status: 'Draft',
              sequence: undefined,
            })
          })
          if (additions.length === 0) {
            set({ toastMessage: 'That day already has every item from this day' })
            return 0
          }
          set({
            programs: [...state.programs, ...additions],
            toastMessage: `${additions.length} items copied to ${gatewayShort(toGateway)}`,
          })
          return additions.length
        },

        tidyProgramList: () => {
          const state = get()
          const cleaned = dedupePrograms(state.programs)
          const levelled = balanceGatewayPrograms(cleaned.programs, GATEWAYS)
          if (cleaned.removed === 0 && levelled.added === 0) return 0
          set({
            programs: levelled.programs,
            toastMessage:
              cleaned.removed > 0
                ? `${cleaned.removed} duplicate program${cleaned.removed === 1 ? '' : 's'} removed, ${levelled.added} item${levelled.added === 1 ? '' : 's'} added so every day has the full list`
                : `${levelled.added} item${levelled.added === 1 ? '' : 's'} added so every gateway day has the full list`,
          })
          return cleaned.removed + levelled.added
        },

        applyCircularEventTimes: () => {
          const state = get()
          const eventById = new Map(state.events.map((event) => [event.id, event]))
          let changed = 0
          const programs = state.programs.map((program) => {
            // The event's Individual / Group setting is the truth for the length, so it is
            // carried over every time, even on a program that already has its minutes.
            const event = program.eventId ? eventById.get(program.eventId) : undefined
            const groupProgram = event ? event.participationType === 'group' : program.groupProgram
            // An off-stage item runs for everyone at once: the event's own setting says
            // so, so the length is the item's minutes and never one contestant's times
            // the number of them.
            const runsAtOnce = event ? event.stageType === 'off_stage' : program.runsAtOnce
            const flagChanged =
              program.groupProgram !== groupProgram || program.runsAtOnce !== runsAtOnce
            const next = flagChanged ? { ...program, groupProgram, runsAtOnce } : program
            if (flagChanged) changed += 1
            // A flipped flag changes what the stored number means, so it is worked out again.
            if (next.circularMinutes && !flagChanged) return next
            const patch = circularTimePatch(next.eventId)
            if (!patch) return next
            // A group item's number is the whole item's length; an individual one's is
            // what a single contestant takes.
            const minutesPerContestant = groupProgram ? undefined : patch.minutesPerContestant
            const fixedMinutes = groupProgram ? patch.fixedMinutes ?? patch.minutesPerContestant : undefined
            if (
              next.minutesPerContestant === minutesPerContestant &&
              next.fixedMinutes === fixedMinutes
            ) {
              return next
            }
            changed += 1
            return {
              ...next,
              minutesPerContestant,
              fixedMinutes,
              circularMinutes: true,
            }
          })
          if (changed > 0) set({ programs })
          return changed
        },

        applyCircularStages: (gateway) => {
          const state = get()
          let changed = 0
          const programs = state.programs.map((program) => {
            // A stage he set by hand is his; only an empty one takes the default.
            if (program.placement) return program
            if (gateway && program.gateway !== gateway) return program
            const venueId = defaultVenueFor(state.scheduleSettings, program.gateway, program.eventId)
            if (!venueId) return program
            changed += 1
            // The stage and nothing else: the day's running order sets the times.
            return { ...program, placement: { venueId } }
          })
          if (changed > 0) set({ programs })
          return changed
        },

        autoSchedulePrograms: (gateway) => {
          const state = get()
          // The day is planned for the entries the colleges actually sent: an item's
          // length and the students who cannot be in two places at once both come from
          // them, not from the list the programs were first created with.
          const counts = contestantCounts(state.programs, state.registrations, state.colleges)
          const entries = entriesByProgram(state.programs, state.registrations, state.colleges)
          const prepared = state.programs.map((program) => ({
            ...program,
            registeredContestants: counts.get(program.id),
            registeredParticipants: entries.get(program.id) ?? program.registeredParticipants,
          }))
          const result = autoScheduleGateway(prepared, gateway, state.scheduleSettings)
          const waiting = result.unscheduled.filter((entry) => entry.kind === 'no-entries').length
          const overflow = result.unscheduled.length - waiting
          set({
            programs: result.programs,
            toastMessage:
              result.unscheduled.length === 0
                ? `${result.placed} programs scheduled for ${gatewayShort(gateway)}${result.keptLocked > 0 ? `, ${result.keptLocked} locked kept in place` : ''
                }`
                : overflow === 0
                  ? `${result.placed} scheduled, ${waiting} waiting for entries`
                  : `${result.placed} scheduled, ${overflow} could not fit${waiting > 0 ? `, ${waiting} waiting for entries` : ''
                  }`,
          })
          return { placed: result.placed, keptLocked: result.keptLocked, unscheduled: result.unscheduled }
        },

        setGatewayProgramStatus: (gateway, status) => {
          const state = get()
          const placed = state.programs.filter(
            (program) => program.gateway === gateway && program.placement !== null,
          )
          if (placed.length === 0) {
            set({ toastMessage: 'Nothing is placed yet: auto-schedule the day first' })
            return 0
          }
          set({
            programs: state.programs.map((program) =>
              program.gateway === gateway && program.placement !== null
                ? { ...program, status }
                : program
            ),
            toastMessage:
              status === 'Published'
                ? `${placed.length} programs published for ${gatewayShort(gateway)}`
                : `${placed.length} programs saved as draft: the public page keeps the last published view`,
          })
          return placed.length
        },

        setScheduleSettings: (settings) =>
          set({
            scheduleSettings: settings,
            toastMessage: 'Schedule settings saved: dates, day window and stages updated',
          }),

        deleteScheduleSlot: (slotId) =>
          set((state) => ({
            schedule: state.schedule.filter((s) => s.id !== slotId),
            toastMessage: 'Schedule slot removed',
          })),

        clearGatewaySchedule: (gateway) =>
          set((state) => ({
            schedule: state.schedule.filter((s) => s.gateway !== gateway),
            toastMessage: `Schedule cleared for ${gateway}`,
          })),

        updateScheduleSlot: (slotId, patch) =>
          set((state) => ({
            schedule: state.schedule.map((s) => (s.id === slotId ? { ...s, ...patch } : s)),
            toastMessage: 'Schedule slot updated — conflict check refreshed',
          })),

        getScheduleConflicts: () => {
          const { schedule, venues, judges } = get()
          const conflicts: ScheduleConflict[] = []
          const toMins = (t: string) => {
            const [h, m] = t.split(':').map(Number)
            return (h || 0) * 60 + (m || 0)
          }

          for (let i = 0; i < schedule.length; i++) {
            for (let j = i + 1; j < schedule.length; j++) {
              const a = schedule[i]
              const b = schedule[j]
              if (a.day !== b.day) continue
              const overlap = toMins(a.startTime) < toMins(b.endTime) && toMins(b.startTime) < toMins(a.endTime)
              if (!overlap) continue

              if (a.venueId === b.venueId) {
                const vName = venues.find((v) => v.id === a.venueId)?.name ?? a.venueId
                conflicts.push({
                  slotId: a.id,
                  type: 'stage_overlap',
                  message: `Stage overlap at ${vName} on Day ${a.day} (${a.startTime}-${a.endTime} vs ${b.startTime}-${b.endTime})`,
                })
              }
              const sharedJudge = a.judgeIds.find((id) => b.judgeIds.includes(id))
              if (sharedJudge) {
                const jName = judges.find((jg) => jg.id === sharedJudge)?.name ?? sharedJudge
                conflicts.push({
                  slotId: a.id,
                  type: 'judge_double_booking',
                  message: `Judge double-booked: ${jName} on Day ${a.day}`,
                })
              }
            }
          }
          return conflicts
        },

        saveScore: (entry) => {
          set((state) => {
            const existing = state.scores.find(
              (s) => s.eventId === entry.eventId && s.registrationId === entry.registrationId
            )
            const reg = state.registrations.find((r) => r.id === entry.registrationId)
            const col = state.colleges.find((c) => c.id === entry.collegeId)
            const resolvedGateway = entry.gateway || reg?.gateway || col?.district || 'Gateway 1 · Azhiyur'
            const now = new Date().toLocaleTimeString()
            const nextScores = existing
              ? state.scores.map((s) =>
                s.id === existing.id ? { ...s, ...entry, gateway: resolvedGateway, updatedAt: now } : s
              )
              : [{ ...entry, gateway: resolvedGateway, id: `scr-${Date.now()}`, updatedAt: now }, ...state.scores]

            return {
              scores: nextScores,
              toastMessage: `Score for Code ${entry.codeLetter} saved on this device - sending to the shared database`,
            }
          })

          // A signed-in judge writes through the security-definer submit_score(). Whether it
          // landed is the server's answer, and it is not assumed any more.
          const saved = get().scores.find(
            (s) => s.eventId === entry.eventId && s.registrationId === entry.registrationId
          )
          if (!saved) return
          set({
            pendingScores: [
              ...get().pendingScores.filter((p) => p.id !== saved.id),
              { id: saved.id, message: 'Sending to the shared database...', attempts: 0, at: Date.now() },
            ],
          })
          void get().saveScoreNow(saved.id)
        },

        saveScoreNow: async (scoreId) => {
          const findScore = () => get().scores.find((s) => s.id === scoreId)
          const mark = (message: string, attempts: number) =>
            set({
              pendingScores: [
                ...get().pendingScores.filter((p) => p.id !== scoreId),
                { id: scoreId, message, attempts, at: Date.now() },
              ],
            })
          const clear = () => set({ pendingScores: get().pendingScores.filter((p) => p.id !== scoreId) })
          if (!findScore()) return { ok: false, message: 'That score is no longer on this device.' }
          if (get().authenticatedRole === 'super_admin') {
            clear()
            return { ok: true }
          }
          mark('Sending to the shared database...', 0)
          let last = { ok: false, message: 'The score has not reached the shared database yet.' }
          for (let attempt = 0; attempt <= SCORE_RETRY_DELAYS_MS.length; attempt += 1) {
            if (attempt > 0) {
              await new Promise((resolve) => setTimeout(resolve, SCORE_RETRY_DELAYS_MS[attempt - 1]))
            }
            const score = findScore()
            if (!score) return { ok: false, message: 'That score is no longer on this device.' }
            const result = await submitScoreRemoteDetailed(score)
            if (result.ok) {
              clear()
              set({ toastMessage: `Score saved to the shared database${score.codeLetter ? ` (Code ${score.codeLetter})` : ''}` })
              return { ok: true }
            }
            last = { ok: false, message: result.message }
            mark(result.message, attempt + 1)
          }
          set({
            toastMessage: `Score not saved: ${last.message} It is still on this device - Retry when you are ready.`,
          })
          return last
        },



        updateScoreEntry: (scoreId, patch) =>
          set((state) => {
            const now = new Date().toLocaleTimeString()
            const nextScores = state.scores.map((s) =>
              s.id === scoreId ? { ...s, ...patch, updatedAt: now } : s
            )
            return {
              scores: nextScores,
              colleges: recalculateColleges(state.colleges, nextScores, state.penalties, state.events),
              toastMessage: 'Score updated by Super Admin',
            }
          }),

        deleteScoreEntry: (scoreId) =>
          set((state) => {
            const nextScores = state.scores.filter((s) => s.id !== scoreId)
            return {
              scores: nextScores,
              colleges: recalculateColleges(state.colleges, nextScores, state.penalties, state.events),
              toastMessage: 'Score entry deleted',
            }
          }),

        lockEventScores: (eventId) =>
          set((state) => ({
            scores: state.scores.map((s) => (s.eventId === eventId ? { ...s, status: 'locked' } : s)),
            toastMessage: 'Scores locked for final admin review',
          })),

        unlockEventScores: (eventId) =>
          set((state) => ({
            scores: state.scores.map((s) => (s.eventId === eventId ? { ...s, status: 'submitted' } : s)),
            toastMessage: 'Scores unlocked by Super Admin',
          })),

        publishEventResults: (eventId, publish) => {
          // The item-wide switch: every gateway that has scores for it.
          get().publishProgramResults(eventId, null, publish)
        },

        /**
         * Publish or unpublish one program: the item on one gateway's day.
         *
         * A program is what the public results page prints, so publishing Gateway 1's
         * Qiraath must not put Gateway 2's unfinished places on the page. `gateway` of
         * null covers every gateway that has scores for the item, which is what the
         * item-wide button does.
         */
        publishProgramResults: (eventId, gateway, publish) =>
          set((state) => {
            const event = state.events.find((e) => e.id === eventId)
            const resolveGw = (s: ScoreEntry) =>
              s.gateway || state.colleges.find((c) => c.id === s.collegeId)?.district || 'Gateway 1 · Azhiyur'
            const eventScores = state.scores.filter((s) => s.eventId === eventId)
            const gateways = gateway ? [gateway] : [...new Set(eventScores.map(resolveGw))]
            const targets = new Set(gateways)
            const inProgram = (s: ScoreEntry) => s.eventId === eventId && targets.has(resolveGw(s))

            // Places are counted inside this one program, and a place the judges already
            // named is kept.
            const program = eventScores.filter(inProgram).sort((a, b) => b.totalScore - a.totalScore)
            const places = programPlaces(program, resolveGw)

            const rankedScores = state.scores.map((s) => {
              if (!inProgram(s)) return s
              const reg = state.registrations.find((r) => r.id === s.registrationId)
              const pos = places.get(s.id)
              const posPts = event
                ? pos === 1
                  ? event.pointsConfig.first
                  : pos === 2
                    ? event.pointsConfig.second
                    : pos === 3
                      ? event.pointsConfig.third
                      : 0
                : 0
              const gradePts = event
                ? s.grade === 'A'
                  ? event.pointsConfig.gradeA
                  : s.grade === 'B'
                    ? event.pointsConfig.gradeB
                    : s.grade === 'C'
                      ? 1
                      : 0
                : 0
              const pts = s.pointsAwarded > 0 ? s.pointsAwarded : posPts + gradePts

              return {
                ...s,
                gateway: resolveGw(s),
                position: pos,
                pointsAwarded: pts,
                status: (publish ? 'published' : 'locked') as ScoreEntry['status'],
                // Stamped here, not at print time: the public view carries students but
                // not entries, so a published poster needs its students on the score.
                participantIds: reg?.participantIds ?? s.participantIds,
                teamName: reg?.teamName ?? s.teamName,
              }
            })

            const order = 1 + state.events.reduce((max, e) =>
              Math.max(max, ...Object.values(e.resultOrderByGateway ?? {})), 0)
            const nextEvents = restorePublicationOrder(state.events, state.resultVersions).map((e) => {
              if (e.id !== eventId) return e
              const legacy = eventScores.filter(s => s.status === 'published').map(resolveGw)
              const published = new Set(e.publishedGateways ?? (e.resultsPublished ? legacy : []))
              const resultOrderByGateway = { ...e.resultOrderByGateway }
              gateways.forEach((gw) => {
                if (publish) {
                  published.add(gw)
                  resultOrderByGateway[gw] = order
                } else {
                  published.delete(gw)
                  delete resultOrderByGateway[gw]
                }
              })
              const publishedGateways = [...published]
              return {
                ...e,
                publishedGateways,
                resultOrderByGateway,
                resultsPublished: publishedGateways.length > 0,
                status: publishedGateways.length > 0 ? ('completed' as const) : ('pending_results' as const),
              }
            })

            const nextVersionNum = state.resultVersions.filter((rv) => rv.eventId === eventId).length + 1
            const where = gateway ? gateway : gateways.join(', ')
            const newVersion: ResultVersion = {
              id: `rv-${Date.now()}`,
              eventId,
              versionNumber: nextVersionNum,
              source: 'manual_correction',
              changedBy: 'Super Admin (Demo)',
              reason: publish ? `Published official results for ${where}` : `Unpublished results for ${where}`,
              timestamp: new Date().toLocaleTimeString(),
              summary: `${event?.title ?? eventId} — ${where} — ${program.length} entries`,
              snapshotScores: rankedScores.filter((s) => s.eventId === eventId),
              pointsImpact: 'Leaderboard recalculated automatically',
            }

            return {
              events: nextEvents,
              scores: rankedScores,
              resultVersions: [newVersion, ...state.resultVersions],
              colleges: recalculateColleges(state.colleges, rankedScores, state.penalties, nextEvents),
              toastMessage: publish
                ? `Results published for ${event?.title ?? eventId}${gateway ? ` · ${gateway}` : ''} — posters are live`
                : `Results unpublished for ${event?.title ?? eventId}${gateway ? ` · ${gateway}` : ''}`,
            }
          }),

        rollbackResultVersion: (versionId) =>
          set((state) => {
            const target = state.resultVersions.find((rv) => rv.id === versionId)
            if (!target) return state
            const otherScores = state.scores.filter((s) => s.eventId !== target.eventId)
            const restoredScores = [...target.snapshotScores, ...otherScores]
            return {
              scores: restoredScores,
              colleges: recalculateColleges(state.colleges, restoredScores, state.penalties, state.events),
              resultVersions: [
                {
                  id: `rv-${Date.now()}`,
                  eventId: target.eventId,
                  versionNumber: state.resultVersions.filter((r) => r.eventId === target.eventId).length + 1,
                  source: 'rollback',
                  changedBy: 'Super Admin (Demo)',
                  reason: `Restored from v${target.versionNumber}`,
                  timestamp: new Date().toLocaleTimeString(),
                  summary: target.summary,
                  snapshotScores: target.snapshotScores,
                  pointsImpact: 'Rolled back to snapshot points',
                },
                ...state.resultVersions,
              ],
              toastMessage: `Rolled back results to Version ${target.versionNumber}`,
            }
          }),

        addPenalty: (penalty) =>
          set((state) => {
            const nextPenalties: Penalty[] = [
              { ...penalty, id: `pen-${Date.now()}`, status: 'active' },
              ...state.penalties,
            ]
            return {
              penalties: nextPenalties,
              colleges: recalculateColleges(state.colleges, state.scores, nextPenalties, state.events),
              toastMessage: `Applied -${penalty.points} pts penalty`,
            }
          }),

        revokePenalty: (penaltyId) =>
          set((state) => {
            const nextPenalties = state.penalties.map((p) =>
              p.id === penaltyId ? { ...p, status: 'revoked' as const } : p
            )
            return {
              penalties: nextPenalties,
              colleges: recalculateColleges(state.colleges, state.scores, nextPenalties, state.events),
              toastMessage: 'Penalty revoked and college points restored',
            }
          }),

        deleteAppeal: (appealId) =>
          set((state) => ({
            appeals: state.appeals.filter((a) => a.id !== appealId),
            toastMessage: 'Appeal deleted',
          })),

        deleteReplacement: (repId) =>
          set((state) => ({
            replacements: state.replacements.filter((r) => r.id !== repId),
            toastMessage: 'Replacement request deleted',
          })),

        resolveAppeal: (appealId, status, adminDecision) =>
          set((state) => ({
            appeals: state.appeals.map((a) =>
              a.id === appealId ? { ...a, status, adminDecision } : a
            ),
            toastMessage: `Appeal marked as ${status}`,
          })),

        submitAppeal: (appeal) =>
          set((state) => ({
            appeals: [
              {
                ...appeal,
                id: `apl-${Date.now()}`,
                status: 'pending',
                submittedAt: new Date().toLocaleTimeString(),
              },
              ...state.appeals,
            ],
            toastMessage: 'Appeal submitted to Festival Jury Desk',
          })),

        resolveReplacement: (repId, status) =>
          set((state) => ({
            replacements: state.replacements.map((r) => (r.id === repId ? { ...r, status } : r)),
            toastMessage: `Replacement request ${status}`,
          })),

        moveTask: (taskId, status) =>
          set((state) => ({
            tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
            toastMessage: `Task moved to ${status.replace('_', ' ')}`,
          })),

        addTask: (task) =>
          set((state) => ({
            tasks: [{ ...task, id: `tsk-${Date.now()}`, commentsCount: 0 }, ...state.tasks],
            toastMessage: `Task "${task.title}" added`,
          })),

        addCommitteeMember: (member) => {
          const rawSlug = (member.slug || member.fullName || 'member')
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || 'member'
          const existing = useFestStore.getState().committeeMembers
          let uniqueSlug = rawSlug
          let suffix = 2
          while (existing.some((m) => m.slug === uniqueSlug)) {
            uniqueSlug = `${rawSlug}-${suffix++}`
          }
          const created: CommitteeMember = {
            ...member,
            id: `cm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            slug: uniqueSlug,
            createdAt: new Date().toISOString(),
          }
          set((state) => ({
            committeeMembers: [...state.committeeMembers, created],
            toastMessage: `Committee member "${created.fullName}" added`,
          }))
          return created
        },

        updateCommitteeMember: (id, patch) =>
          set((state) => ({
            committeeMembers: state.committeeMembers.map((m) =>
              m.id === id ? { ...m, ...patch } : m
            ),
            toastMessage: 'Committee member updated',
          })),

        deleteCommitteeMember: (id) =>
          set((state) => ({
            committeeMembers: state.committeeMembers.filter((m) => m.id !== id),
            toastMessage: 'Committee member removed',
          })),

        addNewsUpdate: (item) =>
          set((state) => ({
            news: [
              { ...item, id: `nws-${Date.now()}`, date: 'Dec 13, 2026' },
              ...state.news,
            ],
            toastMessage: `Update "${item.title}" saved (${item.status})`,
          })),

        addMediaFrame: (frame) => {
          const created: MediaFrameTemplate = {
            ...frame,
            id: `frm-${Date.now()}`,
            createdAt: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
          }
          set((state) => {
            const nextFrames = [created, ...state.mediaFrames]
            saveMediaStudioBucket(nextFrames, state.mediaPosts)
            return {
              mediaFrames: nextFrames,
              toastMessage: `Frame "${created.name}" (${created.width}×${created.height}) saved`,
            }
          })
          return created
        },

        deleteMediaFrame: (id) =>
          set((state) => {
            const nextFrames = state.mediaFrames.filter((f) => f.id !== id)
            saveMediaStudioBucket(nextFrames, state.mediaPosts)
            return {
              mediaFrames: nextFrames,
              toastMessage: 'Model frame removed',
            }
          }),

        addMediaPost: (post) => {
          const created: MediaCreatedPost = {
            ...post,
            id: `mpost-${Date.now()}`,
            createdAt: new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
          }
          set((state) => {
            const nextPosts = [created, ...state.mediaPosts]
            saveMediaStudioBucket(state.mediaFrames, nextPosts)
            return {
              mediaPosts: nextPosts,
              toastMessage: `${created.kind === 'poster' ? 'Poster' : 'Photo'} "${created.title}" saved (${created.status})`,
            }
          })
          return created
        },

        toggleMediaPostStatus: (id) =>
          set((state) => {
            const nextPosts = state.mediaPosts.map((p) =>
              p.id === id ? { ...p, status: (p.status === 'published' ? 'draft' : 'published') as 'published' | 'draft' } : p
            )
            saveMediaStudioBucket(state.mediaFrames, nextPosts)
            return {
              mediaPosts: nextPosts,
              toastMessage: 'Media item visibility updated',
            }
          }),

        deleteMediaPost: (id) =>
          set((state) => {
            const nextPosts = state.mediaPosts.filter((p) => p.id !== id)
            saveMediaStudioBucket(state.mediaFrames, nextPosts)
            return {
              mediaPosts: nextPosts,
              toastMessage: 'Media item deleted',
            }
          }),

        addAnnouncement: (ann) =>
          set((state) => ({
            announcements: [
              { ...ann, id: `ann-${Date.now()}`, createdAt: 'Just now' },
              ...state.announcements,
            ],
            toastMessage: 'Announcement broadcast to demo panels',
          })),

        issueCertificate: (cert) =>
          set((state) => ({
            certificates: [
              {
                ...cert,
                id: `crt-${Date.now()}`,
                verificationCode: `THF-2026-${Math.floor(1000 + Math.random() * 9000)}`,
                issuedDate: '2026-12-13',
              },
              ...state.certificates,
            ],
            toastMessage: `Issued certificate for ${cert.recipientName}`,
          })),

        addCollege: (input) => {
          const state = get()
          const num = state.colleges.length + 1
          const code = `DSAHFZ${String(num).padStart(3, '0')}`
          const created: College = {
            id: `col-${Date.now()}`,
            code,
            username: code,
            password: String(100000 + Math.floor(Math.random() * 900000)),
            name: input.name,
            shortName: input.shortName,
            city: input.city,
            district: input.district,
            principal: input.principal,
            leaderName: input.leaderName,
            leaderEmail: `leader.${input.shortName.toLowerCase().replace(/[^a-z]/g, '')}@demo.thanafus.edu`,
            status: 'approved',
            crestColor: '#2E4DFF',
            accentColor: '#F5A623',
            earnedPoints: 0,
            penaltyPoints: 0,
            totalPoints: 0,
            rank: num,
            previousRank: num,
            goldMedals: 0,
            silverMedals: 0,
            bronzeMedals: 0,
            entryLimit: 45,
          }
          set({
            colleges: [...state.colleges, created],
            toastMessage: `Added college ${created.name}`,
          })
          // The caller gets the college it just created, so a password can be set for it
          // in the same step instead of a second trip through the edit form.
          return created
        },

        extendCollegeDeadline: (collegeId, untilDate) =>
          set((state) => ({
            colleges: state.colleges.map((c) => (c.id === collegeId ? { ...c, deadlineExtendedUntil: untilDate } : c)),
            toastMessage: `Extended registration deadline to ${untilDate}`,
          })),

        updateCollege: (collegeId, patch) =>
          set((state) => ({
            colleges: state.colleges.map((c) => (c.id === collegeId ? { ...c, ...patch } : c)),
            toastMessage: 'College details updated',
          })),

        deleteCollege: (collegeId) =>
          set((state) => ({
            colleges: state.colleges.filter((c) => c.id !== collegeId),
            toastMessage: 'College deleted',
          })),

        addEvent: (input) =>
          set((state) => ({
            events: [{ ...input, id: `ev-${Date.now()}` }, ...state.events],
            toastMessage: `Added program: ${input.title}`,
          })),

        updateEvent: (eventId, patch) =>
          set((state) => ({
            events: state.events.map((ev) => (ev.id === eventId ? { ...ev, ...patch } : ev)),
            toastMessage: 'Program updated',
          })),

        deleteEvent: (eventId) =>
          set((state) => ({
            events: state.events.filter((ev) => ev.id !== eventId),
            toastMessage: 'Program deleted',
          })),

        deleteRegistration: (regId) =>
          set((state) => {
            addDeletedId('registrations', regId)
            return {
              registrations: state.registrations.filter((r) => r.id !== regId),
              toastMessage: 'Registration entry deleted',
            }
          }),

        updateRegistration: (regId, patch) =>
          set((state) => ({
            registrations: state.registrations.map((r) => (r.id === regId ? { ...r, ...patch } : r)),
            toastMessage: 'Registration updated',
          })),

        /**
         * A leader's own edit. The database is asked first: a closed window, another
         * college's entry or a stale page is refused there, and a refused edit never
         * lands in this browser, so what the leader sees is what the row holds.
         */
        leaderUpdateEntry: async (regId, patch) => {
          const state = get()
          const reg = state.registrations.find((r) => r.id === regId)
          if (!reg) return { ok: false, error: 'That entry is no longer there. Refresh the page.' }
          if (state.authenticatedRole !== 'college_leader') {
            return { ok: false, error: 'Sign in as the college leader to change this entry.' }
          }
          if (reg.collegeId !== state.currentCollegeId) {
            return { ok: false, error: 'That entry belongs to another college.' }
          }
          const closedGateway = closedGatewayFor(state, reg.collegeId)
          if (closedGateway) {
            return { ok: false, error: `${gatewayClosedNotice(closedGateway)} Entries are locked - ask the admin to change this one.` }
          }
          if (patch.participantIds.length === 0) {
            return { ok: false, error: 'An entry needs at least one artist.' }
          }

          const saved = await updateRegistrationRemote(regId, {
            ...(patch.eventId && patch.eventId !== reg.eventId ? { eventId: patch.eventId } : {}),
            participantIds: patch.participantIds,
            captainId: patch.captainId ?? '',
            ...(patch.teamName !== undefined ? { teamName: patch.teamName } : {}),
            ...(patch.participants ? { participants: patch.participants } : {}),
          })
          if (!saved.ok) return saved

          const captainId =
            patch.captainId && patch.participantIds.includes(patch.captainId)
              ? patch.captainId
              : (reg.captainId && patch.participantIds.includes(reg.captainId) ? reg.captainId : patch.participantIds[0])
          const captain = state.participants.find((p) => p.id === captainId)
          const teamName = (patch.teamName ?? reg.teamName ?? '').trim()
          set((s) => ({
            registrations: s.registrations.map((r) =>
              r.id === regId
                ? {
                  ...r,
                  ...(patch.eventId ? { eventId: patch.eventId } : {}),
                  participantIds: patch.participantIds,
                  captainId,
                  teamName: teamName || undefined,
                  codeLetter: captain?.codeLetter?.trim().toUpperCase() || r.codeLetter,
                  ...(patch.participants ? { participants: patch.participants } : {}),
                }
                : r,
            ),
            toastMessage: saved.localOnly
              ? 'Entry updated in this browser (no database connected)'
              : 'Entry updated',
          }))
          return { ok: true }
        },

        /** A leader's own removal. Same guards, and the entry is gone from the row itself. */
        leaderDeleteEntry: async (regId) => {
          const state = get()
          const reg = state.registrations.find((r) => r.id === regId)
          if (!reg) return { ok: false, error: 'That entry is no longer there. Refresh the page.' }
          if (state.authenticatedRole !== 'college_leader') {
            return { ok: false, error: 'Sign in as the college leader to remove this entry.' }
          }
          if (reg.collegeId !== state.currentCollegeId) {
            return { ok: false, error: 'That entry belongs to another college.' }
          }
          const closedGateway = closedGatewayFor(state, reg.collegeId)
          if (closedGateway) {
            return { ok: false, error: `${gatewayClosedNotice(closedGateway)} Entries are locked - ask the admin to remove this one.` }
          }

          const removed = await deleteRegistrationRemote(regId)
          if (!removed.ok) return removed

          addDeletedId('registrations', regId)
          set((s) => ({
            registrations: s.registrations.filter((r) => r.id !== regId),
            toastMessage: removed.localOnly
              ? 'Entry removed in this browser (no database connected)'
              : 'Entry removed',
          }))
          return { ok: true }
        },

        updateRegistrationCodeLetters: (updates) =>
          set((state) => {
            const map = new Map(updates.map((u) => [u.registrationId, u.codeLetter.trim().toUpperCase()]))
            return {
              registrations: state.registrations.map((r) =>
                map.has(r.id) ? { ...r, codeLetter: map.get(r.id) ?? '' } : r
              ),
              scores: state.scores.map((sc) =>
                map.has(sc.registrationId) ? { ...sc, codeLetter: map.get(sc.registrationId) ?? sc.codeLetter } : sc
              ),
              toastMessage: `Updated ${updates.length} secret code letter(s) & synced to Judge Dashboard`,
            }
          }),

        addUser: (user) =>
          set((state) => ({
            users: [{ ...user, id: `usr-${Date.now()}`, lastActive: 'Just created' }, ...state.users],
            toastMessage: `Created demo user ${user.name}`,
          })),

        requestPasswordReset: async (collegeId) => {
          const result = await requestPasswordResetRemote(collegeId)
          if (!result.ok) {
            set({ toastMessage: `Reset request not sent: ${result.error ?? 'unknown error'}` })
            return { ok: false, error: result.error ?? 'The request could not be sent.' }
          }
          set({
            toastMessage: result.alreadyPending
              ? 'Your request is already with the Super Admin.'
              : 'Request sent to the Super Admin. Your password stays the same until they set a new one.',
          })
          return { ok: true, alreadyPending: result.alreadyPending === true }
        },

        loadPasswordResetRequests: async () => {
          if (get().authenticatedRole !== 'super_admin') return
          if (get().passwordResetsLoading) return
          set({ passwordResetsLoading: true, passwordResetsError: null })
          const result = await listPasswordResetRequests()
          if (!result.ok) {
            set({
              passwordResetsLoading: false,
              passwordResetsError: result.error ?? 'Could not load reset requests.',
            })
            return
          }
          set({
            passwordResetsLoading: false,
            passwordResetsError: null,
            passwordResetsLoadedAt: new Date().toISOString(),
            passwordResetRequests: result.requests.map((row) => ({
              id: row.id,
              collegeId: row.college_id,
              username: row.username ?? '',
              displayName: row.display_name || row.username || row.college_id,
              status: row.status,
              requestedAt: row.requested_at,
              resolvedAt: row.resolved_at,
              note: row.note,
            })),
          })
        },

        approvePasswordReset: async (requestId, newPassword) => {
          const request = get().passwordResetRequests.find((r) => r.id === requestId)
          if (!request) {
            return { ok: false, error: 'That request is no longer listed. Press Refresh.' }
          }
          const password = newPassword.trim()
          if (password.length < 4) {
            return { ok: false, error: 'Enter a password of at least 4 characters.' }
          }

          // The password has to change in Supabase Auth as well, or the college cannot sign in.
          const setResult = await adminSetLeaderPasswordResult(request.collegeId, password)
          if (!setResult.ok) {
            return { ok: false, error: setResult.error ?? 'The password could not be set.' }
          }

          const marked = await resolvePasswordResetRequest(requestId, 'approved')
          if (!marked.ok) {
            set({
              toastMessage: `Password set for ${request.displayName}, but the request could not be marked approved.`,
            })
            return {
              ok: false,
              error: `The new password works for ${request.displayName}, but the request could not be marked approved: ${marked.error ?? 'unknown error'}`,
            }
          }

          set((state) => ({
            passwordResetRequests: state.passwordResetRequests.map((r) =>
              r.id === requestId
                ? { ...r, status: 'approved' as const, resolvedAt: new Date().toISOString() }
                : r,
            ),
            toastMessage: `New password set for ${request.displayName} (${request.username})`,
          }))
          return { ok: true }
        },

        dismissPasswordReset: async (requestId) => {
          const request = get().passwordResetRequests.find((r) => r.id === requestId)
          const marked = await resolvePasswordResetRequest(requestId, 'rejected')
          if (!marked.ok) {
            return { ok: false, error: marked.error ?? 'The request could not be rejected.' }
          }
          set((state) => ({
            passwordResetRequests: state.passwordResetRequests.map((r) =>
              r.id === requestId
                ? { ...r, status: 'rejected' as const, resolvedAt: new Date().toISOString() }
                : r,
            ),
            toastMessage: request
              ? `Request from ${request.displayName} rejected`
              : 'Reset request rejected',
          }))
          return { ok: true }
        },

        toggleUserStatus: (userId) =>
          set((state) => ({
            users: state.users.map((u) =>
              u.id === userId ? { ...u, status: u.status === 'active' ? 'disabled' : 'active' } : u
            ),
            toastMessage: 'User account status updated',
          })),

        addTicket: (ticket) =>
          set((state) => ({
            tickets: [{ ...ticket, id: `tkt-${Date.now()}`, status: 'open', createdAt: 'Just now' }, ...state.tickets],
            toastMessage: 'Support ticket submitted',
          })),

        resolveTicket: (ticketId) =>
          set((state) => ({
            tickets: state.tickets.map((t) => (t.id === ticketId ? { ...t, status: 'resolved' } : t)),
            toastMessage: 'Support ticket marked resolved',
          })),

        addIncident: (incident) =>
          set((state) => ({
            incidents: [{ ...incident, id: `inc-${Date.now()}`, status: 'open', timestamp: 'Just now' }, ...state.incidents],
            toastMessage: 'Stage incident logged',
          })),

        resolveIncident: (incidentId) =>
          set((state) => ({
            incidents: state.incidents.map((i) => (i.id === incidentId ? { ...i, status: 'resolved' } : i)),
            toastMessage: 'Incident marked resolved',
          })),

        updateStageCall: (slotId, message) =>
          set((state) => ({
            schedule: state.schedule.map((s) => (s.id === slotId ? { ...s, stageCallMessage: message } : s)),
            toastMessage: 'Live stage call updated',
          })),

        requestReplacement: (req) =>
          set((state) => ({
            replacements: [
              { ...req, id: `rep-${Date.now()}`, status: 'pending', submittedAt: new Date().toLocaleTimeString() },
              ...state.replacements,
            ],
            toastMessage: 'Replacement request sent to Super Admin',
          })),

        publishNewsItem: (newsId) =>
          set((state) => ({
            news: state.news.map((n) => (n.id === newsId ? { ...n, status: 'published' } : n)),
            toastMessage: 'Dispatch published',
          })),

        clearAllEventData: async () => {
          // One action for "wipe the fest": entries, people, scores and the paperwork around
          // them. Colleges, events, judges and the admin accounts are kept.
          if (syncTimer) {
            clearTimeout(syncTimer)
            syncTimer = null
          }
          const state = get()
          const next = {
            ...state,
            registrations: [] as Registration[],
            participants: [] as Participant[],
            scores: [] as ScoreEntry[],
            resultVersions: [] as ResultVersion[],
            penalties: [] as Penalty[],
            appeals: [] as Appeal[],
            replacements: [] as ReplacementRequest[],
            schedule: [] as ScheduleSlot[],
            programs: [] as FestProgram[],
          }
          const ok = await clearRemoteFestState(extractSyncPayload(next))
          if (!ok) {
            set({ toastMessage: 'Could not clear shared database — local data was kept safe.' })
            return false
          }
          isHydratingFromRemote = true
          try {
            lastRemoteCounts = { registrations: 0, participants: 0, scores: 0 }
            set({ ...next, toastMessage: 'All entries, participants and results cleared' })
          } finally {
            isHydratingFromRemote = false
          }
          return true
        },

        resetDemoData: () => {
          if (syncTimer) {
            clearTimeout(syncTimer)
            syncTimer = null
          }
          isHydratingFromRemote = true
          try {
            lastRemoteCounts = { registrations: 0, participants: 0, scores: 0 }
            localStorage.removeItem('thanafus-store-v2-official')
            set({ ...getInitialState(), toastMessage: 'All data reset to official defaults' })
          } finally {
            isHydratingFromRemote = false
          }
          void clearRemoteFestState(extractSyncPayload(get()))
        },
      }
    },
    {
      name: 'thanafus-store-v2-official',
      storage: createJSONStorage(() => guardedLocalStorage),
      partialize: (state) => {
        // Photos live in their own table now and are fetched per college, so the saved
        // copy carries no photo data at all and stays small enough to be written every time.
        return {
          currentRole: state.currentRole,
          eventSectionVersion: state.eventSectionVersion,
          authenticatedRole: state.authenticatedRole,
          authenticatedUsername: state.authenticatedUsername,
          currentCollegeId: state.currentCollegeId,
          lockedCollegeSession: state.lockedCollegeSession,
          lockedParticipantId: state.lockedParticipantId,
          mediaAccessCode: state.mediaAccessCode,
          currentJudgeId: state.currentJudgeId,
          dashboardTheme: state.dashboardTheme,
          registrationOpen: state.registrationOpen,
          registrationGateways: state.registrationGateways,
          judgeScoringOpen: state.judgeScoringOpen,
          participationLimits: state.participationLimits,
          colleges: state.colleges,
          judges: state.judges,
          pendingRegistrations: state.pendingRegistrations,
          participants: state.participants.map((person) =>
            person.photoUrl ? { ...person, photoUrl: '' } : person,
          ),
          events: state.events,
          registrations: state.registrations,
          schedule: state.schedule,
          programs: state.programs,
          scheduleSettings: state.scheduleSettings,
          scores: state.scores,
          pendingScores: state.pendingScores,
          resultVersions: state.resultVersions,
          penalties: state.penalties,
          appeals: state.appeals,
          replacements: state.replacements,
          tasks: state.tasks,
          committeeMembers: state.committeeMembers,
          news: state.news,
          certificates: state.certificates,
          announcements: state.announcements,
          users: state.users,
          tickets: state.tickets,
          incidents: state.incidents,
        }
      },
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<FestState>) || {}
        const sourceColleges =
          persisted.colleges && persisted.colleges.length > 0
            ? persisted.colleges
            : currentState.colleges
        const mergedColleges = sourceColleges.map((col) => {
          const canonical = INITIAL_COLLEGES.find((ic) => ic.id === col.id)
          return canonical
            ? { ...col, code: canonical.code, username: canonical.username, password: canonical.password }
            : col
        })
        // Participant codes are per person: bring saved entries in line with the
        // rule so one participant never shows two codes.
        const normalizedRegistrations = normalizeParticipantCodes(
          (persisted.registrations as FestState['registrations']) ?? currentState.registrations,
          (persisted.participants as FestState['participants']) ?? currentState.participants,
        )
        const codeById = new Map(normalizedRegistrations.map((r) => [r.id, r.codeLetter]))
        const normalizedScores = ((persisted.scores as FestState['scores']) ?? currentState.scores).map((score) => {
          const code = codeById.get(score.registrationId)
          return code && code !== score.codeLetter ? { ...score, codeLetter: code } : score
        })

        // Photos are not in the saved copy; the page fetches them per college after the
        // first read, so a leader still sees the roster photos.
        const savedParticipants = refileCategories(
          withoutDeleted(
            ((persisted.participants as FestState['participants']) ?? currentState.participants),
            'participants',
          ),
        )
        // A list that was added twice collapses to one program per slot on load.
        const savedPrograms = dedupePrograms(
          (persisted.programs as FestState['programs']) ?? currentState.programs,
        )

        return {
          ...currentState,
          ...persisted,
          programs: savedPrograms.programs,
          participants: savedParticipants,
          // Settings saved before the day became one block carry three slot windows.
          scheduleSettings: normaliseSettings(
            (persisted.scheduleSettings as ScheduleSettings | undefined) ?? currentState.scheduleSettings,
          ),
          // Items saved before the Dawa/Hifz split keep music/literature, and the
          // first pass put most of them in Dawa. Every item in the list is a Hifz
          // item, so a version 1 state is re-filed into Hifz once.
          events:
            ((persisted as { eventSectionVersion?: number }).eventSectionVersion ?? 1) <
              EVENT_SECTION_VERSION
              ? (
                ((persisted.events as FestState['events']) ?? currentState.events).map((event) => ({
                  ...event,
                  category: 'hifz' as const,
                  section: 'hifz' as const,
                }))
              )
              : withEventSections((persisted.events as FestState['events']) ?? currentState.events),
          eventSectionVersion: EVENT_SECTION_VERSION,
          // Ranks are gateway-scoped: re-rank on load so a browser holding an older
          // saved state cannot keep showing an overall rank like #39.
          colleges: rankCollegesInGateways(mergedColleges),
          registrations: withoutDeleted(normalizedRegistrations, 'registrations'),
          scores: normalizedScores,
        }
      },
    }
  )
)

let isHydratingFromRemote = false
let isPushingToRemote = false
let syncTimer: ReturnType<typeof setTimeout> | null = null
let lastRemoteUpdatedAt = 0
/** The row version this browser last downloaded. A tick that sees the same number has nothing to read. */
let lastSeenStateVersion: number | null = null

function extractSyncPayload(state: FestState): SyncableFestData {
  return {
    colleges: state.colleges,
    // A student's photo is its own row (save_participant_photo). It never travels in this
    // document: photos were 99% of its size and the reason the read timed out.
    participants: state.participants.map((person) =>
      person.photoUrl ? { ...person, photoUrl: '' } : person,
    ),
    events: state.events,
    registrations: state.registrations,
    schedule: state.schedule,
    programs: state.programs,
    scheduleSettings: state.scheduleSettings,
    judges: state.judges,
    scores: state.scores,
    resultVersions: state.resultVersions,
    penalties: state.penalties,
    appeals: state.appeals,
    replacements: state.replacements,
    tasks: state.tasks,
    committeeMembers: state.committeeMembers,
    news: state.news,
    certificates: state.certificates,
    announcements: state.announcements,
    users: state.users,
    tickets: state.tickets,
    incidents: state.incidents,
    participationLimits: state.participationLimits,
    registrationOpen: state.registrationOpen,
    registrationGateways: state.registrationGateways,
    judgeScoringOpen: state.judgeScoringOpen,
    mediaAccessCode: state.mediaAccessCode,
  }
}

let hasHydratedRemote = false
let lastRemoteCounts = { registrations: 0, participants: 0, scores: 0 }

/**
 * Only drop local entries when the server genuinely recorded a NEWER clear
 * AND the server itself is empty. Never wipe inside subscribe(), never wipe
 * restored remote data, and never trigger a 600ms push of empty arrays.
 */
function adoptRemoteClear(clearedMs: number, remoteHasData = false): void {
  const known = Math.max(readStoredTime(CLEARED_AT_KEY), readStoredTime(LAST_PUSH_KEY))
  writeStoredTime(CLEARED_AT_KEY, clearedMs)
  if (remoteHasData) return
  if (!clearedMs || clearedMs <= known + 1000) return
  const state = useFestStore.getState()
  if (state.registrations.length === 0 && state.participants.length === 0 && state.scores.length === 0) return
  if (syncTimer) {
    clearTimeout(syncTimer)
    syncTimer = null
  }
  isHydratingFromRemote = true
  try {
    lastRemoteCounts = { registrations: 0, participants: 0, scores: 0 }
    useFestStore.setState((prev) => ({ ...prev, registrations: [], participants: [], scores: [] }))
  } finally {
    isHydratingFromRemote = false
  }
}

/**
 * A read replaces this browser's entries with the shared row's. An entry this browser
 * holds but the row does not have is never deleted here: it stays, marked unsaved, until
 * it is saved or the leader discards it.
 */
function keepUnsentRegistrations(
  remote: Registration[],
  pending: PendingRegistrationInfo[],
  local: Registration[],
): Registration[] {
  if (pending.length === 0) return remote
  const remoteIds = new Set(remote.map((r) => r.id))
  const unsent = pending
    .filter((p) => !remoteIds.has(p.id))
    .map((p) => local.find((r) => r.id === p.id))
    .filter((r): r is Registration => Boolean(r))
  return unsent.length === 0 ? remote : [...unsent, ...remote]
}

/** A read never deletes a score this browser holds but the row does not have yet. */
function keepUnsentScores(
  remote: ScoreEntry[],
  pending: PendingScoreInfo[],
  local: ScoreEntry[],
): ScoreEntry[] {
  if (pending.length === 0) return remote
  const remoteIds = new Set(remote.map((s) => s.id))
  const unsent = pending
    .filter((p) => !remoteIds.has(p.id))
    .map((p) => local.find((s) => s.id === p.id))
    .filter((s): s is ScoreEntry => Boolean(s))
  return unsent.length === 0 ? remote : [...unsent, ...remote]
}

function mergeCollegesWithSeeds(list: College[]): College[] {
  return rankCollegesInGateways(
    list.map((col) => {
      const canonical = INITIAL_COLLEGES.find((ic) => ic.id === col.id)
      if (!canonical) return col
      return {
        ...canonical,
        ...col,
        code: canonical.code,
        username: canonical.username,
        status: col.status || canonical.status || 'approved',
        entryLimit: col.entryLimit ?? canonical.entryLimit ?? 45,
      }
    }),
  )
}

let syncGeneration = 0

/** The last read's state is what the dashboard gates on, so it is written here, once. */
function noteSyncStart(): void {
  const current = useFestStore.getState().remoteSync
  // Only the first read shows the loading panel. A retry after a failure keeps the
  // "could not load, retrying" panel on screen instead of flickering back and forth.
  if (current.phase !== 'idle') return
  useFestStore.setState({
    remoteSync: { ...current, phase: 'loading', attempts: current.attempts + 1 },
  })
}

function noteSyncSuccess(source: RemoteSyncStatus['source'], authoritative: boolean): void {
  const current = useFestStore.getState().remoteSync
  useFestStore.setState({
    remoteSync: {
      ...current,
      phase: 'ready',
      source,
      authoritative,
      error: null,
      lastSuccessAt: Date.now(),
    },
  })
}

function noteSyncFailure(message: string): void {
  const current = useFestStore.getState().remoteSync
  useFestStore.setState({
    remoteSync:
      current.phase === 'ready'
        ? // Data already on screen stays; the banner says the latest refresh failed.
        { ...current, error: message }
        : { ...current, phase: 'failed', error: message },
  })
}

let syncRun: Promise<void> | null = null

/**
 * One read of the shared data at a time. Concurrent callers (boot, sign-in, the 12s
 * tick, Retry) share the run in flight instead of piling up reads that each end in
 * their own timeout.
 */
export function syncFestStateFromSupabase(force = false): Promise<void> {
  if (syncRun) return syncRun
  syncRun = syncOnce(force).finally(() => {
    syncRun = null
  })
  return syncRun
}

async function syncOnce(force: boolean): Promise<void> {
  if (!isSupabaseConfigured) return
  if (force) {
    resetRemoteSyncError()
    if (syncTimer) {
      clearTimeout(syncTimer)
      syncTimer = null
    }
    lastRemoteUpdatedAt = 0
    lastSeenStateVersion = null
  }
  // Coordinators, media and participants read nothing from the shared row here, so their
  // pages must never be gated on a read that is not going to happen. A judge reads their
  // own slice of it through judge_snapshot, below.
  const role = useFestStore.getState().authenticatedRole
  const readsSharedData =
    role === null || role === 'super_admin' || role === 'college_leader' || role === 'judge'
  if (!readsSharedData) return
  // One cheap question before the expensive one: has the row changed at all? Every write
  // bumps fest_state.updated_at, so an unchanged version means there is nothing to
  // download. Without this every visible tab pulled the whole payload on every tick,
  // which is what spent the free plan's egress quota.
  if (!force) {
    const version = await fetchStateVersion()
    if (version !== null) {
      const lastRead = useFestStore.getState().remoteSync
      // An unchanged row means there is nothing to download - but only for a browser that
      // already holds its own slice of it. The public view is not a judge's or a leader's
      // data, so signing in after a visitor read must still pull their own slice even when
      // the row has not moved.
      const unchangedAndAuthoritative =
        version === lastSeenStateVersion && lastRead.phase === 'ready' && (role === null || lastRead.authoritative)
      if (unchangedAndAuthoritative) {
        return
      }
      lastSeenStateVersion = version
    }
  }
  noteSyncStart()
  const myGen = ++syncGeneration
  // Signed out: read the public view only, and never write.
  if (!(await hasSupabaseSession())) {
    const snapshot = await fetchPublicSnapshot()
    if (myGen !== syncGeneration) return
    if (force) {
      useFestStore.getState().showToast('Not signed in to Supabase on this browser — please sign in at /login to load live registrations.')
    }
    // The public view carries published programs only. A staff member who is
    // signed into the dashboard but not into Supabase keeps their own working
    // list, so drafts never vanish from the schedule manager.
    const staffSession = ['super_admin', 'coordinator', 'media_team'].includes(
      useFestStore.getState().authenticatedRole ?? '',
    )
    if (snapshot) {
      isHydratingFromRemote = true
      try {
        useFestStore.setState((prev) => ({
          ...prev,
          ...(Array.isArray(snapshot.events) && snapshot.events.length > 0
            ? { events: withEventSections(snapshot.events as EventItem[]) }
            : {}),
          ...(Array.isArray(snapshot.schedule) ? { schedule: snapshot.schedule as ScheduleSlot[] } : {}),
          ...(Array.isArray(snapshot.programs) && snapshot.programs.length > 0 && !staffSession
            ? { programs: dedupePrograms(snapshot.programs as FestProgram[]).programs }
            : {}),
          ...(snapshot.scheduleSettings
            ? { scheduleSettings: normaliseSettings(snapshot.scheduleSettings as ScheduleSettings) }
            : {}),
          ...(Array.isArray(snapshot.resultVersions) ? { resultVersions: snapshot.resultVersions as ResultVersion[] } : {}),
          ...(Array.isArray(snapshot.news) ? { news: snapshot.news as NewsUpdate[] } : {}),
          ...(Array.isArray(snapshot.announcements) ? { announcements: snapshot.announcements as Announcement[] } : {}),
          ...(Array.isArray(snapshot.colleges) && snapshot.colleges.length > 0
            ? { colleges: mergeCollegesWithSeeds(snapshot.colleges as College[]) }
            : {}),
          ...(Array.isArray(snapshot.participants) && snapshot.participants.length > 0
            ? {
              participants: refileCategories(
                withoutDeleted(snapshot.participants as Participant[], 'participants'),
              ),
            }
            : {}),
          ...(Array.isArray(snapshot.scores) && snapshot.scores.length > 0 ? { scores: snapshot.scores as ScoreEntry[] } : {}),
          ...(Array.isArray(snapshot.judges) && snapshot.judges.length > 0 ? { judges: snapshot.judges as Judge[] } : {}),
        }))
      } finally {
        isHydratingFromRemote = false
      }
      // The public view is not this role's own data: it carries no registrations, so a
      // leader signed out of the database must not read it as "your entries are 0".
      noteSyncSuccess('public_snapshot', false)
    } else {
      noteSyncFailure(getLastRemoteSyncError() ?? 'The public view of the database did not answer')
    }
    return
  }

  // A leader reads their own college's slice of the row, and never writes it.
  if (useFestStore.getState().authenticatedRole === 'college_leader') {
    const snapshot = await fetchLeaderSnapshot()
    if (myGen !== syncGeneration) return
    if (snapshot) {
      const leaderHasRemoteData =
        ((snapshot.participants as unknown[] | undefined)?.length ?? 0) > 0 ||
        ((snapshot.registrations as unknown[] | undefined)?.length ?? 0) > 0 ||
        ((snapshot.scores as unknown[] | undefined)?.length ?? 0) > 0
      if (snapshot.clearedAt) adoptRemoteClear(snapshot.clearedAt, leaderHasRemoteData)
      // The shared row replaces this browser's roster. Keep a safety copy first, so a
      // college that built its roster before the upload existed can still send it.
      saveRosterBackup(
        useFestStore.getState().currentCollegeId,
        useFestStore.getState().participants,
      )
      isHydratingFromRemote = true
      try {
        useFestStore.setState((prev) => ({
          ...prev,
          ...(Array.isArray(snapshot.events) && snapshot.events.length > 0 ? { events: snapshot.events as EventItem[] } : {}),
          ...(Array.isArray(snapshot.schedule) ? { schedule: snapshot.schedule as ScheduleSlot[] } : {}),
          ...(Array.isArray(snapshot.programs) && snapshot.programs.length > 0
            ? { programs: dedupePrograms(snapshot.programs as FestProgram[]).programs }
            : {}),
          ...(snapshot.scheduleSettings
            ? { scheduleSettings: normaliseSettings(snapshot.scheduleSettings as ScheduleSettings) }
            : {}),
          ...(Array.isArray(snapshot.colleges) && snapshot.colleges.length > 0
            ? { colleges: mergeCollegesWithSeeds(snapshot.colleges as College[]) }
            : {}),
          ...(Array.isArray(snapshot.participants)
            ? { participants: withoutDeleted(snapshot.participants as Participant[], 'participants') }
            : {}),
          ...(Array.isArray(snapshot.registrations)
            ? {
              registrations: keepUnsentRegistrations(
                withoutDeleted(snapshot.registrations as Registration[], 'registrations'),
                prev.pendingRegistrations,
                prev.registrations,
              ),
            }
            : {}),
          ...(Array.isArray(snapshot.scores)
            ? { scores: keepUnsentScores(snapshot.scores as ScoreEntry[], prev.pendingScores, prev.scores) }
            : {}),
          ...(Array.isArray(snapshot.judges) && snapshot.judges.length > 0 ? { judges: snapshot.judges as Judge[] } : {}),
          ...(snapshot.participationLimits ? { participationLimits: snapshot.participationLimits as ParticipationLimits } : {}),
          ...(typeof snapshot.registrationOpen === 'boolean' ? { registrationOpen: snapshot.registrationOpen } : {}),
          ...(isGatewayMap(snapshot.registrationGateways) ? { registrationGateways: snapshot.registrationGateways } : {}),
        }))
      } finally {
        isHydratingFromRemote = false
      }
      noteSyncSuccess('leader_snapshot', true)
    } else {
      // The read was refused (often a statement timeout under load) or came back
      // empty. The page says so and offers Retry instead of printing zeros.
      noteSyncFailure(getLastRemoteSyncError() ?? 'The leader view of the database did not answer')
    }
    return
  }

  // A judge reads their own slice of the row: the programs assigned to them, the entries
  // in those programs by code letter, and the scores already recorded. Read-only - a
  // judge never writes the shared row here, only through submit_score(). Before this the
  // read stopped at the role gate above, so a judge on a fresh device had no entries at
  // all and would have graded from an empty screen on fest day.
  if (useFestStore.getState().authenticatedRole === 'judge') {
    const snapshot = await fetchJudgeSnapshot()
    if (myGen !== syncGeneration) return
    if (snapshot) {
      const judgeHasRemoteData =
        ((snapshot.events as unknown[] | undefined)?.length ?? 0) > 0 ||
        ((snapshot.registrations as unknown[] | undefined)?.length ?? 0) > 0
      if (snapshot.clearedAt) adoptRemoteClear(snapshot.clearedAt, judgeHasRemoteData)
      isHydratingFromRemote = true
      try {
        useFestStore.setState((prev) => ({
          ...prev,
          ...(Array.isArray(snapshot.events) ? { events: snapshot.events as EventItem[] } : {}),
          ...(Array.isArray(snapshot.colleges) && snapshot.colleges.length > 0
            ? { colleges: mergeCollegesWithSeeds(snapshot.colleges as College[]) }
            : {}),
          ...(Array.isArray(snapshot.registrations)
            ? { registrations: snapshot.registrations as Registration[] }
            : {}),
          ...(Array.isArray(snapshot.scores)
            ? { scores: keepUnsentScores(snapshot.scores as ScoreEntry[], prev.pendingScores, prev.scores) }
            : {}),
          ...(Array.isArray(snapshot.judges) && snapshot.judges.length > 0
            ? { judges: snapshot.judges as Judge[] }
            : {}),
          ...(typeof snapshot.judgeScoringOpen === 'boolean'
            ? { judgeScoringOpen: snapshot.judgeScoringOpen }
            : {}),
        }))
      } finally {
        isHydratingFromRemote = false
      }
      noteSyncSuccess('judge_snapshot', true)
    } else {
      const err = getLastRemoteSyncError() ?? ''
      if (/not a judge account/i.test(err)) {
        const pub = await fetchPublicSnapshot()
        if (myGen !== syncGeneration) return
        if (pub) {
          isHydratingFromRemote = true
          try {
            useFestStore.setState((prev) => ({
              ...prev,
              ...(Array.isArray(pub.events) ? { events: pub.events as EventItem[] } : {}),
              ...(Array.isArray(pub.colleges) && pub.colleges.length > 0
                ? { colleges: mergeCollegesWithSeeds(pub.colleges as College[]) }
                : {}),
              ...(Array.isArray(pub.scores)
                ? { scores: keepUnsentScores(pub.scores as ScoreEntry[], prev.pendingScores, prev.scores) }
                : {}),
            }))
          } finally {
            isHydratingFromRemote = false
          }
          noteSyncSuccess('public_snapshot', false)
          return
        }
      }
      // The saved copy stays on screen and the page says the read failed - the same
      // honest banner the leader panel shows, never "0 entries" as if it were true.
      noteSyncFailure(err || 'The judge view of the database did not answer')
    }
    return
  }

  // Only super_admin reads and writes the full fest_state row.
  if (useFestStore.getState().authenticatedRole !== 'super_admin') {
    return
  }

  const remote = await fetchRemoteFestState()
  if (myGen !== syncGeneration) return
  if (syncTimer !== null || isPushingToRemote) return

  const fetchErr = getLastRemoteSyncError()
  if (!remote && fetchErr) {
    if (force) {
      useFestStore.getState().showToast(`Database sync failed: ${fetchErr}`)
    }
    noteSyncFailure(fetchErr)
    return
  }

  const remoteHasData =
    ((remote?.participants as unknown[] | undefined)?.length ?? 0) > 0 ||
    ((remote?.registrations as unknown[] | undefined)?.length ?? 0) > 0 ||
    ((remote?.scores as unknown[] | undefined)?.length ?? 0) > 0

  // Only adopt a clear when the server actually recorded a newer clear AND is empty.
  if (remote?.clearedAt) adoptRemoteClear(remote.clearedAt, remoteHasData)

  const local = useFestStore.getState()
  const localHasData =
    local.participants.length > 0 ||
    local.registrations.length > 0 ||
    local.scores.length > 0

  if (!remote || (!remoteHasData && localHasData)) {
    if (!remote) {
      // Never blindly push from a browser when fest_state row couldn't be read.
      noteSyncFailure('The shared board came back empty')
      return
    }
    if (!canRescueLocalEntries(remote.clearedAt)) return
    const ts = Date.now()
    isPushingToRemote = true
    const pushed = await pushRemoteFestState(extractSyncPayload(local), ts)
    isPushingToRemote = false
    if (pushed.ok) {
      lastRemoteUpdatedAt = ts
      hasHydratedRemote = true
      noteSyncSuccess('fest_state', true)
      lastRemoteCounts = {
        registrations: local.registrations.length,
        participants: local.participants.length,
        scores: local.scores.length,
      }
    } else if (pushed.reason === 'cleared' && pushed.clearedAt) {
      adoptRemoteClear(pushed.clearedAt, false)
    }
    return
  }
  if (!force && remote.updatedAt && remote.updatedAt <= lastRemoteUpdatedAt && (remoteHasData === localHasData)) {
    // The row was read and has not moved since the last read: the screen is current.
    noteSyncSuccess('fest_state', true)
    return
  }
  lastRemoteUpdatedAt = remote.updatedAt || Date.now()
  hasHydratedRemote = true
  lastRemoteCounts = {
    registrations: Array.isArray(remote.registrations) ? remote.registrations.length : lastRemoteCounts.registrations,
    participants: Array.isArray(remote.participants) ? remote.participants.length : lastRemoteCounts.participants,
    scores: Array.isArray(remote.scores) ? remote.scores.length : lastRemoteCounts.scores,
  }

  // Keep entries this browser has that the shared row is missing, then publish them.
  const localSnapshot = useFestStore.getState()
  const allowRescue = canRescueLocalEntries(remote.clearedAt)
  const participantMerge = mergeMissingById(
    remote.participants as Participant[] | undefined,
    localSnapshot.participants,
    loadSeenIds('participants'),
    allowRescue
  )
  const registrationMerge = mergeMissingById(
    remote.registrations as Registration[] | undefined,
    localSnapshot.registrations,
    loadSeenIds('registrations'),
    allowRescue
  )
  const scoreMerge = mergeMissingById(
    remote.scores as ScoreEntry[] | undefined,
    localSnapshot.scores,
    loadSeenIds('scores'),
    allowRescue
  )
  const rescuedCount = participantMerge.added + registrationMerge.added + scoreMerge.added

  isHydratingFromRemote = true
  try {
    useFestStore.setState((prev) => {
      const remoteColleges = Array.isArray(remote.colleges) && remote.colleges.length > 0
        ? mergeCollegesWithSeeds(remote.colleges as College[])
        : prev.colleges

      return {
        ...prev,
        colleges: remoteColleges,
        ...(participantMerge.merged !== prev.participants
          ? { participants: participantMerge.merged }
          : {}),
        ...(Array.isArray(remote.events) && remote.events.length > 0
          ? { events: withEventSections(remote.events as EventItem[]) }
          : {}),
        ...(registrationMerge.merged !== prev.registrations
          ? { registrations: registrationMerge.merged }
          : {}),
        ...(Array.isArray(remote.schedule) ? { schedule: remote.schedule as ScheduleSlot[] } : {}),
        ...(Array.isArray(remote.programs) && remote.programs.length > 0
          ? { programs: dedupePrograms(remote.programs as FestProgram[]).programs }
          : {}),
        ...(remote.scheduleSettings
          ? { scheduleSettings: normaliseSettings(remote.scheduleSettings as ScheduleSettings) }
          : {}),
        ...(Array.isArray(remote.judges) && remote.judges.length > 0
          ? { judges: remote.judges as Judge[] }
          : {}),
        ...(scoreMerge.merged !== prev.scores
          ? { scores: scoreMerge.merged }
          : {}),
        ...(Array.isArray(remote.resultVersions) ? { resultVersions: remote.resultVersions as ResultVersion[] } : {}),
        ...(Array.isArray(remote.penalties) ? { penalties: remote.penalties as Penalty[] } : {}),
        ...(Array.isArray(remote.appeals) ? { appeals: remote.appeals as Appeal[] } : {}),
        ...(Array.isArray(remote.replacements) ? { replacements: remote.replacements as ReplacementRequest[] } : {}),
        ...(Array.isArray(remote.tasks) ? { tasks: remote.tasks as TaskItem[] } : {}),
        ...(Array.isArray(remote.committeeMembers) ? { committeeMembers: remote.committeeMembers as CommitteeMember[] } : {}),
        ...(Array.isArray(remote.news) ? { news: remote.news as NewsUpdate[] } : {}),
        ...(Array.isArray(remote.certificates) ? { certificates: remote.certificates as CertificateRecord[] } : {}),
        ...(Array.isArray(remote.announcements) ? { announcements: remote.announcements as Announcement[] } : {}),
        ...(Array.isArray(remote.users) && remote.users.length > 0 ? { users: remote.users as DemoUserAccount[] } : {}),
        ...(Array.isArray(remote.tickets) ? { tickets: remote.tickets as SupportTicket[] } : {}),
        ...(Array.isArray(remote.incidents) ? { incidents: remote.incidents as IncidentReport[] } : {}),
        ...(remote.participationLimits ? { participationLimits: remote.participationLimits as ParticipationLimits } : {}),
        ...(typeof remote.registrationOpen === 'boolean' ? { registrationOpen: remote.registrationOpen } : {}),
        ...(isGatewayMap(remote.registrationGateways) ? { registrationGateways: remote.registrationGateways } : {}),
        ...(typeof remote.judgeScoringOpen === 'boolean' ? { judgeScoringOpen: remote.judgeScoringOpen } : {}),
      }
    })
  } finally {
    isHydratingFromRemote = false
  }

  // The row was read and adopted: everything on screen is the shared data now.
  noteSyncSuccess('fest_state', true)

  let published = rescuedCount === 0
  if (rescuedCount > 0) {
    const ts = Date.now()
    isPushingToRemote = true
    const pushed = await pushRemoteFestState(extractSyncPayload(useFestStore.getState()), ts)
    isPushingToRemote = false
    published = pushed.ok
    if (pushed.ok) {
      lastRemoteUpdatedAt = ts
      lastRemoteCounts = {
        registrations: useFestStore.getState().registrations.length,
        participants: useFestStore.getState().participants.length,
        scores: useFestStore.getState().scores.length,
      }
    } else if (pushed.reason === 'cleared' && pushed.clearedAt) {
      adoptRemoteClear(pushed.clearedAt, false)
    }
  }
  if (published) {
    // Remember what the row now holds so a later deletion elsewhere is not undone here.
    saveSeenIds('participants', participantMerge.merged.map((item) => item.id))
    saveSeenIds('registrations', registrationMerge.merged.map((item) => item.id))
    saveSeenIds('scores', scoreMerge.merged.map((item) => item.id))
  }
  if (force) {
    const after = useFestStore.getState()
    after.showToast(
      `Synced live: ${after.registrations.length} entries • ${after.participants.length} students • ${after.scores.length} scores`
    )
  }
}

/**
 * The first read of a page load, tried a few times with a short backoff before the
 * page admits the database did not answer. This is what stops an empty saved copy
 * from being painted as "Participants 0" while the read is still in flight.
 */
const FIRST_SYNC_DELAYS_MS = [0, 1200, 3500]
let bootstrapRun: Promise<void> | null = null

export function bootstrapFestSync(): Promise<void> {
  if (!isSupabaseConfigured) return Promise.resolve()
  if (bootstrapRun) return bootstrapRun
  bootstrapRun = (async () => {
    for (let attempt = 0; attempt < FIRST_SYNC_DELAYS_MS.length; attempt += 1) {
      if (attempt > 0) {
        await new Promise((resolve) => setTimeout(resolve, FIRST_SYNC_DELAYS_MS[attempt]))
      }
      await syncFestStateFromSupabase(attempt > 0)
      // A successful read ends the retries, whether or not the view is this role's own.
      if (useFestStore.getState().remoteSync.phase === 'ready') return
    }
    const status = useFestStore.getState().remoteSync
    if (status.phase !== 'failed') {
      noteSyncFailure(status.error ?? 'The shared database did not answer')
    }
  })().finally(() => {
    bootstrapRun = null
  })
  return bootstrapRun
}

/** The Retry button: a real refetch, never a repaint of the saved copy. */
export function retryFestSync(): Promise<void> {
  const current = useFestStore.getState().remoteSync
  useFestStore.setState({
    remoteSync: { ...current, phase: 'loading', error: null, attempts: 0 },
  })
  resetRemoteSyncError()
  if (bootstrapRun) return bootstrapRun
  return bootstrapFestSync()
}

useFestStore.subscribe((state, prevState) => {
  if (isMergingPhotos) return
  if (state.participants !== prevState.participants) {
    // The payload no longer carries photos, so a read hands back a roster without them.
    // Put the photos this page already holds back on it, then store any photo that is new.
    const restored = restoreCachedPhotos(state.participants)
    if (restored) {
      isMergingPhotos = true
      try {
        useFestStore.setState({ participants: restored })
      } finally {
        isMergingPhotos = false
      }
      queuePhotoWrite(useFestStore.getState().participants)
    } else {
      queuePhotoWrite(state.participants)
    }
  }
  if (isHydratingFromRemote) return
  // CRITICAL SAFETY: Only a hydrated super_admin browser may push the full fest_state row.
  if (state.authenticatedRole !== 'super_admin' || !hasHydratedRemote) return
  const changed =
    state.participants !== prevState.participants ||
    state.registrations !== prevState.registrations ||
    state.scores !== prevState.scores ||
    state.judges !== prevState.judges ||
    state.schedule !== prevState.schedule ||
    state.programs !== prevState.programs ||
    state.scheduleSettings !== prevState.scheduleSettings ||
    state.events !== prevState.events ||
    state.colleges !== prevState.colleges ||
    state.tasks !== prevState.tasks ||
    state.committeeMembers !== prevState.committeeMembers ||
    state.penalties !== prevState.penalties ||
    state.appeals !== prevState.appeals ||
    state.replacements !== prevState.replacements ||
    state.participationLimits !== prevState.participationLimits ||
    state.registrationOpen !== prevState.registrationOpen ||
    state.registrationGateways !== prevState.registrationGateways ||
    state.judgeScoringOpen !== prevState.judgeScoringOpen
  if (!changed) return
  if (syncTimer) clearTimeout(syncTimer)
  syncTimer = setTimeout(async () => {
    syncTimer = null
    const snap = useFestStore.getState()
    if (snap.authenticatedRole !== 'super_admin' || !hasHydratedRemote) return
    // HARD EMPTY-WIPE GUARD: refuse automatic push that wipes populated DB rows to []
    if (
      (lastRemoteCounts.registrations > 0 && snap.registrations.length === 0) ||
      (lastRemoteCounts.participants > 0 && snap.participants.length === 0) ||
      (lastRemoteCounts.scores > 0 && snap.scores.length === 0)
    ) {
      console.warn('[SyncGuard] Blocked automatic push that would wipe non-empty database rows')
      snap.showToast('Sync guard blocked an accidental empty overwrite — click Sync to reload live data.')
      return
    }
    const ts = Date.now()
    isPushingToRemote = true
    const pushed = await pushRemoteFestState(extractSyncPayload(snap), ts)
    isPushingToRemote = false
    if (pushed.ok) {
      lastRemoteUpdatedAt = ts
      lastRemoteCounts = {
        registrations: snap.registrations.length,
        participants: snap.participants.length,
        scores: snap.scores.length,
      }
    } else if (pushed.reason === 'cleared' && pushed.clearedAt) {
      adoptRemoteClear(pushed.clearedAt, false)
    }
  }, 600)
})

// The saved snapshot is read during create, so the selection can be put back as soon
// as the store exists. Running it once more on a microtask covers a slower storage.
restoreSelectedCollege()
if (typeof queueMicrotask === 'function') {
  queueMicrotask(restoreSelectedCollege)
}
