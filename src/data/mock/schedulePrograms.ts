import type { EventItem, FestProgram, ProgramCategoryGroup, ProgramType } from '@/types'
import { INITIAL_COLLEGES } from './colleges'
import { INITIAL_EVENTS } from './events'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'
import { circularTimePatch } from '@/data/circularEventTimes'

const groupFor = (event: EventItem): ProgramCategoryGroup => {
  const age = event.ageCategories[0]
  if (age === 'senior') return 'Seniors'
  if (age === 'junior' || age === 'sub_junior' || age === 'kids') return 'Juniors'
  return 'General'
}

const typeFor = (event: EventItem): ProgramType => {
  if (event.participationType === 'group') return 'Group'
  if (event.participationType === 'general') return 'Gateway'
  return 'Individual'
}

/** A long item runs across two slots; everything else fits in one. */
const slotsFor = (event: EventItem): number => (event.durationMinutes >= 60 ? 2 : 1)

const PROGRAM_COUNT: Record<string, number> = {
  [GATEWAYS[0]]: 28,
  [GATEWAYS[1]]: 14,
  [GATEWAYS[2]]: 12,
}

const buildPrograms = (): FestProgram[] => {
  const programs: FestProgram[] = []
  GATEWAYS.forEach((gateway, gatewayIndex) => {
    const colleges = INITIAL_COLLEGES.filter((college) => college.district === gateway)
    if (colleges.length === 0) return
    const count = Math.min(PROGRAM_COUNT[gateway] ?? 12, INITIAL_EVENTS.length)
    const tag = gatewayShort(gateway).replace(/\s+/g, '').toLowerCase()
    for (let i = 0; i < count; i += 1) {
      const event = INITIAL_EVENTS[(gatewayIndex * 7 + i) % INITIAL_EVENTS.length]
      const college = colleges[i % colleges.length]
      programs.push({
        id: `prog-${tag}-${event.id}-${college.code}`,
        title: event.title,
        eventId: event.id,
        // One contestant's time from the circular; a group item carries its own length.
        minutesPerContestant: circularTimePatch(event.id)?.minutesPerContestant ?? event.durationMinutes,
        fixedMinutes: circularTimePatch(event.id)?.fixedMinutes,
        // The event decides whether this runs as a group; the category never does.
        groupProgram: event.participationType === 'group',
        gateway,
        categoryGroup: groupFor(event),
        type: typeFor(event),
        collegeName: college.shortName,
        collegeId: college.id,
        // Students are reused inside a college, the way a real entry list works.
        registeredParticipants: [1, 2].map((n) => `stu-${college.code}-${((i + n) % 4) + 1}`),
        durationSlots: slotsFor(event),
        placement: null,
        pinnedSlot: null,
        isLocked: false,
        status: 'Draft',
      })
    }
  })
  return programs
}

/**
 * Programs the manager opens with: 28 for Gateway 1 (13 colleges), 14 for Gateway 2
 * and 12 for Gateway 3, all Draft and unplaced so "Auto-Schedule Day" has real work
 * to do. Nothing here is visible on the public page until it is published.
 */
export const INITIAL_PROGRAMS: FestProgram[] = buildPrograms()

/** Minutes the standard list gives a program, so an edited copy can be spotted. */
const seedMinutesFor = (gateway: string, eventId?: string): number | undefined =>
  eventId
    ? INITIAL_PROGRAMS.find((program) => program.gateway === gateway && program.eventId === eventId)
        ?.minutesPerContestant
    : undefined

/**
 * One program per slot on the day. Two copies of the same program (the standard
 * list added twice, an import, a restore over an older list) collapse to one:
 * the copy that carries the most work wins, and an untouched copy never beats an
 * edited one. Programs that are genuinely different keep their own key.
 */
export const programDedupeKey = (program: FestProgram): string =>
  program.eventId
    ? `${program.gateway}|ev:${program.eventId}`
    : `${program.gateway}|t:${program.title.trim().toLowerCase()}|${program.collegeName}`

const programWork = (program: FestProgram): number => {
  let score = 0
  if (program.status === 'Published') score += 8
  if (program.placement) score += 4
  if (program.isLocked) score += 2
  if (program.pinnedSlot) score += 1
  const seedMinutes = seedMinutesFor(program.gateway, program.eventId)
  if (seedMinutes !== undefined && program.minutesPerContestant !== seedMinutes) score += 1
  return score
}

/** Keep one copy of each program, dropping only the duplicates. */
export const dedupePrograms = (
  programs: FestProgram[],
): { programs: FestProgram[]; removed: number } => {
  const best = new Map<string, number>()
  programs.forEach((program, index) => {
    const key = programDedupeKey(program)
    const current = best.get(key)
    if (current === undefined) {
      best.set(key, index)
      return
    }
    if (programWork(program) > programWork(programs[current])) best.set(key, index)
  })
  const keep = new Set(best.values())
  const kept = programs
    .filter((_, index) => keep.has(index))
    // A duplicate copy often carries a different college from the standard list.
    // The college a program belongs to is not something he edits, so the copy that
    // survives keeps its own edits and the college the list gives that program.
    .map((program) => {
      if (!program.eventId) return program
      const seed = INITIAL_PROGRAMS.find(
        (each) => each.gateway === program.gateway && each.eventId === program.eventId,
      )
      if (!seed || seed.collegeName === program.collegeName) return program
      return { ...program, collegeName: seed.collegeName, collegeId: seed.collegeId }
    })
  return { programs: kept, removed: programs.length - kept.length }
}

/** What a program is on its own day: the item it carries. Two rows with the same
 *  identity on the same gateway are the same program; across days they are not. */
export const programIdentity = (program: FestProgram): string =>
  program.eventId ? `ev:${program.eventId}` : `t:${program.title.trim().toLowerCase()}|${program.collegeName}`

/**
 * Every gateway day carries the fest's whole item list. A day that is missing an
 * item another day has gets it added, Draft and unplaced, so the three days never
 * drift apart. Nothing already on a day is changed or removed.
 */
export const balanceGatewayPrograms = (
  programs: FestProgram[],
  gateways: readonly string[],
): { programs: FestProgram[]; added: number } => {
  const items = new Map<string, FestProgram>()
  for (const program of programs) {
    const identity = programIdentity(program)
    if (!items.has(identity)) items.set(identity, program)
  }
  const additions: FestProgram[] = []
  for (const gateway of gateways) {
    const onDay = new Set(
      programs.filter((program) => program.gateway === gateway).map(programIdentity),
    )
    for (const [identity, source] of items) {
      if (onDay.has(identity)) continue
      additions.push({
        ...source,
        id: `prog-${gateway.replace(/\W+/g, '').toLowerCase()}-${source.eventId ?? 'item'}-${additions.length}`,
        gateway,
        placement: null,
        pinnedSlot: null,
        isLocked: false,
        status: 'Draft',
        sequence: undefined,
      })
    }
  }
  if (additions.length === 0) return { programs, added: 0 }
  return { programs: [...programs, ...additions], added: additions.length }
}
