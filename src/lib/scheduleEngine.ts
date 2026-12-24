import type { FestProgram, ProgramPlacement } from '@/types'
import { GATEWAYS } from '@/utils/gateways'
import { stageNumberForEvent } from '@/data/circularStageDefaults'

/** How long one block of a running order is, when a program has no length of its own. */
export const UNIT_MINUTES = 30

/** How finely the auto-scheduler steps through the day. */
export const STEP_MINUTES = 15

/** Used when an item has no per-contestant minutes of its own yet. */
export const DEFAULT_MINUTES_PER_CONTESTANT = 2

/** Every program is worked out for this many contestants until its entries say otherwise. */
export const DEFAULT_CONTESTANTS_PER_PROGRAM = 13

/** A full house for each gateway, as he set it: the number a program is planned for
 *  until someone types a different one in its Contestants box. */
export const DEFAULT_CONTESTANTS_BY_GATEWAY: Record<string, number> = {
  'Gateway 1': 12,
  'Gateway 2': 14,
  'Gateway 3': 14,
}

/** How many contestants a program is planned for on its gateway. */
export const defaultContestantsFor = (gateway: string): number => {
  const short = (gateway.split('\u00b7')[0] || gateway).trim()
  return DEFAULT_CONTESTANTS_BY_GATEWAY[short] ?? DEFAULT_CONTESTANTS_PER_PROGRAM
}

/** A stage or arena the timetable can use, and the gateways that may book it. */
export interface VenueSetting {
  id: string
  name: string
  /** Empty means the venue is shared by every gateway. */
  gateways: string[]
}

/** A slot window from before the day became one continuous block. Read, never written. */
export interface LegacySlotSetting {
  slot: number
  label: string
  start: string
  end: string
}

/** One gateway's day: its date, and the window that day runs in. */
export interface GatewayDay {
  dateLabel: string
  isoDate: string
  /** When this day opens. Falls back to the app-wide default below. */
  dayStart?: string
  /** When this day closes. Falls back to the app-wide default below. */
  dayEnd?: string
}

/** Everything the admin can change about the schedule's frame. */
export interface ScheduleSettings {
  gatewayDates: Record<string, GatewayDay>
  /** The window a day uses when it has none of its own. */
  dayStart: string
  /** The window a day uses when it has none of its own. */
  dayEnd: string
  venues: VenueSetting[]
  /** Older saved settings carried three slot windows; the day is one block now. */
  slots?: LegacySlotSetting[]
}

