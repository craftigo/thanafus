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
  { id: 'ven-1', name: 'Main Stage — Amphitheatre Noor', code: 'STG-01', capacity: 1800, location: 'Central Courtyard', type: 'main_stage' },
  { id: 'ven-2', name: 'Auditorium Al-Qalam', code: 'STG-02', capacity: 650, location: 'Arts Block East', type: 'auditorium' },
  { id: 'ven-3', name: 'Seminar Hall Diwan', code: 'STG-03', capacity: 220, location: 'Literature Wing', type: 'auditorium' },
  { id: 'ven-4', name: 'Atelier Gallery Studio', code: 'GAL-01', capacity: 120, location: 'Fine Arts Pavilion', type: 'gallery_hall' },
  { id: 'ven-5', name: 'Digital Media Lab', code: 'DIG-01', capacity: 80, location: 'Innovation Annex', type: 'studio' },
]

export const INITIAL_JUDGES: Judge[] = [
  { id: 'jdg-1', name: 'Ustad Farhan Nizami', specialty: 'music', affiliation: 'Independent Classical Conservatory', available: true, assignedEventIds: ['ev-1', 'ev-2', 'ev-14'], bio: 'Hindustani & Sufi vocal maestro with 22 years of festival adjudication.' },
  { id: 'jdg-2', name: 'Dr. Kavitha Radhakrishnan', specialty: 'music', affiliation: 'State Academy of Performing Arts', available: true, assignedEventIds: ['ev-1', 'ev-13'], bio: 'Ethnomusicologist specializing in South Indian & Mappila traditions.' },
  { id: 'jdg-3', name: 'Prof. Basheer Vellayil', specialty: 'literature', affiliation: 'Malabar Literary Guild', conflictCollegeId: 'col-3', available: true, assignedEventIds: ['ev-3', 'ev-4', 'ev-16'], bio: 'Poet, critic, and translator across Malayalam, Arabic, and English.' },
  { id: 'jdg-4', name: 'Dr. Elena Mathew', specialty: 'literature', affiliation: 'Institute of Rhetoric & Debate', available: true, assignedEventIds: ['ev-4', 'ev-15'], bio: 'National parliamentary debate adjudicator and essayist.' },
  { id: 'jdg-5', name: 'Sandeep Varghese', specialty: 'theatre', affiliation: 'Kochi Experimental Theatre', available: true, assignedEventIds: ['ev-5', 'ev-6'], bio: 'Stage director focusing on physical theatre and contemporary drama.' },
  { id: 'jdg-6', name: 'Guru Devika Menon', specialty: 'dance', affiliation: 'Natya Kalakshetra', available: true, assignedEventIds: ['ev-7', 'ev-8'], bio: 'Classical Bharatanatyam exponent and choreographer.' },
  { id: 'jdg-7', name: 'Master Yusuf Al-Khattat', specialty: 'visual_arts', affiliation: 'Calicut Calligraphy Collective', conflictCollegeId: 'col-1', available: true, assignedEventIds: ['ev-9', 'ev-10', 'ev-16'], bio: 'Contemporary calligrapher and visual artist.' },
  { id: 'jdg-8', name: 'Roshni George', specialty: 'digital_arts', affiliation: 'Independent Documentary Filmmaker', available: false, assignedEventIds: ['ev-11', 'ev-12'], bio: 'Cinematographer and visual storytelling mentor.' },
]

