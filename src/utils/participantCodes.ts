import type { College, Participant, Registration } from '@/types'
import { collegeGateway, gatewayOrder } from '@/utils/gateways'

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

/** Shown for a student whose college is not in the college list at all. */
const NO_COLLEGE = '(college not in the list)'

/** Colleges in code order, so a gateway is numbered college by college. */
const collegeOrderMap = (colleges: College[]): Map<string, number> => {
  const order = new Map<string, number>()
  ;[...colleges]
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' }))
    .forEach((college, index) => order.set(college.id, index))
  return order
}

/** One gateway's slice of a renumber run: the letters it took and the colleges they cover. */
export interface GatewayCodeBlock {
  gateway: string
  from: string
  to: string
  count: number
  firstCollege: string
  lastCollege: string
  /** Students here whose letter changes because they already held a different one. */
  replaced: number
}

export interface CodeLetterRenumber {
  entries: CodeLetterPlanEntry[]
  blocks: GatewayCodeBlock[]
  total: number
  /** Students who already hold a letter, which the run clears before handing out new ones. */
  existing: number
  /** Students whose old letter differs from the one the plan gives them. */
  replaced: number
}

/**
 * The whole fest renumbered in one run: Gateway 1 first from HFZ001, Gateway 2 carrying on
 * from where Gateway 1 ended, Gateway 3 after that. Inside a gateway the colleges go by
 * code and the students by chest number. Every student is planned, so an old letter (say
 * T11) is replaced rather than kept, and the series has no gaps and no repeats anywhere.
 */
export const buildCodeLetterRenumber = (
  participants: Participant[],
  colleges: College[],
): CodeLetterRenumber => {
  const collegeOrder = collegeOrderMap(colleges)
  const collegeById = new Map(colleges.map((college) => [college.id, college]))
  const gatewayOf = (person: Participant): string => {
    const college = collegeById.get(person.collegeId)
    return college ? collegeGateway(college) : NO_COLLEGE
  }
  const collegeLabelOf = (collegeId: string): string => {
    const college = collegeById.get(collegeId)
    return college ? `${college.code} ${college.name}` : collegeId
  }

  const sorted = [...participants].sort((a, b) => {
    const gatewayA = gatewayOf(a)
    const gatewayB = gatewayOf(b)
    const orderA = gatewayOrder(gatewayA)
    const orderB = gatewayOrder(gatewayB)
    if (orderA !== orderB) return orderA - orderB
    if (gatewayA !== gatewayB) return gatewayA.localeCompare(gatewayB, undefined, { sensitivity: 'base' })
    const collegeA = collegeOrder.get(a.collegeId) ?? Number.MAX_SAFE_INTEGER
    const collegeB = collegeOrder.get(b.collegeId) ?? Number.MAX_SAFE_INTEGER
    if (collegeA !== collegeB) return collegeA - collegeB
    const chest = (a.chestNumber || '').localeCompare(b.chestNumber || '', undefined, {
      numeric: true,
      sensitivity: 'base',
    })
    if (chest !== 0) return chest
    return (a.fullName || '').localeCompare(b.fullName || '', undefined, { sensitivity: 'base' })
  })

  const entries: CodeLetterPlanEntry[] = sorted.map((person, index) => ({
    participantId: person.id,
    collegeId: person.collegeId,
    oldLetter: (person.codeLetter ?? '').trim().toUpperCase(),
    newLetter: `HFZ${String(index + 1).padStart(3, '0')}`,
  }))

  const blocks: GatewayCodeBlock[] = []
  entries.forEach((entry, index) => {
    const gateway = gatewayOf(sorted[index])
    const college = collegeLabelOf(entry.collegeId)
    const replaced = entry.oldLetter && entry.oldLetter !== entry.newLetter ? 1 : 0
    const last = blocks[blocks.length - 1]
    if (last && last.gateway === gateway) {
      last.to = entry.newLetter
      last.count += 1
      last.lastCollege = college
      last.replaced += replaced
      return
    }
    blocks.push({
      gateway,
      from: entry.newLetter,
      to: entry.newLetter,
      count: 1,
      firstCollege: college,
      lastCollege: college,
      replaced,
    })
  })

  return {
    entries,
    blocks,
    total: entries.length,
    existing: entries.filter((entry) => entry.oldLetter !== '').length,
    replaced: entries.filter((entry) => entry.oldLetter && entry.oldLetter !== entry.newLetter).length,
  }
}

