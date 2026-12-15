import type {
  Announcement,
  Appeal,
  AuditLog,
  CertificateRecord,
  Committee,
  Judge,
  MediaAlbum,
  NewsUpdate,
  Penalty,
  Registration,
  ReplacementRequest,
  ResultVersion,
  ScheduleSlot,
  ScoreEntry,
  TaskItem,
  Venue,
} from '@/types'

export const INITIAL_VENUES: Venue[] = [
  { id: 'ven-1', name: 'Main Stage — Jamia Darussalam Nandi', code: 'STG-01', capacity: 1800, location: 'Nandi Campus', type: 'main_stage' },
  { id: 'ven-2', name: 'Gateway 1 — Azhiyur Arena', code: 'GW-01', capacity: 650, location: 'Darussalam Thahfeezul Quran College, Azhiyur', type: 'auditorium' },
  { id: 'ven-3', name: 'Gateway 2 — Athinhal Arena', code: 'GW-02', capacity: 650, location: 'Umariyya College of Tharqiyathul Huffaz', type: 'auditorium' },
  { id: 'ven-4', name: 'Gateway 3 — Alakkode Arena', code: 'GW-03', capacity: 650, location: 'Ihya Ulumudheen Hifz College, Alakkode', type: 'auditorium' },
]

export const INITIAL_JUDGES: Judge[] = [
  { id: 'jdg-1', name: 'Gateway 1 Jury Panel', specialty: 'music', affiliation: 'Azhiyur Pre-Finale Panel', available: true, assignedEventIds: ['ev-1', 'ev-2', 'ev-3', 'ev-4', 'ev-12', 'ev-13', 'ev-14'], bio: 'Qiraath & Hifz Adjudication Panel' },
  { id: 'jdg-2', name: 'Gateway 2 Jury Panel', specialty: 'literature', affiliation: 'Athinhal Pre-Finale Panel', available: true, assignedEventIds: ['ev-5', 'ev-6', 'ev-7', 'ev-8', 'ev-9', 'ev-16', 'ev-19'], bio: 'Songs, Oratory & Literary Panel' },
  { id: 'jdg-3', name: 'Gateway 3 Jury Panel', specialty: 'visual_arts', affiliation: 'Alakkode Pre-Finale Panel', available: true, assignedEventIds: ['ev-10', 'ev-11', 'ev-20', 'ev-21', 'ev-22', 'ev-24', 'ev-25', 'ev-28'], bio: 'Fine Arts, Burda & Quiz Panel' },
]

export const INITIAL_REGISTRATIONS: Registration[] = []
export const INITIAL_SCHEDULE: ScheduleSlot[] = []
export const INITIAL_SCORES: ScoreEntry[] = []
export const INITIAL_RESULT_VERSIONS: ResultVersion[] = []
export const INITIAL_PENALTIES: Penalty[] = []
export const INITIAL_APPEALS: Appeal[] = []
export const INITIAL_REPLACEMENTS: ReplacementRequest[] = []

export const INITIAL_COMMITTEES: Committee[] = [
  { id: 'com-1', name: 'Gateway 1 Committee (Azhiyur)', leadName: 'Hafiz Sadiq Tharqavi Darimi', memberCount: 3, shift: 'Dec 26', description: 'Azhiyur Pre-Finale Gateway Panel' },
  { id: 'com-2', name: 'Gateway 2 Committee (Athinhal)', leadName: 'Hafiz Irshad Tharqavi Haithami', memberCount: 3, shift: 'Jan 10', description: 'Athinhal Pre-Finale Gateway Panel' },
  { id: 'com-3', name: 'Gateway 3 Committee (Alakkode)', leadName: 'Hafiz Shibili Faizy', memberCount: 3, shift: 'Jan 17', description: 'Alakkode Pre-Finale Gateway Panel' },
]

export const INITIAL_TASKS: TaskItem[] = []
export const INITIAL_ALBUMS: MediaAlbum[] = []
export const INITIAL_NEWS: NewsUpdate[] = []
export const INITIAL_CERTIFICATES: CertificateRecord[] = []
export const INITIAL_AUDIT_LOGS: AuditLog[] = []
export const INITIAL_ANNOUNCEMENTS: Announcement[] = []

export const DEMO_RESOURCES = [
  { id: 'res-1', title: 'THANAFUS 7.0 Official Rulebook & Manual', category: 'Rules & Bylaws', format: 'PDF', size: '2.4 MB', updated: '2026–27' },
  { id: 'res-2', title: 'Pre-Finale Gateways 1, 2 & 3 College List', category: 'Colleges', format: 'PDF / CSV', size: '420 KB', updated: '2026–27' },
  { id: 'res-3', title: 'Participant Bulk Upload Template', category: 'College Leaders', format: 'CSV', size: '18 KB', updated: '2026–27' },
]

export const DEMO_FAQS = [
  { q: 'Who can participate in THANAFUS 7.0?', a: 'Students from institutions affiliated with the Co-ordination of Darussalam Islamic Colleges (CDIC) with at least 80% CDSF working fund contribution.' },
  { q: 'How does Anonymous Judging work?', a: 'Judges see only the anonymous Code Letter and participant count. College names, participant names, and logos remain hidden during scoring.' },
  { q: 'What are the official point rules?', a: 'Individual items award 5, 3, 1 points; Group items award 10, 5, 3 points. Grades: A (80%+) = 5 pts, B (65–79%) = 3 pts, C (50–64%) = 1 pt.' },
  { q: 'How do appeals work?', a: 'Written appeals may be submitted within 30 minutes of result declaration with a ₹500 appeal fee (refunded if upheld).' },
]