export const INITIAL_REGISTRATIONS: Registration[] = [
  { id: 'reg-1', eventId: 'ev-1', collegeId: 'col-1', participantIds: ['part-1'], accompanistsCount: 1, codeLetter: 'A01', status: 'approved', submittedAt: '2026-12-08 10:15', uploadedFiles: ['id_th101.pdf'] },
  { id: 'reg-2', eventId: 'ev-1', collegeId: 'col-2', participantIds: ['part-2'], accompanistsCount: 1, codeLetter: 'B02', status: 'approved', submittedAt: '2026-12-08 11:02', uploadedFiles: ['id_th102.pdf'] },
  { id: 'reg-3', eventId: 'ev-1', collegeId: 'col-3', participantIds: ['part-3'], accompanistsCount: 0, codeLetter: 'C03', status: 'approved', submittedAt: '2026-12-08 12:30', uploadedFiles: ['id_th103.pdf'] },
  { id: 'reg-4', eventId: 'ev-1', collegeId: 'col-4', participantIds: ['part-4'], accompanistsCount: 1, codeLetter: 'D04', status: 'approved', submittedAt: '2026-12-09 09:40', uploadedFiles: ['id_th104.pdf'] },
  { id: 'reg-5', eventId: 'ev-2', collegeId: 'col-1', participantIds: ['part-1', 'part-13', 'part-25', 'part-37', 'part-49'], teamName: 'Al-Qalam Qawwali Collective', captainId: 'part-1', accompanistsCount: 2, codeLetter: 'Q11', status: 'approved', submittedAt: '2026-12-09 14:20', uploadedFiles: ['lyrics.pdf', 'stage_plot.pdf'] },
  { id: 'reg-6', eventId: 'ev-2', collegeId: 'col-2', participantIds: ['part-2', 'part-14', 'part-26', 'part-38', 'part-50'], teamName: 'Darul Hikma Ensemble', captainId: 'part-2', accompanistsCount: 2, codeLetter: 'Q12', status: 'approved', submittedAt: '2026-12-09 15:05', uploadedFiles: ['lyrics_dh.pdf'] },
  { id: 'reg-7', eventId: 'ev-3', collegeId: 'col-1', participantIds: ['part-13'], accompanistsCount: 0, codeLetter: 'L01', status: 'approved', submittedAt: '2026-12-10 09:10', uploadedFiles: ['id_th113.pdf'] },
  { id: 'reg-8', eventId: 'ev-3', collegeId: 'col-5', participantIds: ['part-5'], accompanistsCount: 0, codeLetter: 'L02', status: 'approved', submittedAt: '2026-12-10 09:45', uploadedFiles: ['id_th105.pdf'] },
  { id: 'reg-9', eventId: 'ev-3', collegeId: 'col-6', participantIds: ['part-6'], accompanistsCount: 0, codeLetter: 'L03', status: 'approved', submittedAt: '2026-12-10 10:12', uploadedFiles: ['id_th106.pdf'] },
  { id: 'reg-10', eventId: 'ev-7', collegeId: 'col-2', participantIds: ['part-14'], accompanistsCount: 0, codeLetter: 'D21', status: 'approved', submittedAt: '2026-12-10 11:30', uploadedFiles: ['track_d21.mp3'] },
  { id: 'reg-11', eventId: 'ev-7', collegeId: 'col-3', participantIds: ['part-15'], accompanistsCount: 0, codeLetter: 'D22', status: 'approved', submittedAt: '2026-12-10 12:15', uploadedFiles: ['track_d22.mp3'] },
  { id: 'reg-12', eventId: 'ev-9', collegeId: 'col-4', participantIds: ['part-16'], accompanistsCount: 0, codeLetter: 'V01', status: 'approved', submittedAt: '2026-12-10 13:05', uploadedFiles: ['id_th116.pdf'] },
  { id: 'reg-13', eventId: 'ev-9', collegeId: 'col-5', participantIds: ['part-17'], accompanistsCount: 0, codeLetter: 'V02', status: 'approved', submittedAt: '2026-12-10 14:20', uploadedFiles: ['id_th117.pdf'] },
  { id: 'reg-14', eventId: 'ev-5', collegeId: 'col-1', participantIds: ['part-1', 'part-13', 'part-25', 'part-37', 'part-49', 'part-2'], teamName: 'Al-Qalam Stage Guild', captainId: 'part-13', accompanistsCount: 1, codeLetter: 'T01', status: 'pending', submittedAt: '2026-12-12 16:45', uploadedFiles: ['drama_script.pdf'] },
  { id: 'reg-15', eventId: 'ev-10', collegeId: 'col-1', participantIds: ['part-25'], accompanistsCount: 0, codeLetter: 'W01', status: 'pending', submittedAt: '2026-12-12 17:10', uploadedFiles: ['id_th125.pdf'] },
]

