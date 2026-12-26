export type DemoRole =
  | 'super_admin'
  | 'college_leader'
  | 'judge'
  | 'media_team'
  | 'coordinator'
  | 'code_coordinator'
  | 'participant'

export type EventCategoryId =
  /** The two sectors every item now belongs to. */
  | 'dawa'
  | 'hifz'
  | 'music'
  | 'literature'
  | 'theatre'
  | 'dance'
  | 'visual_arts'
  | 'digital_arts'
  | 'cultural'
  | 'general'

export type AgeCategory = 'kids' | 'sub_junior' | 'junior' | 'senior' | 'general'

export type EventStatus = 'upcoming' | 'ongoing' | 'completed' | 'pending_results'

export interface College {
  id: string
  code: string
  name: string
  shortName: string
  city: string
  district: string
  principal: string
  leaderName: string
  leaderEmail: string
  username?: string
  password?: string
  status: 'approved' | 'pending' | 'suspended'
  crestColor: string
  accentColor: string
  earnedPoints: number
  penaltyPoints: number
  totalPoints: number
  rank: number
  previousRank: number
  goldMedals: number
  silverMedals: number
  bronzeMedals: number
  entryLimit: number
  deadlineExtendedUntil?: string
}

export interface Participant {
  id: string
  chestNumber: string
  fullName: string
  gender: 'Male' | 'Female' | 'Other'
  dob: string
  phone: string
  email: string
  collegeId: string
  course: string
  academicYear: string
  ageCategory: AgeCategory
  verified: boolean
  idCardUploaded: boolean
  bonafideUploaded: boolean
  checkedIn: boolean
  avatarSeed: string
  photoUrl?: string
  individualPoints: number
  /** The student's own code, unique inside their college; every entry they are on
   *  carries the code of the entry's captain, and this one names the person. */
  codeLetter?: string
}

export interface ScoringCriterion {
  id: string
  name: string
  maxScore: number
}

/** The two sectors the fest's items are shown under: Dawa and Hifz. */
export type EventSection = 'dawa' | 'hifz'

export interface EventItem {
  id: string
  code: string
  title: string
  category: EventCategoryId
  /** Which sector tab this item belongs to. Unset means "work it out from the title". */
  section?: EventSection
  /** How long one contestant takes. The item's length is this times the contestant count. */
  minutesPerContestant?: number
  stageType: 'stage' | 'off_stage'
  participationType: 'individual' | 'group' | 'general'
  ageCategories: AgeCategory[]
  genderRestriction: 'any' | 'male' | 'female'
  minMembers: number
  maxMembers: number
  maxEntriesPerCollege: number
  durationMinutes: number
  status: EventStatus
  resultsPublished: boolean
  /**
   * The gateway days whose results the admin has published. A program is one item on
   * one gateway's day, so publishing Gateway 1's Qiraath must not put Gateway 2's
   * unfinished places on the public page.
   */
  publishedGateways?: string[]
  /** Publication sequence is independent for each gateway of a program. */
  resultOrderByGateway?: Record<string, number>
  anonymousJudging: boolean
  fileRequirements: string[]
  rules: string[]
  criteria: ScoringCriterion[]
  pointsConfig: {
    first: number
    second: number
    third: number
    gradeA: number
    gradeB: number
    participation: number
  }
  venueId: string
  day: number
  timeSlot: string
  assignedJudgeIds: string[]
}

export interface Registration {
  id: string
  eventId: string
  collegeId: string
  gateway?: string
  participantIds: string[]
  teamName?: string
  captainId?: string
  accompanistsCount: number
  codeLetter: string
  status: 'pending' | 'approved' | 'rejected'
  submittedAt: string
  adminRemarks?: string
  uploadedFiles: string[]
  /**
   * The people on the entry, as they were when it was made. A college's roster
   * lives in that college's browser, so the entry carries its own copy of the
   * names for the admin to read.
   */
  participants?: RegistrationParticipant[]
}

export interface RegistrationParticipant {
  id: string
  fullName: string
  chestNumber: string
}

export interface Venue {
  id: string
  name: string
  code: string
  capacity: number
  location: string
  type: 'main_stage' | 'auditorium' | 'gallery_hall' | 'studio'
}