/**
 * The order a series is handed out in: gateway first, then college code, then chest
 * number, then name. The whole-fest run and the one-gateway run share it, so the two
 * buttons can never disagree about which student comes first.
 */
const sortForNumbering = (participants: Participant[], colleges: College[]): Participant[] => {
  const collegeOrder = collegeOrderMap(colleges)
  const collegeById = new Map(colleges.map((college) => [college.id, college]))
  const gatewayOf = (person: Participant): string => {
    const college = collegeById.get(person.collegeId)
    return college ? collegeGateway(college) : NO_COLLEGE
  }

  return [...participants].sort((a, b) => {
    const gatewayA = gatewayOf(a)
    const gatewayB = gatewayOf(b)
    const orderA = gatewayOrder(gatewayA)
    const orderB = gatewayOrder(gatewayB)
    if (orderA !== orderB) return orderA - orderB
    if (gatewayA !== gatewayB) return gatewayA.localeCompare(gatewayB, undefined, { sensitivity: 'base' })
    const collegeA = collegeOrder.get(a.collegeId) ?? Number.MAX_SAFE_INTEGER
    const collegeB = collegeOrder.get(b.collegeId) ?? Number.MAX_SAFE_INTEGER
    if (collegeA !== collegeB) return collegeA - collegeB
    const chest = (a.chestNumber || '').localeCompare(b.chestNumber || '', undefined, {
      numeric: true,
      sensitivity: 'base',
    })
    if (chest !== 0) return chest
    return (a.fullName || '').localeCompare(b.fullName || '', undefined, { sensitivity: 'base' })
  })
}

/** The highest number any student holds, or 0 when nobody holds one yet. */
export const highestCodeNumberInUse = (participants: Participant[]): number =>
  participants.reduce((highest, person) => {
    const match = /^HFZ(\d+)$/i.exec((person.codeLetter ?? '').trim())
    return match ? Math.max(highest, Number(match[1])) : highest
  }, 0)

export interface GatewayRenumber extends CodeLetterRenumber {
  /** The gateway this run covers. */
  gateway: string
  /** The highest number in use anywhere when the plan was built. */
  highestInUse: number
  /** The first and last number this run hands out; '' when there is nobody to number. */
  firstNumber: string
  lastNumber: string
  /** Students in this gateway who get a number for the first time. */
  firstTime: number
}

/**
 * One gateway's students, numbered on their own, starting after every number already
 * in use anywhere.
 *
 * Gateway 1's codes are printed on ID cards and tabulation sheets, so no run may ever
 * move them. A run for Gateway 2 or Gateway 3 therefore reads the whole fest only to
 * find the highest number in use, then hands out fresh numbers to its own gateway's
 * students, college by college and chest number by chest number. Pressing Gateway 2 and
 * later Gateway 3 gives each a clean run, and a new number can never collide with one
 * that is already held.
 */