export const INITIAL_SCHEDULE: ScheduleSlot[] = [
  { id: 'sch-1', eventId: 'ev-1', venueId: 'ven-1', day: 1, startTime: '09:30', endTime: '11:30', judgeIds: ['jdg-1', 'jdg-2'], status: 'completed' },
  { id: 'sch-2', eventId: 'ev-3', venueId: 'ven-3', day: 1, startTime: '10:00', endTime: '11:30', judgeIds: ['jdg-3'], status: 'completed' },
  { id: 'sch-3', eventId: 'ev-9', venueId: 'ven-4', day: 1, startTime: '09:30', endTime: '11:30', judgeIds: ['jdg-7'], status: 'completed' },
  { id: 'sch-4', eventId: 'ev-4', venueId: 'ven-2', day: 1, startTime: '13:30', endTime: '15:30', judgeIds: ['jdg-3', 'jdg-4'], status: 'completed' },
  { id: 'sch-5', eventId: 'ev-7', venueId: 'ven-1', day: 1, startTime: '15:00', endTime: '17:30', judgeIds: ['jdg-6'], status: 'completed' },
  { id: 'sch-6', eventId: 'ev-14', venueId: 'ven-2', day: 1, startTime: '16:00', endTime: '18:00', judgeIds: ['jdg-1'], status: 'completed' },
  { id: 'sch-7', eventId: 'ev-10', venueId: 'ven-4', day: 2, startTime: '09:00', endTime: '11:30', judgeIds: ['jdg-7'], status: 'scheduled' },
  { id: 'sch-8', eventId: 'ev-6', venueId: 'ven-2', day: 2, startTime: '11:00', endTime: '13:00', judgeIds: ['jdg-5'], status: 'ongoing', stageCallMessage: 'Call 2: Next 3 teams report to Green Room B.' },
  { id: 'sch-9', eventId: 'ev-2', venueId: 'ven-1', day: 2, startTime: '14:00', endTime: '16:30', judgeIds: ['jdg-1'], status: 'ongoing', stageCallMessage: 'Sound check active for Ensemble Q12.' },
  { id: 'sch-10', eventId: 'ev-11', venueId: 'ven-5', day: 2, startTime: '15:00', endTime: '17:00', judgeIds: ['jdg-8'], status: 'completed' },
  { id: 'sch-11', eventId: 'ev-8', venueId: 'ven-1', day: 3, startTime: '10:00', endTime: '12:30', judgeIds: ['jdg-6'], status: 'scheduled' },
  { id: 'sch-12', eventId: 'ev-12', venueId: 'ven-5', day: 3, startTime: '10:00', endTime: '13:00', judgeIds: ['jdg-8'], status: 'scheduled' },
  { id: 'sch-13', eventId: 'ev-13', venueId: 'ven-2', day: 3, startTime: '14:30', endTime: '17:00', judgeIds: ['jdg-2'], status: 'scheduled' },
  { id: 'sch-14', eventId: 'ev-5', venueId: 'ven-1', day: 3, startTime: '17:00', endTime: '20:00', judgeIds: ['jdg-5'], status: 'scheduled' },
  { id: 'sch-15', eventId: 'ev-16', venueId: 'ven-4', day: 4, startTime: '09:30', endTime: '12:30', judgeIds: ['jdg-3', 'jdg-7'], status: 'scheduled' },
  { id: 'sch-16', eventId: 'ev-15', venueId: 'ven-3', day: 4, startTime: '10:30', endTime: '12:00', judgeIds: ['jdg-4'], status: 'scheduled' },
]

