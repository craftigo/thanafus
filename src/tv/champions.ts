import type { Festival } from '@/festival/data'
import { GATEWAYS } from '@/utils/gateways'

/**
 * The champion table, split the way the fest announces it.
 *
 * A college's points are the `pointsAwarded` on its published score rows - the
 * same number the standings board and the Results page add up. Nothing is
 * recalculated and no scheme is invented here.
 *
 *   all     every published point, junior, senior and general together
 *   senior  the senior items (general items shown separately, not counted)
 *   junior  the junior items (same)
 */

export type ChampionCategory = 'all' | 'junior' | 'senior'

export interface ChampionRow {
  rank: number
  collegeId: string
  name: string
  points: number
  gold: number
  silver: number
  bronze: number
}

export function championTable(data: Festival, category: ChampionCategory, gateway: string | null): ChampionRow[] {
  const events = new Map(data.events.map((event) => [event.id, event]))
  const colleges = new Map(data.colleges.map((college) => [college.id, college]))
  const rows = new Map<string, ChampionRow>()

  data.scores.forEach((score) => {
    const event = events.get(score.eventId)
    const college = colleges.get(score.collegeId)
    if (!event || !college) return
    const own = score.gateway || college.district || GATEWAYS[0]
    if (gateway && own !== gateway) return
    const categories = (event.ageCategories ?? []) as string[]
    const isJunior = categories.includes('junior')
    const isSenior = categories.includes('senior')
    const isGeneral = categories.includes('general')
    const counts =
      category === 'all' ? true : category === 'junior' ? isJunior : isSenior
    if (!counts && !isGeneral) return
    const row = rows.get(college.id) ?? {
      rank: 0,
      collegeId: college.id,
      name: college.name,
      points: 0,
      gold: 0,
      silver: 0,
      bronze: 0,
    }
    if (counts) {
      row.points += Number(score.pointsAwarded) || 0
      if (score.position === 1) row.gold += 1
      else if (score.position === 2) row.silver += 1
      else if (score.position === 3) row.bronze += 1
    }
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
    previousPoints = row.points
    previousRank = row.rank
  })
  return list
}