export const DEFAULT_SCHEDULE_SETTINGS: ScheduleSettings = {
  gatewayDates: {
    [GATEWAYS[0]]: { dateLabel: 'Dec 26', isoDate: '2026-12-26' },
    [GATEWAYS[1]]: { dateLabel: 'Jan 10', isoDate: '2027-01-10' },
    [GATEWAYS[2]]: { dateLabel: 'Jan 17', isoDate: '2027-01-17' },
  },
  dayStart: '09:00',
  dayEnd: '21:00',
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

/**
 * Settings as the app works with them now: one day window and the stages. An
 * older saved object that still carries three slot windows is folded into one
 * window that runs from the first slot's start to the last slot's end.
 */
export const normaliseSettings = (raw?: Partial<ScheduleSettings> | null): ScheduleSettings => {
  const base = DEFAULT_SCHEDULE_SETTINGS
  if (!raw) return base
  const legacy = Array.isArray(raw.slots) && raw.slots.length > 0 ? raw.slots : null
  const fallbackStart = raw.dayStart ?? legacy?.[0]?.start ?? base.dayStart
  const fallbackEnd = raw.dayEnd ?? legacy?.[legacy.length - 1]?.end ?? base.dayEnd
  const dates: Record<string, GatewayDay> = { ...base.gatewayDates }
  for (const [gateway, day] of Object.entries(raw.gatewayDates ?? {})) {
    dates[gateway] = {
      dateLabel: day.dateLabel,
      isoDate: day.isoDate,
      // Every day carries its own window, so Settings and the wizard always show
      // the same number for that day.
      dayStart: day.dayStart ?? fallbackStart,
      dayEnd: day.dayEnd ?? fallbackEnd,
    }
  }
  return {
    gatewayDates: dates,
    dayStart: fallbackStart,
    dayEnd: fallbackEnd,
    venues:
      Array.isArray(raw.venues) && raw.venues.length > 0 ? raw.venues : base.venues,
  }
}

/**
 * How many contestants one program has on that gateway's day: only the entries
 * the colleges sent in. There is no fallback, so a program with no entries has
 * none yet and its length is zero.
 */
export const contestantsFor = (program: FestProgram, _settings?: ScheduleSettings): number => {
  // What the admin typed for this program is the answer, whatever the entries say.
  const typed = Math.max(0, program.manualContestants ?? 0)
  if (typed > 0) return typed
  const entered = Math.max(0, program.registeredContestants ?? 0)
  // Entries decide it once they are in; until then a program is planned for a full house.
  return entered > 0 ? entered : defaultContestantsFor(program.gateway)
}

/** True when the program has entries, so a length means something. */
export const hasEntries = (program: FestProgram): boolean =>
  (program.registeredContestants ?? 0) > 0

/**
 * Where a program's contestant number stands: entries keep coming until the
 * registration window closes, so a count from them is provisional until then.
 */
export type ContestantSource = 'provisional' | 'final'

export const contestantSource = (entriesOpen: boolean): ContestantSource =>
  entriesOpen ? 'provisional' : 'final'

/** How long one contestant takes on this program. */
export const minutesPerContestantOf = (program: FestProgram): number =>
  // A number typed on the program is the one that counts, so the card and the
  // printed times agree with what the admin set.
  program.manualMinutes && program.manualMinutes > 0
    ? program.manualMinutes
    : program.minutesPerContestant && program.minutesPerContestant > 0
      ? program.minutesPerContestant
      : DEFAULT_MINUTES_PER_CONTESTANT

/** The window one day runs in, in minutes from midnight. */
export const dayWindow = (
  settings: ScheduleSettings,
  gateway?: string,
): { start: number; end: number } => {
  const own = gateway ? settings.gatewayDates[gateway] : undefined
  const start = minutesOf(own?.dayStart || settings.dayStart || '09:00')
  const end = minutesOf(own?.dayEnd || settings.dayEnd || '21:00')
  return { start, end: end > start ? end : start + 60 }
}

/** The same settings with one day's window changed. */
export const withDayWindow = (
  settings: ScheduleSettings,
  gateway: string,
  dayStart: string,
  dayEnd: string,
): ScheduleSettings => ({
  ...settings,
  gatewayDates: {
    ...settings.gatewayDates,
    [gateway]: {
      ...(settings.gatewayDates[gateway] ?? { dateLabel: 'Day', isoDate: '' }),
      dayStart,
      dayEnd,
    },
  },
})

/** The venues a gateway may book: its own plus the shared ones. */
export const venueOptions = (settings: ScheduleSettings, gateway: string): VenueSetting[] =>
  settings.venues.filter(
    (venue) => venue.gateways.length === 0 || venue.gateways.includes(gateway),
  )

/** The number a stage's name carries: "Stage 03", "Vedi 3", "വേദി 04". */
const stageNumberInName = (name: string): number | null => {
  const match = name.match(/(?:stage|vedi|വേദി)\s*0*(\d{1,2})\s*$/i)
  if (!match) return null
  const number = Number(match[1])
  return number > 0 ? number : null
}

/**
 * The venue that is stage N on this day. A stage is the venue named with that
 * number, so "Stage 01" to "Stage 04" line up with the circular's vedi 01 to 04
 * whatever order the venues are listed in. A venue with no number in its name
 * takes the lowest stage number no other venue has claimed, in the order the
 * venues are listed, so a day he has not named yet still gets a stage 1.
 */
export const stageVenue = (
  venues: VenueSetting[],
  stageNumber: number,
): VenueSetting | undefined => {
  const named = venues.map((venue) => ({ venue, number: stageNumberInName(venue.name) }))
  const namedMatch = named.find((each) => each.number === stageNumber)
  if (namedMatch) return namedMatch.venue
  const claimed = new Set(named.map((each) => each.number).filter((each) => each !== null))
  const unclaimed = venues.filter((_, index) => named[index].number === null)
  let remaining = 1
  for (const venue of unclaimed) {
    while (claimed.has(remaining)) remaining += 1
    if (remaining === stageNumber) return venue
    remaining += 1
  }
  return undefined
}

/**
 * The stage an item runs on by default, on the given day: the circular's stage
 * for that event, as the venues of that gateway name it. Null when the day has
 * no such stage, or the program did not come from an event.
 */
export const defaultVenueFor = (
  settings: ScheduleSettings,
  gateway: string,
  eventId?: string,
): string | null => {
  const stageNumber = stageNumberForEvent(eventId)
  if (!stageNumber) return null
  return stageVenue(venueOptions(settings, gateway), stageNumber)?.id ?? null
}

export const gatewayDay = (settings: ScheduleSettings, gateway: string): GatewayDay =>
  settings.gatewayDates[gateway] ?? { dateLabel: 'Day', isoDate: '' }

/** The date the user is living in right now, as the festival reckons it. */
export const todayIso = (now: number = Date.now()): string =>
  new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

/** Minutes since midnight in the festival's own time zone. */
export const nowMinutes = (now: number = Date.now()): number => {
  const clock = new Date(now).toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  })
  return minutesOf(clock)
}