export const INITIAL_SCORES: ScoreEntry[] = [
  { id: 'scr-1', eventId: 'ev-1', registrationId: 'reg-1', collegeId: 'col-1', codeLetter: 'A01', judgeId: 'jdg-1', criteriaScores: { c1: 28, c2: 29, c3: 19, c4: 18 }, totalScore: 94, position: 1, grade: 'A', pointsAwarded: 20, remarks: 'Exceptional raga control and serene alap.', status: 'published', updatedAt: '2026-12-12 12:10' },
  { id: 'scr-2', eventId: 'ev-1', registrationId: 'reg-2', collegeId: 'col-2', codeLetter: 'B02', judgeId: 'jdg-1', criteriaScores: { c1: 26, c2: 27, c3: 18, c4: 17 }, totalScore: 88, position: 2, grade: 'A', pointsAwarded: 15, remarks: 'Strong taan clarity and resonant projection.', status: 'published', updatedAt: '2026-12-12 12:12' },
  { id: 'scr-3', eventId: 'ev-1', registrationId: 'reg-3', collegeId: 'col-3', codeLetter: 'C03', judgeId: 'jdg-1', criteriaScores: { c1: 24, c2: 25, c3: 17, c4: 16 }, totalScore: 82, position: 3, grade: 'A', pointsAwarded: 10, remarks: 'Graceful expression; minor pitch drift in upper octave.', status: 'published', updatedAt: '2026-12-12 12:14' },
  { id: 'scr-4', eventId: 'ev-1', registrationId: 'reg-4', collegeId: 'col-4', codeLetter: 'D04', judgeId: 'jdg-1', criteriaScores: { c1: 22, c2: 22, c3: 16, c4: 15 }, totalScore: 75, grade: 'B', pointsAwarded: 4, remarks: 'Commendable effort and disciplined tempo.', status: 'published', updatedAt: '2026-12-12 12:16' },
  { id: 'scr-5', eventId: 'ev-3', registrationId: 'reg-7', collegeId: 'col-1', codeLetter: 'L01', judgeId: 'jdg-3', criteriaScores: { c1: 32, c2: 33, c3: 27 }, totalScore: 92, position: 1, grade: 'A', pointsAwarded: 20, remarks: 'Striking metaphor and rhythmic precision.', status: 'published', updatedAt: '2026-12-12 13:45' },
  { id: 'scr-6', eventId: 'ev-3', registrationId: 'reg-8', collegeId: 'col-5', codeLetter: 'L02', judgeId: 'jdg-3', criteriaScores: { c1: 29, c2: 30, c3: 25 }, totalScore: 84, position: 2, grade: 'A', pointsAwarded: 15, remarks: 'Mature philosophical tone.', status: 'published', updatedAt: '2026-12-12 13:47' },
  { id: 'scr-7', eventId: 'ev-3', registrationId: 'reg-9', collegeId: 'col-6', codeLetter: 'L03', judgeId: 'jdg-3', criteriaScores: { c1: 26, c2: 27, c3: 23 }, totalScore: 76, position: 3, grade: 'B', pointsAwarded: 8, remarks: 'Evocative closing stanza.', status: 'published', updatedAt: '2026-12-12 13:50' },
  { id: 'scr-8', eventId: 'ev-7', registrationId: 'reg-10', collegeId: 'col-2', codeLetter: 'D21', judgeId: 'jdg-6', criteriaScores: { c1: 28, c2: 28, c3: 19, c4: 18 }, totalScore: 93, position: 1, grade: 'A', pointsAwarded: 20, remarks: 'Immaculate abhinaya and footwork.', status: 'published', updatedAt: '2026-12-12 18:20' },
  { id: 'scr-9', eventId: 'ev-7', registrationId: 'reg-11', collegeId: 'col-3', codeLetter: 'D22', judgeId: 'jdg-6', criteriaScores: { c1: 25, c2: 26, c3: 18, c4: 17 }, totalScore: 86, position: 2, grade: 'A', pointsAwarded: 15, remarks: 'Fluid transitions and expressive mudras.', status: 'published', updatedAt: '2026-12-12 18:22' },
  { id: 'scr-10', eventId: 'ev-9', registrationId: 'reg-12', collegeId: 'col-4', codeLetter: 'V01', judgeId: 'jdg-7', criteriaScores: { c1: 38, c2: 33, c3: 23 }, totalScore: 94, position: 1, grade: 'A', pointsAwarded: 20, remarks: 'Masterful Thuluth composition.', status: 'published', updatedAt: '2026-12-12 14:15' },
  { id: 'scr-11', eventId: 'ev-9', registrationId: 'reg-13', collegeId: 'col-5', codeLetter: 'V02', judgeId: 'jdg-7', criteriaScores: { c1: 34, c2: 30, c3: 21 }, totalScore: 85, position: 2, grade: 'A', pointsAwarded: 15, remarks: 'Bold contemporary Diwani geometry.', status: 'published', updatedAt: '2026-12-12 14:18' },
]

