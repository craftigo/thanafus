import type { Festival } from '@/festival/data'
import { stageVenue, venueOptions, type ScheduleSettings } from '@/lib/scheduleEngine'
import { GATEWAYS, gatewayOrder } from '@/utils/gateways'
import type { ScoreEntry } from '@/types'

/**
 * What the TV display prints: the first, second and third place of every program
 * the festival desk has published, grouped per program (one item on one gateway's
 * day) and, when a stage is asked for, only the programs that ran on that stage.
 *
 * Nothing here decides what is public. `data` is the public snapshot, and its
 * scores are already filtered to the published rows of published programs.
 */

export type TvPlace = 1 | 2 | 3

export interface TvWinner {
  place: TvPlace
  name: string
  college: string
  codeLetter: string
}

export interface TvProgram {
  key: string
  code: string
  title: string
  gateway: string
  stage: number | null
  winners: TvWinner[]
}

const placeOf = (score: ScoreEntry): TvPlace | null =>
  score.position === 1 || score.position === 2 || score.position === 3 ? score.position : null

/**
 * The stage a venue is on for its gateway, using the site's own stage naming
 * ("Stage 01" to "Stage 04"). Null when the venue belongs to no stage number.
 */
export function stageOfVenue(
  settings: ScheduleSettings,
  gateway: string,
  venueId?: string,
): number | null {
  if (!venueId) return null
  const venues = venueOptions(settings, gateway)
  for (let stage = 1; stage <= 8; stage += 1) {
    const venue = stageVenue(venues, stage)
    if (!venue) return null
    if (venue.id === venueId) return stage
  }
  return null
}

/** The stage each published program runs on, keyed "eventId::gateway". */
function stageByProgram(data: Festival): Map<string, number | null> {
  const stages = new Map<string, number | null>()
  data.schedule.forEach((program) => {
    if (!program.eventId) return
    const key = `${program.eventId}::${program.gateway}`
    if (stages.has(key)) return
    stages.set(key, stageOfVenue(data.settings, program.gateway, program.placement?.venueId))
  })
  return stages
}

/** A published entry's name: the team's own name, else its students, else its code. */
function winnerName(data: Festival, score: ScoreEntry): string {
  const team = (score.teamName ?? '').trim()
  if (team) return team
  const names = (score.participantIds ?? [])
    .map((id) => data.participants.find((person) => person.id === id)?.fullName?.trim() ?? '')
    .filter(Boolean)
  if (names.length) {
    return `${names.slice(0, 2).join(' & ')}${names.length > 2 ? ` + ${names.length - 2} more` : ''}`
  }
  const code = (score.codeLetter ?? '').trim()
  return code ? `Entry ${code}` : ''
}

export function tvPrograms(data: Festival, stage: number | null = null): TvProgram[] {
  const stages = stageByProgram(data)
  const programs = new Map<string, TvProgram>()
  const seen = new Set<string>()

  data.scores.forEach((score) => {
    const place = placeOf(score)
    if (!place) return
    const event = data.events.find((item) => item.id === score.eventId)
    if (!event) return
    const college = data.colleges.find((item) => item.id === score.collegeId)
    const gateway = score.gateway || college?.district || GATEWAYS[0]
    const key = `${score.eventId}::${gateway}`
    const stageNumber = stages.get(key) ?? null
    if (stage !== null && stageNumber !== stage) return
    // A row repeated by a stale browser tab must not print the same winner twice.
    const rowKey = `${key}::${place}::${score.registrationId ?? score.id}`
    if (seen.has(rowKey)) return
    seen.add(rowKey)
    const program = programs.get(key) ?? {
      key,
      code: event.code,
      title: event.title,
      gateway,
      stage: stageNumber,
      winners: [],
    }
    program.winners.push({
      place,
      name: winnerName(data, score),
      college: college?.name ?? '',
      codeLetter: score.codeLetter ?? '',
    })
    programs.set(key, program)
  })

  return [...programs.values()]
    .map((program) => ({
      ...program,
      winners: program.winners.sort((a, b) => a.place - b.place || a.name.localeCompare(b.name)),
    }))
    .sort(
      (a, b) =>
        a.code.localeCompare(b.code, undefined, { numeric: true }) ||
        gatewayOrder(a.gateway) - gatewayOrder(b.gateway),
    )
}
