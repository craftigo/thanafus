import type { FestProgram, ProgramPlacement, SlotNumber } from '@/types'
import { GATEWAYS } from '@/utils/gateways'

/** One unit of a running order: half an hour of a slot. */
export const UNIT_MINUTES = 30

export interface SlotSetting {
  slot: SlotNumber
  label: string
  start: string
  end: string
}

/** A stage or arena the timetable can use, and the gateways that may book it. */
export interface VenueSetting {
  id: string
  name: string
  /** Empty means the venue is shared by every gateway. */
  gateways: string[]
}

/** Everything the admin can change about the schedule's frame. */
export interface ScheduleSettings {
  gatewayDates: Record<string, { dateLabel: string; isoDate: string }>
  slots: SlotSetting[]
  venues: VenueSetting[]
}

export const DEFAULT_SCHEDULE_SETTINGS: ScheduleSettings = {
  gatewayDates: {
    [GATEWAYS[0]]: { dateLabel: 'Dec 26', isoDate: '2026-12-26' },
    [GATEWAYS[1]]: { dateLabel: 'Jan 10', isoDate: '2027-01-10' },
    [GATEWAYS[2]]: { dateLabel: 'Jan 17', isoDate: '2027-01-17' },
  },
  slots: [
    { slot: 1, label: 'Slot 1 · Morning', start: '09:00', end: '12:00' },
    { slot: 2, label: 'Slot 2 · Afternoon', start: '13:00', end: '16:30' },
    { slot: 3, label: 'Slot 3 · Evening', start: '17:30', end: '21:00' },
  ],
  venues: [
    { id: 'ven-2', name: 'Gateway 1 — Azhiyur Arena', gateways: [GATEWAYS[0]] },
    { id: 'ven-3', name: 'Gateway 2 — Athinhal Arena', gateways: [GATEWAYS[1]] },
    { id: 'ven-4', name: 'Gateway 3 — Alakkode Arena', gateways: [GATEWAYS[2]] },
    { id: 'ven-1', name: 'Main Stage — Jamia Darussalam Nandi', gateways: [] },
  ],
}

export const minutesOf = (clock: string): number => {
  const [hours, minutes] = clock.split(':').map(Number)
  return (hours || 0) * 60 + (minutes || 0)
}