export const INITIAL_RESULT_VERSIONS: ResultVersion[] = [
  {
    id: 'rv-1',
    eventId: 'ev-1',
    versionNumber: 1,
    source: 'judge_submission',
    changedBy: 'Ustad Farhan Nizami',
    reason: 'Initial locked judge evaluation',
    timestamp: '2026-12-12 12:15',
    summary: 'Published 4 entries; A01 (94), B02 (88), C03 (82), D04 (75)',
    snapshotScores: INITIAL_SCORES.filter((s) => s.eventId === 'ev-1'),
    pointsImpact: 'Al-Qalam +20, Darul Hikma +15, Crescent Valley +10, Noorul Huda +4',
  },
  {
    id: 'rv-2',
    eventId: 'ev-3',
    versionNumber: 1,
    source: 'ai_scanner_import',
    changedBy: 'Super Admin (Demo)',
    reason: 'Verified AI Result Sheet Scan #IM-04',
    timestamp: '2026-12-12 13:52',
    summary: 'Imported 3 poetry scores from stamped sheet',
    snapshotScores: INITIAL_SCORES.filter((s) => s.eventId === 'ev-3'),
    pointsImpact: 'Al-Qalam +20, Marwah Arts +15, Sahyadri +8',
  },
]

export const INITIAL_PENALTIES: Penalty[] = [
  {
    id: 'pen-1',
    collegeId: 'col-2',
    eventId: 'ev-2',
    points: 10,
    reason: 'Late Stage Reporting (18 mins past final call)',
    notes: 'Ensemble reported after grace period on Day 1 soundcheck.',
    incidentDate: '2026-12-12',
    officerName: 'Controller Imtiaz Ali',
    officerRole: 'Chief Stage Controller',
    status: 'active',
  },
  {
    id: 'pen-2',
    collegeId: 'col-5',
    points: 5,
    reason: 'Unregistered Accompanist on Stage',
    notes: 'Resolved with warning and 5-point deduction.',
    incidentDate: '2026-12-12',
    officerName: 'Controller Imtiaz Ali',
    officerRole: 'Chief Stage Controller',
    status: 'active',
  },
  {
    id: 'pen-3',
    collegeId: 'col-9',
    points: 15,
    reason: 'Props Damage in Green Room',
    notes: 'Reported by Hospitality & Stage Committee.',
    incidentDate: '2026-12-11',
    officerName: 'Dr. Sajid Mahmood',
    officerRole: 'Discipline Chair',
    status: 'active',
  },
]

export const INITIAL_APPEALS: Appeal[] = [
  {
    id: 'apl-1',
    collegeId: 'col-3',
    eventId: 'ev-1',
    title: 'Audio Feedback Interference During Classical Vocal',
    description: 'Requesting review of stage monitor disturbance during participant C03 performance at 10:42 AM.',
    documentName: 'stage_log_appeal_c03.pdf',
    status: 'under_review',
    submittedAt: '2026-12-12 13:10',
  },
  {
    id: 'apl-2',
    collegeId: 'col-5',
    eventId: 'ev-9',
    title: 'Calligraphy Paper Stamp Verification',
    description: 'Clarifying ink smudge on corner border occurred during collection.',
    documentName: 'studio_receipt_v02.pdf',
    status: 'approved',
    adminDecision: 'Verified by studio coordinator; no penalty applied.',
    submittedAt: '2026-12-12 15:00',
  },
]

export const INITIAL_REPLACEMENTS: ReplacementRequest[] = [
  {
    id: 'rep-1',
    collegeId: 'col-1',
    eventId: 'ev-5',
    registrationId: 'reg-14',
    previousParticipantId: 'part-37',
    newParticipantId: 'part-49',
    reason: 'Medical leave — fever certificate attached by college leader.',
    status: 'pending',
    submittedAt: '2026-12-12 18:05',
  },
]

