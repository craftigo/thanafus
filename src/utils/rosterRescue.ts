import type { Participant, Registration } from '@/types'

const BACKUP_PREFIX = 'thanafus-roster-backup-'

/**
 * A safety copy of a college's roster, kept apart from the store.
 *
 * A signed-in leader reads the shared row, and that row replaces the roster in the
 * store. Before this browser could upload its roster, that replacement erased the
 * only copy of it. The backup is written whenever the roster changes and just before
 * a sync replaces it, and nothing else ever deletes it.
 */
export function saveRosterBackup(collegeId: string | undefined, participants: Participant[]): void {
  if (!collegeId) return
  try {
    const mine = participants.filter((p) => p.collegeId === collegeId)
    if (mine.length === 0) return
    localStorage.setItem(BACKUP_PREFIX + collegeId, JSON.stringify(mine))
  } catch {
    // storage unavailable or full; the upload button simply does not appear
  }
}

export function readRosterBackup(collegeId: string | undefined): Participant[] {
  if (!collegeId) return []
  try {
    const raw = localStorage.getItem(BACKUP_PREFIX + collegeId)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as Participant[]) : []
  } catch {
    return []
  }
}

export function clearRosterBackup(collegeId: string | undefined): void {
  if (!collegeId) return
  try {
    localStorage.removeItem(BACKUP_PREFIX + collegeId)
  } catch {
    // nothing to do
  }
}

export interface UnknownEntryPerson {
  id: string
  /** The code the entries carry for this person, e.g. T11. */
  codeLetter: string
  entries: number
}

/**
 * People named on this college's entries whose roster record is not in the browser:
 * an entry keeps only the participant id, so without the record nobody can read who
 * the entry is for.
 */
export function peopleMissingFromRoster(
  registrations: Registration[],
  roster: Participant[],
  collegeId: string | undefined,
): UnknownEntryPerson[] {
  if (!collegeId) return []
  const known = new Set(roster.map((p) => p.id))
  const found = new Map<string, UnknownEntryPerson>()
  registrations
    .filter((reg) => reg.collegeId === collegeId && reg.status !== 'rejected')
    .forEach((reg) => {
      reg.participantIds.forEach((pid) => {
        if (known.has(pid)) return
        const seen = found.get(pid)
        if (seen) {
          seen.entries += 1
          return
        }
        found.set(pid, { id: pid, codeLetter: reg.codeLetter || 'Entry', entries: 1 })
      })
    })
  return [...found.values()]
}
