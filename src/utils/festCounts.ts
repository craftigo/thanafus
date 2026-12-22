import type { Participant, Registration } from '@/types'

/**
 * The three numbers the dashboard reports, worked out in one place so every page
 * shows the same thing:
 *  - students: everyone on a college roster,
 *  - entries: the registration rows colleges have submitted,
 *  - studentsOnEntries: how many of those students actually sit on an entry
 *    (a registered student with no entry is on the roster but not competing).
 * Students is never the entry count, and an entry can carry several students.
 */
export interface FestCounts {
  students: number
  entries: number
  studentsOnEntries: number
}

export const festCounts = (
  participants: Pick<Participant, 'id'>[],
  registrations: Pick<Registration, 'participantIds'>[],
): FestCounts => {
  const onEntries = new Set<string>()
  registrations.forEach((reg) => (reg.participantIds ?? []).forEach((id) => onEntries.add(id)))
  return {
    students: participants.length,
    entries: registrations.length,
    studentsOnEntries: onEntries.size,
  }
}