export const INITIAL_COMMITTEES: Committee[] = [
  { id: 'com-1', name: 'Stage', leadName: 'Arjun Menon', memberCount: 24, shift: '08:00 - 20:00', description: 'Stage calls, green room flow, and mic/light cues.' },
  { id: 'com-2', name: 'Registration', leadName: 'Shabnam K.', memberCount: 16, shift: '07:30 - 17:00', description: 'Chest number issuance, bonafide checks, and replacements.' },
  { id: 'com-3', name: 'Reception', leadName: 'Faisal V.', memberCount: 14, shift: '07:00 - 18:00', description: 'College contingent arrival, helpdesk, and VIP welcoming.' },
  { id: 'com-4', name: 'Food', leadName: 'Rashid P.', memberCount: 20, shift: '06:30 - 21:00', description: 'Participant dining coupons, hydration stations, and judge hospitality.' },
  { id: 'com-5', name: 'Discipline', leadName: 'Dr. Sajid M.', memberCount: 18, shift: '08:00 - 22:00', description: 'Campus decorum, backstage access, and incident logging.' },
  { id: 'com-6', name: 'Media', leadName: 'Nihaara S.', memberCount: 15, shift: '08:30 - 21:00', description: 'Photography, reels, press notes, and live stage feeds.' },
  { id: 'com-7', name: 'Hospitality', leadName: 'Sameera T.', memberCount: 12, shift: '07:00 - 20:00', description: 'Accommodation coordination for visiting 50 colleges.' },
  { id: 'com-8', name: 'Certificates', leadName: 'Vineeth R.', memberCount: 10, shift: '09:00 - 19:00', description: 'Winner & participation certificate printing and verification.' },
]

export const INITIAL_TASKS: TaskItem[] = [
  { id: 'tsk-1', title: 'Complete soundcheck for Sufi Ensemble Q11-Q15', committeeId: 'com-1', assignee: 'Arjun Menon', priority: 'urgent', status: 'in_progress', deadline: 'Today 13:30', commentsCount: 4 },
  { id: 'tsk-2', title: 'Verify 12 pending bonafide letters at Desk B', committeeId: 'com-2', assignee: 'Shabnam K.', priority: 'high', status: 'todo', deadline: 'Today 14:00', commentsCount: 2 },
  { id: 'tsk-3', title: 'Upload Day 1 Classical Vocal gallery album', committeeId: 'com-6', assignee: 'Nihaara S.', priority: 'medium', status: 'done', deadline: 'Today 12:00', commentsCount: 5 },
  { id: 'tsk-4', title: 'Distribute hydration packs to Atelier Studio', committeeId: 'com-4', assignee: 'Rashid P.', priority: 'medium', status: 'done', deadline: 'Today 10:30', commentsCount: 1 },
  { id: 'tsk-5', title: 'Prepare Day 2 Winner Certificate templates', committeeId: 'com-8', assignee: 'Vineeth R.', priority: 'high', status: 'todo', deadline: 'Tomorrow 09:00', commentsCount: 3 },
  { id: 'tsk-6', title: 'Escort visiting judges to Auditorium Al-Qalam', committeeId: 'com-3', assignee: 'Faisal V.', priority: 'high', status: 'in_progress', deadline: 'Today 13:15', commentsCount: 2 },
]

