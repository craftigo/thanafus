import React, { useEffect, useMemo, useState } from 'react'
import type { Festival } from './data'
import { posterEntryFrom, type PosterEntry, type PosterPlace } from './poster'
import { PosterThumb } from '@/components/ui/PosterThumb'
import { fetchParticipantPhoto } from '@/lib/participantPhotos'
import { GATEWAYS, gatewayOrder, gatewayShort } from '@/utils/gateways'
import type { EventItem, ScoreEntry } from '@/types'

/**
 * The public results page: a search bar over every published program, and that
 * program's first, second and third place posters underneath.
 *
 * A program is one item on one gateway's day. Nothing here decides what is public:
 * the page prints only the score rows the admin published, and a program with two
 * entries prints two posters.
 */

interface Winner {
  place: PosterPlace
  score: ScoreEntry
  entry: PosterEntry
  participantId?: string
  /** Every student on the entry, so a General card can show all of their photos. */
  memberIds: string[]
}

interface ProgramGroup {
  key: string
  event: EventItem
  gateway: string
  winners: Winner[]
}

const flat = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')

function placeOf(score: ScoreEntry): PosterPlace | null {
  return score.position === 1 || score.position === 2 || score.position === 3 ? score.position : null
}

function groupResults(data: Festival): ProgramGroup[] {
  const groups = new Map<string, ProgramGroup>()
  data.scores.forEach((score) => {
    const place = placeOf(score)
    if (!place) return
    const event = data.events.find((e) => e.id === score.eventId)
    if (!event) return
    const college = data.colleges.find((c) => c.id === score.collegeId)
    const gateway = score.gateway || college?.district || GATEWAYS[0]
    const key = `${score.eventId}::${gateway}`
    const group = groups.get(key) ?? { key, event, gateway, winners: [] }
    const people = (score.participantIds ?? [])
      .map((id) => data.participants.find((person) => person.id === id))
      .filter((person): person is NonNullable<typeof person> => Boolean(person))
    group.winners.push({
      place,
      score,
      participantId: score.participantIds?.[0],
      memberIds: people.map((person) => person.id),
      entry: posterEntryFrom(
        {
          place,
          program: event.title,
          gateway,
          teamName: score.teamName,
          codeLetter: score.codeLetter,
          collegeName: college?.name,
          general: (event.ageCategories ?? []).includes('general'),
        },
        people,
      ),
    })
    groups.set(key, group)
  })
  groups.forEach((group) => group.winners.sort((a, b) => a.place - b.place))
  return [...groups.values()].sort(
    (a, b) =>
      a.event.code.localeCompare(b.event.code, undefined, { numeric: true }) ||
      gatewayOrder(a.gateway) - gatewayOrder(b.gateway),
  )
}

/** The winners' photos, one small read per student, kept for the page load. */
function useWinnerPhotos(ids: string[]): Record<string, string> {
  const [photos, setPhotos] = useState<Record<string, string>>({})
  const key = [...new Set(ids.filter(Boolean))].sort().join(',')
  useEffect(() => {
    if (!key) return
    let live = true
    key.split(',').forEach((id) => {
      void fetchParticipantPhoto(id).then((url) => {
        if (live && url) setPhotos((current) => (current[id] ? current : { ...current, [id]: url }))
      })
    })
    return () => {
      live = false
    }
  }, [key])
  return photos
}

