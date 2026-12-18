import type { College, FestProgram, Registration } from '@/types'

/**
 * How many contestants are actually registered for each program on its gateway's
 * day. A registration belongs to an event and a college; the college decides the
 * gateway unless the registration carries one.
 */
export const contestantCounts = (
  programs: FestProgram[],
  registrations: Registration[],
  colleges: College[],
): Map<string, number> => {
  const gatewayOfCollege = new Map(colleges.map((college) => [college.id, college.district ?? '']))
  const counts = new Map<string, number>()
  if (registrations.length === 0) return counts
  for (const program of programs) {
    if (!program.eventId) continue
    const entered = registrations.filter((registration) => {
      if (registration.eventId !== program.eventId) return false
      const gateway = registration.gateway || gatewayOfCollege.get(registration.collegeId) || ''
      return gateway === program.gateway
    })
    // A group entry brings its whole team; an individual entry brings one person.
    const people = entered.reduce(
      (total, registration) => total + Math.max(1, registration.participantIds.length),
      0,
    )
    if (people > 0) counts.set(program.id, people)
  }
  return counts
}

/**
 * The students entered in each program on its gateway's day, from the real
 * registrations. Programs with no entries are simply absent from the map.
 */
export const entriesByProgram = (
  programs: FestProgram[],
  registrations: Registration[],
  colleges: College[],
): Map<string, string[]> => {
  const gatewayOfCollege = new Map(colleges.map((college) => [college.id, college.district ?? '']))
  const entries = new Map<string, string[]>()
  if (registrations.length === 0) return entries
  for (const program of programs) {
    if (!program.eventId) continue
    const people = registrations
      .filter((registration) => {
        if (registration.eventId !== program.eventId) return false
        const gateway = registration.gateway || gatewayOfCollege.get(registration.collegeId) || ''
        return gateway === program.gateway
      })
      .flatMap((registration) =>
        registration.participantIds.length > 0
          ? registration.participantIds
          : [`entry-${registration.id}`],
      )
    if (people.length > 0) entries.set(program.id, people)
  }
  return entries
}