export const clockOf = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** "2026-12-26" -> "Dec 26", the label the tabs and cards show. */
export const dateLabelOf = (isoDate: string): string => {
  const [year, month, day] = isoDate.split('-').map(Number)
  if (!year || !month || !day) return isoDate
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${day} ${months[month - 1]}`
}

export const slotMeta = (settings: ScheduleSettings, slot: SlotNumber): SlotSetting =>
  settings.slots.find((each) => each.slot === slot) ?? settings.slots[0]

export const slotLabel = (settings: ScheduleSettings, slot: SlotNumber): string =>
  slotMeta(settings, slot)?.label ?? `Slot ${slot}`

export const slotWindow = (settings: ScheduleSettings, slot: SlotNumber): string => {
  const meta = slotMeta(settings, slot)
  return meta ? `${meta.start} – ${meta.end}` : ''
}

/** How many half-hour units a slot holds, from the times the admin set. */
export const slotCapacity = (settings: ScheduleSettings, slot: SlotNumber): number => {
  const meta = slotMeta(settings, slot)
  if (!meta) return 6
  return Math.max(1, Math.floor((minutesOf(meta.end) - minutesOf(meta.start)) / UNIT_MINUTES))
}

/** The venues a gateway may book: its own plus the shared ones. */
export const venueOptions = (settings: ScheduleSettings, gateway: string): VenueSetting[] =>
  settings.venues.filter(
    (venue) => venue.gateways.length === 0 || venue.gateways.includes(gateway),
  )

export const gatewayDay = (
  settings: ScheduleSettings,
  gateway: string,
): { dateLabel: string; isoDate: string } =>
  settings.gatewayDates[gateway] ?? { dateLabel: 'Day', isoDate: '' }

/** Where a gateway's day sits right now, from its date and the slot's window. */
export const slotPhase = (
  settings: ScheduleSettings,
  gateway: string,
  slot: SlotNumber,
  now: number = Date.now(),
): 'live' | 'upcoming' | 'past' => {
  const day = gatewayDay(settings, gateway)
  const meta = slotMeta(settings, slot)
  if (!day.isoDate || !meta) return 'upcoming'
  const start = new Date(`${day.isoDate}T${meta.start}:00+05:30`).getTime()
  const end = new Date(`${day.isoDate}T${meta.end}:00+05:30`).getTime()
  if (now < start) return 'upcoming'
  if (now > end) return 'past'
  return 'live'
}

/** General items first, then group items, then individual ones. */
const priorityOf = (program: FestProgram): number => {
  if (program.categoryGroup === 'General') return 0
  if (program.type === 'Group') return 1
  if (program.type === 'Individual') return 2
  return 3
}

/** The running order inside one venue-slot: the same order the scheduler fills. */
export const orderForDisplay = (programs: FestProgram[]): FestProgram[] =>
  [...programs].sort((a, b) => {
    const byPriority = priorityOf(a) - priorityOf(b)
    if (byPriority !== 0) return byPriority
    return a.title.localeCompare(b.title)
  })

/** How long a program runs, in minutes. */
export const programMinutes = (program: FestProgram): number =>
  program.durationMinutes && program.durationMinutes > 0
    ? program.durationMinutes
    : Math.max(1, program.durationSlots || 1) * UNIT_MINUTES

/** How many half-hour units a program takes up in a running order. */
export const programUnits = (program: FestProgram): number =>
  Math.max(1, Math.ceil(programMinutes(program) / UNIT_MINUTES))

/**
 * Start and end time of every program in one venue-slot. A program the admin gave
 * a start time keeps it; the rest run on in order from where the last one ended,
 * never before the slot opens.
 */
export const cellTimes = (
  programs: FestProgram[],
  slot: SlotNumber,
  settings: ScheduleSettings,
): Map<string, { start: string; end: string; position: number }> => {
  const meta = slotMeta(settings, slot)
  const opens = meta ? minutesOf(meta.start) : 9 * 60
  const ordered = [...programs].sort((a, b) => {
    const aStart = a.placement?.startTime ? minutesOf(a.placement.startTime) : Number.MAX_SAFE_INTEGER
    const bStart = b.placement?.startTime ? minutesOf(b.placement.startTime) : Number.MAX_SAFE_INTEGER
    if (aStart !== bStart) return aStart - bStart
    // Same start: the run order the admin set wins.
    const aSeq = a.sequence ?? Number.MAX_SAFE_INTEGER
    const bSeq = b.sequence ?? Number.MAX_SAFE_INTEGER
    if (aSeq !== bSeq) return aSeq - bSeq
    const byPriority = priorityOf(a) - priorityOf(b)
    if (byPriority !== 0) return byPriority
    return a.title.localeCompare(b.title)
  })
  let cursor = opens
  const times = new Map<string, { start: string; end: string; position: number }>()
  ordered.forEach((program, index) => {
    const fixed = program.placement?.startTime ? minutesOf(program.placement.startTime) : null
    const start = fixed !== null ? Math.max(fixed, opens) : Math.max(cursor, opens)
    const end = start + programMinutes(program)
    times.set(program.id, { start: clockOf(start), end: clockOf(end), position: index + 1 })
    cursor = Math.max(cursor, end)
  })
  return times
}

/** Resolved times for every placed program, whatever slot or venue it sits in. */
export const timesForPrograms = (
  programs: FestProgram[],
  settings: ScheduleSettings,
): Map<string, { start: string; end: string; position: number }> => {
  const cells = new Map<string, FestProgram[]>()
  for (const program of programs) {
    if (!program.placement) continue
    const key = `${program.placement.slot}|${program.placement.venueId}`
    cells.set(key, [...(cells.get(key) ?? []), program])
  }
  const all = new Map<string, { start: string; end: string; position: number }>()
  for (const [key, list] of cells) {
    const slot = Number(key.split('|')[0]) as SlotNumber
    for (const [id, value] of cellTimes(list, slot, settings)) all.set(id, value)
  }
  return all
}

/** Units already used in one venue-slot. */
export const cellLoad = (programs: FestProgram[]): number =>
  programs.reduce((total, program) => total + programUnits(program), 0)

export interface ProgramConflict {
  programId: string
  severity: 'clash' | 'warning'
  message: string
}

/**
 * Real clashes only: two programs on the same venue whose times overlap, or one
 * college with two programs at the same time. A pin that ended up in another slot
 * is a warning, not a clash.
 */
export function detectProgramConflicts(
  programs: FestProgram[],
  settings: ScheduleSettings,
  venueName: (id: string) => string = (id) => id,
): Map<string, ProgramConflict[]> {
  const found = new Map<string, ProgramConflict[]>()
  const add = (programId: string, severity: ProgramConflict['severity'], message: string) => {
    const list = found.get(programId) ?? []
    if (!list.some((conflict) => conflict.message === message)) {
      list.push({ programId, severity, message })
    }
    found.set(programId, list)
  }

  const placed = programs.filter((program) => program.placement !== null)
  const times = timesForPrograms(placed, settings)

  for (const program of placed) {
    if (program.pinnedSlot && program.placement && program.placement.slot !== program.pinnedSlot) {
      add(
        program.id,
        'warning',
        `Pinned to ${slotLabel(settings, program.pinnedSlot)} but sitting in ${slotLabel(settings, program.placement.slot)}`,
      )
    }
  }

  const overlaps = (a?: { start: string; end: string }, b?: { start: string; end: string }) => {
    if (!a || !b) return false
    return minutesOf(a.start) < minutesOf(b.end) && minutesOf(b.start) < minutesOf(a.end)
  }

  for (let i = 0; i < placed.length; i += 1) {
    for (let j = i + 1; j < placed.length; j += 1) {
      const a = placed[i]
      const b = placed[j]
      if (a.gateway !== b.gateway || !a.placement || !b.placement) continue
      const ta = times.get(a.id)
      const tb = times.get(b.id)
      if (!overlaps(ta, tb) || !ta || !tb) continue

      if (a.placement.venueId === b.placement.venueId) {
        const message = `${venueName(a.placement.venueId)} is double-booked ${ta.start}–${ta.end}`
        add(a.id, 'clash', message)
        add(b.id, 'clash', message)
      }
      if (a.collegeName === b.collegeName) {
        const message = `${a.collegeName} has two programs at ${ta.start}`
        add(a.id, 'clash', message)
        add(b.id, 'clash', message)
      }
    }
  }

  return found
}

export interface UnscheduledProgram {
  programId: string
  title: string
  collegeName: string
  reason: string
}

export interface AutoScheduleResult {
  programs: FestProgram[]
  placed: number
  keptLocked: number
  unscheduled: UnscheduledProgram[]
}

/**
 * Fill one gateway's day from the admin's own settings. Locked programs keep their
 * slot and venue; pinned ones only go to the slot the admin chose; everything else
 * takes the first slot and venue with room left that clashes on nothing.
 */
export function autoScheduleGateway(
  programs: FestProgram[],
  gateway: string,
  settings: ScheduleSettings,
): AutoScheduleResult {
  const inGateway = programs.filter((program) => program.gateway === gateway)
  const fixed = inGateway.filter((program) => program.isLocked && program.placement !== null)
  const movable = inGateway.filter((program) => !(program.isLocked && program.placement !== null))
  const venueIds = venueOptions(settings, gateway).map((venue) => venue.id)
  const slotNumbers = settings.slots.map((each) => each.slot)

  const venueLoad = new Map<string, number>()
  const collegeBusy = new Map<string, Set<SlotNumber>>()
  const peopleBusy = new Map<string, Set<SlotNumber>>()

  const mark = (program: FestProgram) => {
    if (!program.placement) return
    const key = `${program.placement.slot}|${program.placement.venueId}`
    venueLoad.set(key, (venueLoad.get(key) ?? 0) + programUnits(program))
    const collegeSlots = collegeBusy.get(program.collegeName) ?? new Set<SlotNumber>()
    collegeSlots.add(program.placement.slot)
    collegeBusy.set(program.collegeName, collegeSlots)
    for (const person of program.registeredParticipants) {
      const personSlots = peopleBusy.get(person) ?? new Set<SlotNumber>()
      personSlots.add(program.placement.slot)
      peopleBusy.set(person, personSlots)
    }
  }

  fixed.forEach(mark)

  const fits = (program: FestProgram, slot: SlotNumber, venueId: string): boolean => {
    const span = programUnits(program)
    if ((venueLoad.get(`${slot}|${venueId}`) ?? 0) + span > slotCapacity(settings, slot)) return false
    if (collegeBusy.get(program.collegeName)?.has(slot)) return false
    if (program.registeredParticipants.some((person) => peopleBusy.get(person)?.has(slot))) return false
    return true
  }

  const ordered = [...movable].sort((a, b) => {
    const byPriority = priorityOf(a) - priorityOf(b)
    if (byPriority !== 0) return byPriority
    const byLength = programUnits(b) - programUnits(a)
    if (byLength !== 0) return byLength
    return a.title.localeCompare(b.title)
  })

  const placements = new Map<string, ProgramPlacement | null>()
  const unscheduled: UnscheduledProgram[] = []

  const slotLoad = (slot: SlotNumber): number =>
    venueIds.reduce((total, venueId) => total + (venueLoad.get(`${slot}|${venueId}`) ?? 0), 0)

  for (const program of ordered) {
    // Spread the day: the emptiest slot first, and the earliest slot on a tie.
    const slotOrder: SlotNumber[] = program.pinnedSlot
      ? [program.pinnedSlot]
      : [...slotNumbers].sort((a, b) => slotLoad(a) - slotLoad(b) || a - b)
    let chosen: ProgramPlacement | null = null
    for (const slot of slotOrder) {
      const emptiest = [...venueIds].sort(
        (a, b) => (venueLoad.get(`${slot}|${a}`) ?? 0) - (venueLoad.get(`${slot}|${b}`) ?? 0),
      )
      for (const venueId of emptiest) {
        if (fits(program, slot, venueId)) {
          chosen = { slot, venueId }
          break
        }
      }
      if (chosen) break
    }
    placements.set(program.id, chosen)
    if (chosen) {
      mark({ ...program, placement: chosen })
    } else {
      unscheduled.push({
        programId: program.id,
        title: program.title,
        collegeName: program.collegeName,
        reason: program.pinnedSlot
          ? `Pinned to ${slotLabel(settings, program.pinnedSlot)}, but that slot is full or clashes for ${program.collegeName}`
          : `${program.collegeName} is already in every slot, or every venue is full`,
      })
    }
  }

  return {
    programs: programs.map((program) =>
      placements.has(program.id) ? { ...program, placement: placements.get(program.id) ?? null } : program,
    ),
    placed: Array.from(placements.values()).filter(Boolean).length,
    keptLocked: fixed.length,
    unscheduled,
  }
}