/** Is this gateway's day running right now? */
export const dayPhase = (
  settings: ScheduleSettings,
  gateway: string,
  now: number = Date.now(),
): 'live' | 'upcoming' | 'past' => {
  const day = gatewayDay(settings, gateway)
  if (!day.isoDate) return 'upcoming'
  const today = todayIso(now)
  if (today < day.isoDate) return 'upcoming'
  if (today > day.isoDate) return 'past'
  return 'live'
}

/** General items first, then group items, then individual ones. */
const priorityOf = (program: FestProgram): number => {
  if (program.categoryGroup === 'General') return 0
  if (program.type === 'Group') return 1
  if (program.type === 'Individual') return 2
  return 3
}

/**
 * How long a program runs, in minutes: one contestant's time times the number of
 * contestants entered on that gateway's day.
 */
export const programMinutes = (program: FestProgram, settings?: ScheduleSettings): number => {
  // The event's own Individual / Group setting decides this, never the age category.
  // Programs saved before that flag existed fall back to whether they carry a whole-
  // item length.
  const groupItem =
    program.groupProgram === undefined
      ? Boolean(program.fixedMinutes && program.fixedMinutes > 0)
      : program.groupProgram
  const scalesWithContestants = !groupItem
  // What the admin typed beats anything the app works out: minutes a contestant for a
  // program that scales, the whole item's minutes for a group or general one.
  const typed = program.manualMinutes && program.manualMinutes > 0 ? program.manualMinutes : 0
  if (typed) {
    return Math.round(typed * (scalesWithContestants ? contestantsFor(program, settings) : 1))
  }
  if (!scalesWithContestants) {
    // A group item runs once: its own length, or the minutes it carries as one number.
    const own = program.fixedMinutes && program.fixedMinutes > 0 ? program.fixedMinutes : minutesPerContestantOf(program)
    return Math.max(0, Math.round(own))
  }
  if (settings) {
    return Math.max(
      0,
      Math.round(minutesPerContestantOf(program) * contestantsFor(program, settings)),
    )
  }
  return program.durationMinutes && program.durationMinutes > 0
    ? program.durationMinutes
    : Math.max(1, program.durationSlots || 1) * UNIT_MINUTES
}

export const programUnits = (program: FestProgram, settings?: ScheduleSettings): number =>
  Math.max(1, Math.ceil(programMinutes(program, settings) / UNIT_MINUTES))