export const ResultsPostersPage: React.FC<{ data: Festival; initialGateway?: number }> = ({ data, initialGateway }) => {
  const [query, setQuery] = useState('')
  const [gateway, setGateway] = useState<string>(
    typeof initialGateway === 'number' && initialGateway >= 0 && initialGateway < GATEWAYS.length
      ? GATEWAYS[initialGateway]
      : 'all',
  )
  const groups = useMemo(() => groupResults(data), [data])

  const matching = useMemo(() => {
    const term = flat(query)
    return groups.filter((group) => {
      if (gateway !== 'all' && group.gateway !== gateway) return false
      if (!term) return true
      const haystack = [
        group.event.title,
        group.event.code,
        gatewayShort(group.gateway),
        ...group.winners.flatMap((winner) => [winner.entry.name, winner.entry.chest, winner.entry.college]),
      ]
        .map(flat)
        .join(' ')
      return haystack.includes(term)
    })
  }, [groups, query, gateway])

  const photos = useWinnerPhotos(
    matching.flatMap((group) =>
      group.winners
        .flatMap((winner) => [winner.participantId, ...winner.memberIds])
        .filter((id): id is string => Boolean(id)),
    ),
  )
  const storedPhotos = useMemo(() => {
    const map: Record<string, string> = {}
    data.participants.forEach((person) => {
      if (person.photoUrl) map[person.id] = person.photoUrl
    })
    return map
  }, [data.participants])

  const gatewayCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    groups.forEach((group) => {
      counts[group.gateway] = (counts[group.gateway] ?? 0) + 1
    })
    return counts
  }, [groups])

  const posterCount = matching.reduce((sum, group) => sum + group.winners.length, 0)

  return (
    <div className="resultsPosters">
      <div className="rpControls">
        <label className="rpSearch">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search a program — Qiraath, Burda, Sanghaganam…"
            aria-label="Search a program, a student, a chest number or a college"
            autoComplete="off"
          />
        </label>
        <div className="rpGateways" role="group" aria-label="Filter results by gateway">
          <button type="button" aria-pressed={gateway === 'all'} onClick={() => setGateway('all')}>
            All gateways
          </button>
          {GATEWAYS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={gateway === name}
              onClick={() => setGateway(gateway === name ? 'all' : name)}
            >
              {gatewayShort(name)}
              <b>{gatewayCounts[name] ?? 0}</b>
            </button>
          ))}
        </div>
      </div>

      {data.status === 'loading' ? (
        <p className="rpEmpty" role="status">
          Loading festival results…
        </p>
      ) : data.status === 'offline' ? (
        <p className="rpEmpty" role="status">
          The festival service is unavailable. Refresh in a moment.
        </p>
      ) : !groups.length ? (
        <div className="rpEmpty" role="status">
          <strong>No results published yet</strong>
          <p>
            Every program appears here the moment the festival desk publishes its first, second and third places.
            Gateway 1 results arrive through the day.
          </p>
          <a className="cta" href="#scoreboard">
            Championship standings →
          </a>
        </div>
      ) : !matching.length ? (
        <div className="rpEmpty" role="status">
          <strong>No program matches “{query.trim()}”</strong>
          <p>
            Try the program name as it appears in the program guide, or clear the search to see all {groups.length}{' '}
            published {groups.length === 1 ? 'program' : 'programs'}.
          </p>
          <button type="button" className="cta" onClick={() => setQuery('')}>
            Show all results
          </button>
        </div>
      ) : (
        <>
          <p className="rpCount" role="status">
            {posterCount} {posterCount === 1 ? 'poster' : 'posters'} from {matching.length}{' '}
            {matching.length === 1 ? 'program' : 'programs'}
            {gateway === 'all' ? '' : ` · ${gatewayShort(gateway)}`}
          </p>
          <div className="rpPrograms">
            {matching.map((group) => (
              <article className="rpProgram" key={group.key}>
                <header>
                  <div className="rpMeta">
                    <span className="rpCode">{group.event.code}</span>
                    <span className="rpGateway">{gatewayShort(group.gateway)}</span>
                  </div>
                  <h2>{group.event.title}</h2>
                </header>
                <div className="rpRow">
                  {group.winners.map((winner) => (
                    <PosterThumb
                      key={winner.score.id}
                      participantId={winner.participantId}
                      entry={{
                        ...winner.entry,
                        photoUrl:
                          (winner.participantId &&
                            (photos[winner.participantId] || storedPhotos[winner.participantId])) ||
                          undefined,
                        members: winner.entry.members?.map((person) => ({
                          ...person,
                          photoUrl:
                            (person.id && (photos[person.id] || storedPhotos[person.id])) || undefined,
                        })),
                      }}
                    />
                  ))}
                </div>
              </article>
            ))}
          </div>
          <p className="rpFoot">
            Every poster downloads as a full-size image. Places are counted inside each gateway, and a program shows
            only the places it has. <a href="#scoreboard">Championship standings →</a>
          </p>
        </>
      )}
    </div>
  )
}
