/**
 * The registration desk's student list: one group per college, built from the same data
 * the admin and leader screens already hold. The printed page is deskStudentsPdf.ts.
 */
import type { College, EventItem, Participant, Registration } from '@/types'
import { collegeGateway } from '@/utils/gateways'
import type { DeskPdfCollege, DeskPdfStudent } from '@/utils/deskStudentsPdf'

const CATEGORY_LABEL: Record<string, string> = {
  kids: 'Kids',
  sub_junior: 'Sub Junior',
  junior: 'Junior',
  senior: 'Senior',
  general: 'General',
}

/** 2007-05-15 -> 15-05-2007. Anything else is left exactly as it was typed. */
const dobForDesk = (value: string): string => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((value ?? '').trim())
  return match ? `${match[3]}-${match[2]}-${match[1]}` : (value ?? '').trim()
}

/**
 * One group per college, colleges in code order and each college's students by chest
 * number, which is the order the desk works through a roster. A student's entries are
 * the programs they are entered in, as titles.
 */
export const buildDeskGroups = (
  participants: Participant[],
  registrations: Registration[],
  events: EventItem[],
  colleges: College[],
): DeskPdfCollege[] => {
  const collegeById = new Map(colleges.map((college) => [college.id, college]))
  const eventById = new Map(events.map((event) => [event.id, event]))
  const entriesOf = new Map<string, string[]>()
  for (const registration of registrations) {
    const title = eventById.get(registration.eventId)?.title ?? registration.eventId
    for (const id of registration.participantIds) {
      entriesOf.set(id, [...(entriesOf.get(id) ?? []), title])
    }
  }

  const groups = new Map<string, DeskPdfCollege>()
  for (const person of participants) {
    const college = collegeById.get(person.collegeId)
    const key = college?.id ?? person.collegeId ?? 'unknown'
    const group =
      groups.get(key) ??
      ({
        collegeCode: college?.code ?? '',
        collegeName: college?.name ?? '(college not in the list)',
        gateway: college ? collegeGateway(college) : '',
        students: [],
      } satisfies DeskPdfCollege)
    const entries = entriesOf.get(person.id) ?? []
    const student: DeskPdfStudent = {
      name: (person.fullName ?? '').trim(),
      chestNumber: (person.chestNumber ?? '').trim(),
      codeLetter: (person.codeLetter ?? '').trim(),
      dob: dobForDesk(person.dob),
      category: CATEGORY_LABEL[person.ageCategory] ?? person.ageCategory ?? '',
      collegeCode: group.collegeCode,
      collegeName: group.collegeName,
      gateway: group.gateway,
      entries: entries.join('; '),
    }
    group.students.push(student)
    groups.set(key, group)
  }

  return [...groups.values()]
    .map((group) => ({
      ...group,
      students: [...group.students].sort(
        (a, b) =>
          a.chestNumber.localeCompare(b.chestNumber, undefined, { numeric: true, sensitivity: 'base' }) ||
          a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      ),
    }))
    .sort((a, b) =>
      a.collegeCode.localeCompare(b.collegeCode, undefined, { numeric: true, sensitivity: 'base' }),
    )
}
