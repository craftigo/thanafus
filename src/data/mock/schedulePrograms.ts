import type { EventItem, FestProgram, ProgramCategoryGroup, ProgramType } from '@/types'
import { INITIAL_COLLEGES } from './colleges'
import { INITIAL_EVENTS } from './events'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'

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
        // One contestant's time; the program's length is this times the contestants.
        minutesPerContestant: event.durationMinutes,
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
