/**
 * Age category ranges for team members.
 *
 * A member's category is not picked by hand: it is derived from their date of
 * birth. A DOB that falls inside a category's range makes the member that
 * category. A DOB that falls in no range is left unclassified rather than
 * guessed at.
 *
 * Each category takes a lower bound, an upper bound, or neither:
 *   start: null  -> no lower bound (any date up to `end` counts)
 *   end:   null  -> no upper bound (any date from `start` onward counts)
 * Dates are plain ISO `YYYY-MM-DD` and both bounds are inclusive, so a member
 * born on a bound belongs to that category.
 *
 * To change the rule, edit the two ranges below and nothing else.
 */
export interface AgeCategoryRange {
  start: string | null
  end: string | null
}

export const AGE_CATEGORY_RANGES = {
  // Senior: 01-01-2012 through 31-12-2014 (both dates inclusive).
  senior: { start: '2012-01-01', end: '2014-12-31' },
  // Junior: 01-01-2015 through 01-01-2026 (both dates inclusive).
  junior: { start: '2015-01-01', end: '2026-01-01' },
} satisfies Record<string, AgeCategoryRange>

export type AgeCategoryKey = keyof typeof AGE_CATEGORY_RANGES

export const AGE_CATEGORY_LABELS: Record<AgeCategoryKey, string> = {
  senior: 'Senior',
  junior: 'Junior',
}

const toTime = (isoDate: string): number => new Date(`${isoDate}T00:00:00`).getTime()

/** The category a date of birth falls in, or null when it falls in no range. */
export const categoryFromDob = (dob: string): AgeCategoryKey | null => {
  if (!dob) return null
  const time = toTime(dob)
  if (Number.isNaN(time)) return null
  for (const key of Object.keys(AGE_CATEGORY_RANGES) as AgeCategoryKey[]) {
    const { start, end } = AGE_CATEGORY_RANGES[key]
    if (start && time < toTime(start)) continue
    if (end && time > toTime(end)) continue
    return key
  }
  return null
}

/** Human readable ranges, for the hint under the date field. */
export const ageRangeSummary = (): string =>
  (Object.keys(AGE_CATEGORY_RANGES) as AgeCategoryKey[])
    .map((key) => {
      const { start, end } = AGE_CATEGORY_RANGES[key]
      const label = AGE_CATEGORY_LABELS[key]
      if (start && end) return `${label} ${start} to ${end}`
      if (start) return `${label} from ${start}`
      if (end) return `${label} up to ${end}`
      return label
    })
    .join(' · ')