export interface ScheduleSlot {
  id: string
  eventId: string
  venueId: string
  gateway?: string
  day: 1 | 2 | 3 | 4
  /** Optional calendar date the admin sets by hand, e.g. '2026-12-27'. */
  date?: string
  startTime: string // e.g. '09:30'
  endTime: string // e.g. '11:00'
  /** How long this slot runs, in minutes. Defaults to the event's own duration. */
  durationMinutes?: number
  /** The date (day) is fixed: re-generating the schedule keeps this slot on its day. */
  lockedDate?: boolean
  /** The time is fixed: re-generating the schedule never moves this slot. */
  lockedTime?: boolean
  judgeIds: string[]
  status: 'scheduled' | 'ongoing' | 'completed' | 'delayed'
  stageCallMessage?: string
}

export interface Judge {
  id: string
  name: string
  specialty: EventCategoryId
  affiliation: string
  conflictCollegeId?: string
  available: boolean
  assignedEventIds: string[]
  bio: string
  email?: string
  phone?: string
  password?: string
  createdAt?: string
}

export interface ScoreEntry {
  id: string
  eventId: string
  registrationId: string
  collegeId: string
  gateway?: string
  codeLetter: string
  judgeId: string
  criteriaScores: Record<string, number>
  totalScore: number
  position?: 1 | 2 | 3
  grade?: 'A' | 'B' | 'C'
  pointsAwarded: number
  remarks: string
  status: 'draft' | 'submitted' | 'locked' | 'published'
  /**
   * The students on this entry, stamped when the admin publishes the program. The
   * public view carries names, chest numbers and photos, not entries, so this is how
   * a published poster finds its student.
   */
  participantIds?: string[]
  /** A group entry's own name, when it has one. */
  teamName?: string
  updatedAt: string
}

export interface ResultVersion {
  id: string
  eventId: string
  versionNumber: number
  source: 'judge_submission' | 'ai_scanner_import' | 'manual_correction' | 'rollback'
  changedBy: string
  reason: string
  timestamp: string
  summary: string
  snapshotScores: ScoreEntry[]
  pointsImpact: string
}

export interface Penalty {
  id: string
  collegeId: string
  eventId?: string
  points: number
  reason: string
  notes: string
  incidentDate: string
  officerName: string
  officerRole: string
  status: 'active' | 'revoked'
}

export interface Appeal {
  id: string
  collegeId: string
  eventId: string
  title: string
  description: string
  documentName: string
  status: 'pending' | 'under_review' | 'approved' | 'rejected'
  adminDecision?: string
  submittedAt: string
}

export interface ReplacementRequest {
  id: string
  collegeId: string
  eventId: string
  registrationId: string
  previousParticipantId: string
  newParticipantId: string
  reason: string
  status: 'pending' | 'approved' | 'rejected'
  submittedAt: string
}

export interface Committee {
  id: string
  name: string
  leadName: string
  memberCount: number
  shift: string
  description: string
}

export type CommitteeMemberCategory =
  | 'Advisors'
  | 'Executive Committee'
  | 'Organizing Committee'
  | 'Convenors'
  | 'Media & Tech'
  | 'Stage & Programme'
  | 'Volunteers'

export interface CommitteeSocialEntry {
  value: string
  isPublic: boolean
}

export interface CommitteeCustomField {
  id: string
  label: string
  value: string
  isPublic: boolean
}

export interface CommitteeMember {
  id: string
  slug: string
  fullName: string
  role: string
  category: CommitteeMemberCategory
  displayOrder: number
  photoUrl?: string
  accentColor: string
  isPublic: boolean
  socials: {
    instagram: CommitteeSocialEntry
    linkedin: CommitteeSocialEntry
    whatsapp: CommitteeSocialEntry
    email: CommitteeSocialEntry
    phone: CommitteeSocialEntry
    facebook: CommitteeSocialEntry
  }
  customFields: CommitteeCustomField[]
  createdAt: string
}

export interface TaskItem {
  id: string
  title: string
  committeeId: string
  assignee: string
  priority: 'low' | 'medium' | 'high' | 'urgent'
  status: 'todo' | 'in_progress' | 'done'
  deadline: string
  commentsCount: number
}

export interface MediaAlbum {
  id: string
  title: string
  category: EventCategoryId
  eventId?: string
  date: string
  coverTone: string
  itemCount: number
  status: 'published' | 'draft'
  photos: {
    id: string
    title: string
    caption: string
    photographer: string
    aspect: 'portrait' | 'landscape' | 'square'
    palette: [string, string]
  }[]
}

export interface NewsUpdate {
  id: string
  title: string
  category: 'Highlight' | 'Notice' | 'Press Release' | 'Schedule Alert'
  date: string
  author: string
  summary: string
  content: string
  featured?: boolean
  status: 'published' | 'draft'
}