export interface ProgramTime {
  start: string
  end: string
  position: number
}

/**
 * Start and end time of every program on one stage. A program the admin gave a
 * start time keeps it; the rest run on from where the last one ended, never
 * before the day opens.
 */
export const stageTimes = (
  programs: FestProgram[],
  settings: ScheduleSettings,
  gateway?: string,
): Map<string, ProgramTime> => {
  const opens = dayWindow(settings, gateway ?? programs[0]?.gateway).start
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
  const times = new Map<string, ProgramTime>()
  ordered.forEach((program, index) => {
    const fixed = program.placement?.startTime ? minutesOf(program.placement.startTime) : null
    const start = fixed !== null ? Math.max(fixed, opens) : Math.max(cursor, opens)
    const end = start + programMinutes(program, settings)
    times.set(program.id, { start: clockOf(start), end: clockOf(end), position: index + 1 })
    cursor = Math.max(cursor, end)
  })
  return times
}

/** Resolved times for every placed program, whatever stage it sits on. */
export const timesForPrograms = (
  programs: FestProgram[],
  settings: ScheduleSettings,
): Map<string, ProgramTime> => {
  const stages = new Map<string, FestProgram[]>()
  for (const program of programs) {
    if (!program.placement) continue
    const key = `${program.gateway}|${program.placement.venueId}`
    stages.set(key, [...(stages.get(key) ?? []), program])
  }
  const all = new Map<string, ProgramTime>()
  for (const list of stages.values()) {
    for (const [id, value] of stageTimes(list, settings, list[0]?.gateway)) all.set(id, value)
  }
  return all
}

/** How many minutes of the day one stage is already committed to. */
export const stageLoad = (programs: FestProgram[], settings?: ScheduleSettings): number =>
  programs.reduce((total, program) => total + programMinutes(program, settings), 0)

export interface ProgramConflict {
  programId: string
  severity: 'clash' | 'warning'
  message: string
}

/**
 * Real clashes only: two programs on the same stage whose times overlap, or one
 * college with two programs at the same time.
 */
