import type { College, Participant, Registration } from '@/types'

/** Names are compared trimmed, with collapsed spaces and ignoring case. */
const normalizeName = (value: string): string => value.trim().replace(/\s+/g, ' ').toLowerCase()

/** One person is the same participant when the name and the college both match. */
export const participantKey = (name: string, collegeId: string): string =>
  `${normalizeName(name)}|${collegeId.trim().toLowerCase()}`

const primaryParticipantId = (reg: Pick<Registration, 'captainId' | 'participantIds'>): string | undefined =>
  reg.captainId ?? reg.participantIds[0]

/** The person an entry belongs to, or undefined when their roster record is gone. */
export const participantOfEntry = (
  reg: Pick<Registration, 'captainId' | 'participantIds'>,
  participants: Participant[],
): Participant | undefined => {
  const id = primaryParticipantId(reg)
  return id ? participants.find((p) => p.id === id) : undefined
}

/**
 * Codes belong to the person, not to the entry: a participant's first
 * registration makes a code, and every later entry by the same participant
 * reuses it. Returns the code already held by that person, if any.
 */
export const existingParticipantCode = (
  participantIds: string[],
  captainId: string | undefined,
  participants: Participant[],
  registrations: Registration[],
): string | null => {
  const primary = participants.find((p) => p.id === (captainId ?? participantIds[0]))
  if (!primary) return null
  const key = participantKey(primary.fullName, primary.collegeId)
  const match = registrations.find((reg) => {
    if (reg.status === 'rejected') return false
    const person = participantOfEntry(reg, participants)
    if (!person) return false
    return participantKey(person.fullName, person.collegeId) === key
  })
  const code = match?.codeLetter?.trim()
  return code ? code : null
}

const submittedTime = (reg: Registration, fallbackIndex: number): number => {
  const parsed = Date.parse(reg.submittedAt)
  // Registrations are stored newest first, so an unparseable date falls back to position.
  return Number.isNaN(parsed) ? -fallbackIndex : parsed
}

/**
 * Give every entry the code of its participant's earliest entry, so a person who
 * registered twice carries one code. Existing codes are never regenerated.
 */
export const normalizeParticipantCodes = (
  registrations: Registration[],
  participants: Participant[],
): Registration[] => {
  const oldestFirst = [...registrations].sort(
    (a, b) => submittedTime(a, registrations.indexOf(a)) - submittedTime(b, registrations.indexOf(b)),
  )
  const codeByPerson = new Map<string, string>()
  const nextCode = new Map<string, string>()

  oldestFirst.forEach((reg) => {
    const person = participantOfEntry(reg, participants)
    const current = reg.codeLetter?.trim()
    if (!person) {
      if (current) nextCode.set(reg.id, current)
      return
    }
    const key = participantKey(person.fullName, person.collegeId)
    const established = codeByPerson.get(key)
    if (established) {
      nextCode.set(reg.id, established)
    } else if (current) {
      codeByPerson.set(key, current)
      nextCode.set(reg.id, current)
    }
  })

  let changed = false
  const normalized = registrations.map((reg) => {
    const code = nextCode.get(reg.id)
    if (!code || code === reg.codeLetter) return reg
    changed = true
    return { ...reg, codeLetter: code }
  })
  return changed ? normalized : registrations
}

export interface CodeLetterPlanEntry {
  participantId: string
  collegeId: string
  oldLetter: string
  newLetter: string
}

/**
 * One fest-wide series: HFZ001, HFZ002, HFZ003 ... handed out college by college, and
 * inside a college by chest number ascending, so the print sheets stay grouped and no
 * letter is ever used twice anywhere. This only plans; nothing is written until the admin
 * runs it.
 */
export const buildFestWideCodeLetterPlan = (
  participants: Participant[],
  colleges: College[],
): CodeLetterPlanEntry[] => {
  const collegeOrder = new Map<string, number>()
  ;[...colleges]
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' }))
    .forEach((college, index) => collegeOrder.set(college.id, index))

  const sorted = [...participants].sort((a, b) => {
    const orderA = collegeOrder.get(a.collegeId) ?? Number.MAX_SAFE_INTEGER
    const orderB = collegeOrder.get(b.collegeId) ?? Number.MAX_SAFE_INTEGER
    if (orderA !== orderB) return orderA - orderB
    const chest = (a.chestNumber || '').localeCompare(b.chestNumber || '', undefined, {
      numeric: true,
      sensitivity: 'base',
    })
    if (chest !== 0) return chest
    return (a.fullName || '').localeCompare(b.fullName || '', undefined, { sensitivity: 'base' })
  })

  return sorted.map((person, index) => ({
    participantId: person.id,
    collegeId: person.collegeId,
    oldLetter: (person.codeLetter ?? '').trim().toUpperCase(),
    newLetter: `HFZ${String(index + 1).padStart(3, '0')}`,
  }))
}

/** Printed wherever a code letter would appear but none has been assigned yet. */
export const NO_CODE_YET = 'No code yet'

/** The code letter itself, trimmed, or '' when the student has none yet. */
export const codeText = (letter?: string | null): string => (letter ?? '').trim()

/** 'Code HFZ012', or the placeholder while no code is assigned. */
export const codeLabel = (letter?: string | null): string => {
  const code = codeText(letter)
  return code ? `Code ${code}` : NO_CODE_YET
}

/** ' · Code HFZ012' when there is a code, '' when there is not — safe to append to a line. */
export const codeSuffix = (letter?: string | null): string => {
  const code = codeText(letter)
  return code ? ` · Code ${code}` : ''
}