export interface CertificateRecord {
  id: string
  verificationCode: string
  type: 'winner' | 'participation' | 'volunteer'
  recipientName: string
  collegeName: string
  eventTitle: string
  positionOrRole: string
  issuedDate: string
}

export interface AuditLog {
  id: string
  actor: string
  role: DemoRole
  action: string
  target: string
  timestamp: string
  severity: 'info' | 'warning' | 'critical'
}

export interface Announcement {
  id: string
  title: string
  message: string
  audience: 'all' | 'leaders' | 'judges' | 'coordinators'
  createdAt: string
  urgent?: boolean
}

export interface DemoUserAccount {
  id: string
  name: string
  email: string
  role: DemoRole
  collegeOrUnit: string
  status: 'active' | 'disabled'
  lastActive: string
}

export interface SupportTicket {
  id: string
  subject: string
  fromName: string
  role: DemoRole
  priority: 'low' | 'medium' | 'high'
  status: 'open' | 'resolved'
  createdAt: string
}

export interface IncidentReport {
  id: string
  venueName: string
  title: string
  severity: 'low' | 'medium' | 'high'
  status: 'open' | 'resolved'
  reportedBy: string
  timestamp: string
}

// ---------------------------------------------------------------- schedule manager
// A program is one item as it runs on the day: one entry (event + college) that
// needs a time slot and a venue. Each gateway day is scheduled on its own.
export type ProgramCategoryGroup = 'Juniors' | 'Seniors' | 'General'
export type ProgramType = 'Gateway' | 'Individual' | 'Group' | 'Custom'
export type ProgramStatus = 'Draft' | 'Published'
export type SlotNumber = 1 | 2 | 3

export interface ProgramPlacement {
  /** The stage this program runs on. */
  venueId: string
  /** The exact start the admin set for this program, e.g. '14:15'. */
  startTime?: string
  /** Left over from the old three-slot day; saved programs may still carry it. */
  slot?: SlotNumber
}

export interface FestProgram {
  id: string
  title: string
  /** The events item this program comes from, when it came from one. */
  eventId?: string
  /** How long one contestant takes; the program's length is this times the contestants. */
  minutesPerContestant?: number
  /** Counted from the entries on this program's gateway day; never typed. */
  registeredContestants?: number
  /** The gateway (and so the day) this program runs on. */
  gateway: string
  categoryGroup: ProgramCategoryGroup
  type: ProgramType
  collegeName: string
  collegeId?: string
  /** Student or team ids entered in this program. */
  registeredParticipants: string[]
  /** How many time slots the program runs for, 1-3. */
  durationSlots: number
  /** The program's own length in minutes, when the admin set one. */
  durationMinutes?: number
  /** A length that does not scale with the contestants, for a group or general item. */
  fixedMinutes?: number
  /**
   * True for an off-stage item, where every contestant sits down together: the item
   * takes its own minutes once, never one contestant's minutes times the number of
   * them. Copied from the event's stage / off-stage setting.
   */
  runsAtOnce?: boolean
  /** Set once the circular's time has been put on this program, so a later edit is kept. */
  circularMinutes?: boolean
  /** Minutes the admin typed for this program; wins over anything worked out. */
  manualMinutes?: number
  /** How many take part, typed by the admin; wins over the entries and the gateway default. */
  manualContestants?: number
  /**
   * True when the item is run as a group: its length is the item's own, never the
   * minutes of one contestant times the contestants. Copied from the event's own
   * Individual / Group setting, so the category (Junior, Senior, General) never
   * decides it.
   */
  groupProgram?: boolean
  placement: ProgramPlacement | null
  /** Left over from the old three-slot day; nothing reads it now. */
  pinnedSlot: SlotNumber | null
  /** Locked programs keep their exact stage and time when the day is re-run. */
  isLocked: boolean
  /** The run order the admin set inside a block, 1 first. */
  sequence?: number
  status: ProgramStatus
  notes?: string
}

export type MediaFramePurpose =
  | 'Winner Poster'
  | 'Event Photo'
  | 'Story / Reel'
  | 'Stage Highlight'
  | 'General'

export interface MediaFrameTemplate {
  id: string
  name: string
  purpose: MediaFramePurpose
  frameDataUrl: string
  width: number
  height: number
  createdAt: string
}

export interface MediaCreatedPost {
  id: string
  kind: 'poster' | 'photo'
  title: string
  subtitle?: string
  frameId: string | null
  frameName: string
  width: number
  height: number
  imageDataUrl: string
  status: 'published' | 'draft'
  createdAt: string
}