export function detectProgramConflicts(
  programs: FestProgram[],
  settings: ScheduleSettings,
  venueName: (id: string) => string = (id) => id,
  personName: (id: string) => string = (id) => id,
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
      // A student entered in both programs cannot be on two stages at once.
      const shared = a.registeredParticipants.filter((person) =>
        b.registeredParticipants.includes(person),
      )
      if (shared.length > 0) {
        const named = personName(shared[0])
        const known = named && named !== shared[0] ? named : ''
        const who =
          shared.length > 1
            ? `${known || 'A student'} and ${shared.length - 1} more`
            : known || 'One student'
        const message = `${who} is in both at ${ta.start} · ${a.title} + ${b.title}`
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
  /** Why it stayed out: no entries yet, or no room left in the day. */
  kind?: 'no-entries' | 'no-space'
}

export interface AutoScheduleResult {
  programs: FestProgram[]
  placed: number
  keptLocked: number
  unscheduled: UnscheduledProgram[]
  /** The span the run filled, so the board can say what it used. */
  from: string
  to: string
}

interface Span {
  start: number
  end: number
}

/**
 * Fill one gateway's whole day across its stages. Locked programs keep their
 * stage and time; everything else takes the earliest free time on the stage it
 * was on, or on the quietest stage, without clashing on the stage, for the
 * college, or for a student entered in both.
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
  const window = dayWindow(settings, gateway)

  // The day window from Settings, widened only when a locked program sits outside it.
  let from = window.start
  let to = window.end
  for (const program of fixed) {
    const start = minutesOf(
      program.placement?.startTime ?? settings.gatewayDates[gateway]?.dayStart ?? settings.dayStart,
    )
    from = Math.min(from, start)
    to = Math.max(to, start + programMinutes(program, settings))
  }

  const venueBusy = new Map<string, Span[]>()
  const collegeBusy = new Map<string, Span[]>()
  const peopleBusy = new Map<string, Span[]>()

  const mark = (venueId: string, program: FestProgram, start: number) => {
    const span = { start, end: start + programMinutes(program, settings) }
    venueBusy.set(venueId, [...(venueBusy.get(venueId) ?? []), span])
    collegeBusy.set(program.collegeName, [...(collegeBusy.get(program.collegeName) ?? []), span])
    for (const person of program.registeredParticipants) {
      peopleBusy.set(person, [...(peopleBusy.get(person) ?? []), span])
    }
  }

  for (const program of fixed) {
    if (!program.placement) continue
    mark(
      program.placement.venueId,
      program,
      minutesOf(
        program.placement.startTime ?? settings.gatewayDates[gateway]?.dayStart ?? settings.dayStart,
      ),
    )
  }

  const free = (list: Span[] | undefined, start: number, end: number) =>
    !(list ?? []).some((span) => start < span.end && span.start < end)

  const fits = (program: FestProgram, venueId: string, start: number): boolean => {
    const end = start + programMinutes(program, settings)
    if (!free(venueBusy.get(venueId), start, end)) return false
    if (!free(collegeBusy.get(program.collegeName), start, end)) return false
    if (program.registeredParticipants.some((person) => !free(peopleBusy.get(person), start, end))) {
      return false
    }
    return true
  }

  // Run order first, then the usual shape of a day: general items, groups, individuals.
  const ordered = [...movable].sort((a, b) => {
    const aSeq = a.sequence ?? Number.MAX_SAFE_INTEGER
    const bSeq = b.sequence ?? Number.MAX_SAFE_INTEGER
    if (aSeq !== bSeq) return aSeq - bSeq
    const byPriority = priorityOf(a) - priorityOf(b)
    if (byPriority !== 0) return byPriority
    const byLength = programMinutes(b, settings) - programMinutes(a, settings)
    if (byLength !== 0) return byLength
    return a.title.localeCompare(b.title)
  })

  const load = (venueId: string) =>
    (venueBusy.get(venueId) ?? []).reduce((total, span) => total + (span.end - span.start), 0)

  const placements = new Map<string, ProgramPlacement | null>()
  const unscheduled: UnscheduledProgram[] = []

  for (const program of ordered) {
    const length = programMinutes(program, settings)
    // A program with no entries has no length yet, so there is nothing to place.
    if (length === 0) {
      placements.set(program.id, null)
      unscheduled.push({
        programId: program.id,
        title: program.title,
        collegeName: program.collegeName,
        reason: 'No entries yet, so there is no length to schedule',
        kind: 'no-entries',
      })
      continue
    }
    // Its own stage first, then the quietest ones.
    const preferred = program.placement?.venueId
    const stages = [...venueIds].sort((a, b) => {
      if (a === preferred) return -1
      if (b === preferred) return 1
      return load(a) - load(b)
    })
    let best: { venueId: string; start: number } | null = null
    for (const venueId of stages) {
      for (let start = from; start + length <= to; start += STEP_MINUTES) {
        if (!fits(program, venueId, start)) continue
        if (!best || start < best.start) best = { venueId, start }
        break
      }
    }
    if (!best) {
      placements.set(program.id, null)
      unscheduled.push({
        programId: program.id,
        title: program.title,
        collegeName: program.collegeName,
        reason: `No free ${length} minutes on any stage between ${clockOf(from)} and ${clockOf(to)} without a clash`,
        kind: 'no-space',
      })
      continue
    }
    const placement: ProgramPlacement = { venueId: best.venueId, startTime: clockOf(best.start) }
    placements.set(program.id, placement)
    mark(best.venueId, program, best.start)
  }

  return {
    programs: programs.map((program) =>
      placements.has(program.id)
        ? { ...program, placement: placements.get(program.id) ?? null, pinnedSlot: null }
        : program,
    ),
    placed: Array.from(placements.values()).filter(Boolean).length,
    keptLocked: fixed.length,
    unscheduled,
    from: clockOf(from),
    to: clockOf(to),
  }
}
