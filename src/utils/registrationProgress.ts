import type { EventItem, FestProgram, Registration } from '@/types'
import { collegeGateway } from '@/utils/gateways'

/**
 * How far a college has got with its registration. Three states, not two: a college
 * that has entered a few programs is not registered, and calling it that hides the
 * colleges that still have work to do.
 */
export type CollegeRegistrationState = 'not_started' | 'started' | 'complete'

export const REGISTRATION_STATE_LABELS: Record<CollegeRegistrationState, string> = {
  not_started: 'Not registered',
  started: 'Registration started',
  complete: 'Registered',
}

/**
 * The programs a gateway day runs, one per item: a college in that gateway fills one
 * entry for each of them. Every gateway day carries the fest's whole item list, so
 * the fest's own items are always part of the target even on a day that has not been
 * scheduled yet or that has lost a program; an item a day adds for itself counts too.
 */
export const gatewayProgramEventIds = (
  gateway: string,
  programs: FestProgram[],
  events: EventItem[],
): string[] => {
  const ids = new Set<string>(events.map((event) => event.id))
  programs.forEach((program) => {
    if (program.gateway === gateway && program.eventId) ids.add(program.eventId)
  })
  return Array.from(ids)
}

export interface CollegeRegistrationProgress {
  state: CollegeRegistrationState
  /** The gateway's programs this college has entered, counted once per program. */
  filled: number
  /** How many programs the college's gateway runs. */
  target: number
}

/**
 * One progress reading per college. A rejected entry is not a filled program, so it
 * never moves a college towards registered. Two entries on the same program fill
 * that program once.
 */
export const collegeRegistrationProgressMap = (
  colleges: Array<{ id: string; district?: string }>,
  registrations: Registration[],
  programs: FestProgram[],
  events: EventItem[],
): Map<string, CollegeRegistrationProgress> => {
  const entered = new Map<string, Set<string>>()
  registrations.forEach((reg) => {
    if (reg.status === 'rejected') return
    const set = entered.get(reg.collegeId) ?? new Set<string>()
    set.add(reg.eventId)
    entered.set(reg.collegeId, set)
  })

  const targets = new Map<string, string[]>()
  const progress = new Map<string, CollegeRegistrationProgress>()
  colleges.forEach((college) => {
    const gateway = collegeGateway(college)
    let targetIds = targets.get(gateway)
    if (!targetIds) {
      targetIds = gatewayProgramEventIds(gateway, programs, events)
      targets.set(gateway, targetIds)
    }
    const enteredIds = entered.get(college.id) ?? new Set<string>()
    const filled = targetIds.filter((id) => enteredIds.has(id)).length
    const target = targetIds.length
    const state: CollegeRegistrationState =
      filled === 0 ? 'not_started' : filled >= target ? 'complete' : 'started'
    progress.set(college.id, { state, filled, target })
  })
  return progress
}

export interface GatewayRegistrationCounts {
  complete: number
  started: number
  notStarted: number
  total: number
}

/** The three numbers a gateway pill reports, counted from the same readings. */
export const gatewayRegistrationCounts = (
  colleges: Array<{ id: string }>,
  progress: Map<string, CollegeRegistrationProgress>,
): GatewayRegistrationCounts => {
  const counts: GatewayRegistrationCounts = { complete: 0, started: 0, notStarted: 0, total: colleges.length }
  colleges.forEach((college) => {
    const state = progress.get(college.id)?.state ?? 'not_started'
    if (state === 'complete') counts.complete += 1
    else if (state === 'started') counts.started += 1
    else counts.notStarted += 1
  })
  return counts
}