export const INITIAL_ALBUMS: MediaAlbum[] = [
  {
    id: 'alb-1',
    title: 'Inaugural Twilight & Lantern Procession',
    category: 'cultural',
    date: 'Dec 11, 2026',
    coverTone: '#21443B',
    itemCount: 6,
    status: 'published',
    photos: [
      { id: 'ph-1', title: 'Opening Lamp Lighting', caption: '50 college banners converge at Amphitheatre Noor.', photographer: 'Nihaara S.', aspect: 'landscape', palette: ['#21443B', '#D3AE72'] },
      { id: 'ph-2', title: 'Brass & Duff Procession', caption: 'Traditional percussion opens the four-day festival.', photographer: 'Zaid K.', aspect: 'portrait', palette: ['#101C19', '#AD6246'] },
      { id: 'ph-3', title: 'Festival Flag Hoisting', caption: 'University cultural crest raised at dawn.', photographer: 'Nihaara S.', aspect: 'square', palette: ['#2B4C59', '#D3AE72'] },
    ],
  },
  {
    id: 'alb-2',
    title: 'Classical Vocal & Abhinaya Moments',
    category: 'music',
    eventId: 'ev-1',
    date: 'Dec 12, 2026',
    coverTone: '#AD6246',
    itemCount: 8,
    status: 'published',
    photos: [
      { id: 'ph-4', title: 'Raga Bhairavi Under Amber Spots', caption: 'Chest TH-101 during the Classical Vocal finale.', photographer: 'Roshni G.', aspect: 'portrait', palette: ['#AD6246', '#101C19'] },
      { id: 'ph-5', title: 'Bharatanatyam Mudra Study', caption: 'Close-up of classical expression on Main Stage.', photographer: 'Zaid K.', aspect: 'landscape', palette: ['#21443B', '#F3EFE5'] },
      { id: 'ph-6', title: 'Tanpura Tuning Backstage', caption: 'Quiet preparation in Green Room A.', photographer: 'Nihaara S.', aspect: 'square', palette: ['#162622', '#D3AE72'] },
    ],
  },
  {
    id: 'alb-3',
    title: 'Ink, Reed Qalam & Atelier Craft',
    category: 'visual_arts',
    eventId: 'ev-9',
    date: 'Dec 12, 2026',
    coverTone: '#1C312B',
    itemCount: 5,
    status: 'published',
    photos: [
      { id: 'ph-7', title: 'Thuluth Strokes on Cotton Paper', caption: 'Winning calligraphy composition V01.', photographer: 'Nihaara S.', aspect: 'landscape', palette: ['#1C312B', '#D3AE72'] },
      { id: 'ph-8', title: 'Studio Silence', caption: 'Two hours of unbroken focus at the Fine Arts Pavilion.', photographer: 'Zaid K.', aspect: 'portrait', palette: ['#2E473B', '#AD6246'] },
    ],
  },
]

export const INITIAL_NEWS: NewsUpdate[] = [
  {
    id: 'nws-1',
    title: 'Al-Qalam Leads Day 1 Standings After Classical & Poetry Sweeps',
    category: 'Highlight',
    date: 'Dec 12, 2026',
    author: 'THANAFUS Editorial Desk',
    summary: 'With gold finishes in Classical Vocal and Malayalam Poetry, Al-Qalam opens a 12-point lead over Darul Hikma.',
    content: 'Day 1 concluded with electrifying performances across Amphitheatre Noor and Seminar Hall Diwan. Al-Qalam College secured top podium finishes in MUS-101 and LIT-201, while Darul Hikma and Crescent Valley followed closely in Dance and Calligraphy.',
    featured: true,
    status: 'published',
  },
  {
    id: 'nws-2',
    title: 'Stage Call Protocol: Digital QR Check-In Mandatory 30 Mins Prior',
    category: 'Notice',
    date: 'Dec 12, 2026',
    author: 'Registration & Stage Committee',
    summary: 'All contingents must scan participant chest QR badges at Green Room desks before stage entry.',
    content: 'To eliminate stage delays across 50 participating colleges, coordinators are enforcing QR check-in 30 minutes before each scheduled slot. Replacement requests must be submitted at least 2 hours prior.',
    status: 'published',
  },
  {
    id: 'nws-3',
    title: '60-Second Micro-Cinema Screening Tonight at Innovation Annex',
    category: 'Press Release',
    date: 'Dec 12, 2026',
    author: 'Media & Film Guild',
    summary: '18 campus film crews will premiere their one-minute festival shorts before the jury.',
    content: 'Shot entirely within the festival grounds over the past 24 hours, the Micro-Cinema Challenge showcases young directors experimenting with sound, light, and documentary realism.',
    status: 'published',
  },
]

export const INITIAL_CERTIFICATES: CertificateRecord[] = [
  { id: 'crt-1', verificationCode: 'THF-2026-W-001', type: 'winner', recipientName: 'Aarav Kareem', collegeName: 'Al-Qalam College of Arts & Letters', eventTitle: 'Classical Vocal Solo', positionOrRole: 'First Place • Grade A', issuedDate: '2026-12-12' },
  { id: 'crt-2', verificationCode: 'THF-2026-W-002', type: 'winner', recipientName: 'Zainab Nair', collegeName: 'Darul Hikma Institute of Humanities', eventTitle: 'Classical Vocal Solo', positionOrRole: 'Second Place • Grade A', issuedDate: '2026-12-12' },
  { id: 'crt-3', verificationCode: 'THF-2026-P-014', type: 'participation', recipientName: 'Fathima Rahman', collegeName: 'Noorul Huda Fine Arts College', eventTitle: 'Classical Vocal Solo', positionOrRole: 'Participant • Grade B', issuedDate: '2026-12-12' },
  { id: 'crt-4', verificationCode: 'THF-2026-V-008', type: 'volunteer', recipientName: 'Arjun Menon', collegeName: 'University Organizing Committee', eventTitle: 'Stage Management', positionOrRole: 'Committee Lead', issuedDate: '2026-12-12' },
]

