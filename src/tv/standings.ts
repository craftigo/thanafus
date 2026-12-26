import type { Festival } from '@/festival/data'
import { GATEWAYS, gatewayOrder } from '@/utils/gateways'

/**
 * The college standings board (mockup).
 *
 * A college's points are the `pointsAwarded` on its published score rows, which
 * is the number the admin's own board sums: the event's position points (1st 5,
 * 2nd 3, 3rd 1 for an individual item; 10, 5, 3 for a group item) plus the grade
 * points (A 5, B 3, C 1). Nothing is recalculated here and no scheme is invented:
 * the rows already carry the points the desk awarded, and this only adds them up.
 *
 * Ranks are per gateway, the way the fest ranks colleges, and a tie shares a rank.
 */

export interface Standing {
  rank: number
  collegeId: string
  name: string
  points: number
  gold: number
  silver: number
  bronze: number
}

export function standingsFor(data: Festival, gateway: string): Standing[] {
  const rows = new Map<string, Standing>()
  data.scores.forEach((score) => {
    const college = data.colleges.find((item) => item.id === score.collegeId)
    if (!college) return
    const own = score.gateway || college.district || GATEWAYS[0]
    if (own !== gateway) return
    const row = rows.get(college.id) ?? {
      rank: 0,
      collegeId: college.id,
      name: college.name,
      points: 0,
      gold: 0,
      silver: 0,
      bronze: 0,
    }
    row.points += Number(score.pointsAwarded) || 0
    if (score.position === 1) row.gold += 1
    else if (score.position === 2) row.silver += 1
    else if (score.position === 3) row.bronze += 1
    rows.set(college.id, row)
  })

  const list = [...rows.values()]
    .filter((row) => row.points > 0)
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))

  let previousPoints: number | null = null
  let previousRank = 0
  list.forEach((row, index) => {
    if (previousPoints !== null && row.points === previousPoints) {
      row.rank = previousRank
      return
    }
    row.rank = index + 1
    previousRank = row.rank
    previousPoints = row.points
  })
  return list
}

/** The gateway with the most published rows, which is the one running today. */
export function busiestGateway(data: Festival): string {
  const counts = new Map<string, number>()
  data.scores.forEach((score) => {
    const college = data.colleges.find((item) => item.id === score.collegeId)
    const gateway = score.gateway || college?.district || GATEWAYS[0]
    counts.set(gateway, (counts.get(gateway) ?? 0) + 1)
  })
  return (
    [...counts.entries()].sort(
      (a, b) => b[1] - a[1] || gatewayOrder(a[0]) - gatewayOrder(b[0]),
    )[0]?.[0] ?? GATEWAYS[0]
  )
}