export const buildGatewayCodeLetterRenumber = (
  participants: Participant[],
  colleges: College[],
  gateway: string,
): GatewayRenumber => {
  const collegeById = new Map(colleges.map((college) => [college.id, college]))
  const gatewayOf = (person: Participant): string => {
    const college = collegeById.get(person.collegeId)
    return college ? collegeGateway(college) : NO_COLLEGE
  }

  const highestInUse = highestCodeNumberInUse(participants)
  const sorted = sortForNumbering(
    participants.filter((person) => gatewayOf(person) === gateway),
    colleges,
  )

  const entries: CodeLetterPlanEntry[] = sorted.map((person, index) => ({
    participantId: person.id,
    collegeId: person.collegeId,
    oldLetter: (person.codeLetter ?? '').trim().toUpperCase(),
    newLetter: `HFZ${String(highestInUse + index + 1).padStart(3, '0')}`,
  }))

  const blocks: GatewayCodeBlock[] = []
  entries.forEach((entry) => {
    const college = collegeById.get(entry.collegeId)
    const collegeLabel = college ? `${college.code} ${college.name}` : entry.collegeId
    const replaced = entry.oldLetter && entry.oldLetter !== entry.newLetter ? 1 : 0
    const last = blocks[blocks.length - 1]
    if (last) {
      last.to = entry.newLetter
      last.count += 1
      last.lastCollege = collegeLabel
      last.replaced += replaced
      return
    }
    blocks.push({
      gateway,
      from: entry.newLetter,
      to: entry.newLetter,
      count: 1,
      firstCollege: collegeLabel,
      lastCollege: collegeLabel,
      replaced,
    })
  })

  return {
    entries,
    blocks,
    total: entries.length,
    existing: entries.filter((entry) => entry.oldLetter !== '').length,
    replaced: entries.filter((entry) => entry.oldLetter && entry.oldLetter !== entry.newLetter).length,
    firstTime: entries.filter((entry) => entry.oldLetter === '').length,
    gateway,
    highestInUse,
    firstNumber: entries[0]?.newLetter ?? '',
    lastNumber: entries[entries.length - 1]?.newLetter ?? '',
  }
}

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

/**
 * The chest number as it should print. Some rosters still carry the old system's
 * "TH " prefix in front of the number (a handful of students from before the
 * re-entry); the number itself is the current one, so the prefix is dropped and
 * the paper matches the plain numbers everywhere else. Anything else is left
 * exactly as the roster has it.
 */
export const printedChestNumber = (chestNumber?: string): string => {
  const value = String(chestNumber ?? '').trim()
  const legacy = /^TH\s*(\d+)$/i.exec(value)
  return legacy ? legacy[1] : value
}

/**
 * What the CHEST NUMBER column of the printed forms carries.
 *
 * The desk asked for the code letter we assigned (HFZ001 and so on) on the paper,
 * while the database keeps each college's own chest number untouched: this is a
 * print-only swap. A student with no code letter still prints their chest number,
 * so no row is ever left without an identity.
 */
export const printedChestFor = (person?: {
  chestNumber?: string
  codeLetter?: string
}): string => {
  const code = codeText(person?.codeLetter)
  return code || printedChestNumber(person?.chestNumber)
}

/**
 * The student a sign-in is for.
 *
 * The desk prints the code letter on the ID card and on the forms (HFZ113), while the
 * roster keeps the college's own chest number (25956). A student may type either, so
 * both are matched here, and the college code they type must still be their own
 * college's: that is what stops one college's student opening another college's card.
 */
export const participantForSignIn = (
  participants: Participant[],
  colleges: College[],
  identifier: string,
  collegeCode: string,
): Participant | undefined => {
  const typed = identifier.trim().toUpperCase()
  const typedCollege = collegeCode.trim().toUpperCase()
  if (!typed || !typedCollege) return undefined
  const codeOfCollege = new Map(
    colleges.map((college) => [college.id, (college.code ?? '').trim().toUpperCase()]),
  )
  const chestOf = (person: Participant) => (person.chestNumber ?? '').trim().toUpperCase()
  const candidates = participants.filter(
    (person) =>
      codeOfCollege.get(person.collegeId) === typedCollege &&
      (chestOf(person) === typed || codeText(person.codeLetter).toUpperCase() === typed),
  )
  // A number that matches one student's chest number and another's code letter resolves
  // to the chest number: that is the one the desk has always used.
  return candidates.find((person) => chestOf(person) === typed) ?? candidates[0]
}