export const INITIAL_AUDIT_LOGS: AuditLog[] = [
  { id: 'aud-1', actor: 'Super Admin (Demo)', role: 'super_admin', action: 'PUBLISHED_RESULTS', target: 'MUS-101 Classical Vocal Solo', timestamp: '2026-12-12 12:18', severity: 'info' },
  { id: 'aud-2', actor: 'Controller Imtiaz Ali', role: 'super_admin', action: 'APPLIED_PENALTY', target: 'Darul Hikma (-10 pts)', timestamp: '2026-12-12 14:05', severity: 'warning' },
  { id: 'aud-3', actor: 'Ustad Farhan Nizami', role: 'judge', action: 'LOCKED_SCORES', target: 'MUS-101 (4 entries)', timestamp: '2026-12-12 12:15', severity: 'info' },
  { id: 'aud-4', actor: 'Zaid K. (Al-Qalam)', role: 'college_leader', action: 'REQUESTED_REPLACEMENT', target: 'THE-301 Drama Ensemble', timestamp: '2026-12-12 18:05', severity: 'info' },
]

export const INITIAL_ANNOUNCEMENTS: Announcement[] = [
  { id: 'ann-1', title: 'Day 2 Afternoon Stage Shift', message: 'Sufi & Qawwali Ensemble soundcheck begins at 13:45 at Amphitheatre Noor.', audience: 'all', createdAt: '12:30 PM', urgent: true },
  { id: 'ann-2', title: 'Judges Briefing at Lounge', message: 'Afternoon literature and theatre judges please collect sealed code sheets by 13:15.', audience: 'judges', createdAt: '12:05 PM' },
]

export const DEMO_RESOURCES = [
  { id: 'res-1', title: 'THANAFUS 2026 Official Rulebook (Demo Edition)', category: 'Rules & Bylaws', format: 'PDF (Simulated)', size: '2.4 MB', updated: 'Dec 01, 2026' },
  { id: 'res-2', title: 'Master 4-Day Stage & Studio Schedule', category: 'Timetable', format: 'CSV / PDF Preview', size: '1.1 MB', updated: 'Dec 10, 2026' },
  { id: 'res-3', title: 'Participant Bulk Upload Template', category: 'College Leaders', format: 'CSV (Working)', size: '18 KB', updated: 'Dec 05, 2026' },
  { id: 'res-4', title: 'Bonafide & Principal Authorization Form', category: 'Verification', format: 'PDF (Simulated)', size: '420 KB', updated: 'Nov 28, 2026' },
]

export const DEMO_FAQS = [
  { q: 'Is this THANAFUS platform connected to a live university database?', a: 'No. This is Phase 01 — a standalone interactive frontend UI/UX demonstration using fictional data for 50 colleges. All changes are stored locally in your browser and can be reset anytime.' },
  { q: 'How does Anonymous Judging work in the demo?', a: 'When a judge opens an event with Anonymous Judging enabled, participant names, college names, logos, and identity documents are hidden. Only anonymous code letters (A01, B02, C03) are displayed.' },
  { q: 'Can I test workflows across multiple roles?', a: 'Yes! Visit the Demo Role Switcher (/login or /demo) or use the top-bar role switcher inside any dashboard to jump between Super Admin, College Leader, Judge, Media Team, Coordinator, and Participant.' },
  { q: 'How do leaderboard points update?', a: 'When you submit and publish scores in the Judge/Admin panels—or add/revoke a college penalty—the shared Zustand store recalculates college earned points, deductions, total points, and public leaderboard rankings immediately.' },
]
