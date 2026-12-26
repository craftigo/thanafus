import type { College, EventItem, Participant, ResultVersion, ScoreEntry } from '@/types'
import { entryGateway, GATEWAYS } from '../utils/gateways.ts'
import { restorePublicationOrder } from '../utils/resultPublication.ts'

const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'')

export function publishedResults(events: EventItem[], scores: ScoreEntry[], colleges: College[], versions: ResultVersion[] = [], participants: Participant[] = []) {
  const schools = new Map(colleges.map(c => [c.id, c]))
  const students = new Map(participants.map(p => [p.id, p]))
  const byEvent = new Map<string, ScoreEntry[]>()
  for (const score of scores) {
    if (score.status !== 'published') continue
    const bucket = byEvent.get(score.eventId) ?? []
    bucket.push(score)
    byEvent.set(score.eventId, bucket)
  }
  const ordered = restorePublicationOrder(events,versions)
  return ordered.filter(event => event.resultsPublished && byEvent.has(event.id)).map(event => {
    const entries = byEvent.get(event.id)!.map(score => {
      const college = schools.get(score.collegeId)
      const people = (score.participantIds ?? []).map(id => students.get(id)).filter((p): p is Participant => !!p)
      return {
        score, college, people, gateway: entryGateway(score, colleges),
        search: normalize([college?.name, college?.shortName, college?.code, score.codeLetter, score.teamName,
          ...people.flatMap(p => [p.fullName,p.chestNumber,p.codeLetter])].join(' ')),
      }
    })
    const groups = GATEWAYS.map((gateway, index) => ({
      gateway, index, matchesOnly: false,
      order: event.resultOrderByGateway?.[gateway] ?? -Infinity,
      entries: entries.filter(item => item.gateway === gateway).sort((a,b) =>
        (a.score.position || 99) - (b.score.position || 99) || b.score.totalScore - a.score.totalScore),
    })).filter(group => group.entries.length && (!event.publishedGateways || event.publishedGateways.includes(group.gateway)))
    return {
      event, groups, search: normalize([event.code,event.title,...(event.ageCategories ?? [])].join(' ')),
      order: Math.max(...groups.map(g => g.order)),
    }
  }).filter(result => result.groups.length).sort((a,b) => b.order - a.order || a.event.code.localeCompare(b.event.code))
}

export type PublishedResult = ReturnType<typeof publishedResults>[number]

export function findResults(results: PublishedResult[], index = -1, query = '') {
  const term = normalize(query)
  if (query.trim() && !term) return []
  return results.flatMap(result => {
    const groups = result.groups.flatMap(group => {
      if (index >= 0 && index !== group.index) return []
      if (!term || result.search.includes(term) || normalize(group.gateway).includes(term)) return [group]
      const entries = group.entries.filter(entry => entry.search.includes(term))
      return entries.length ? [{ ...group, entries, matchesOnly: true }] : []
    })
    return groups.length ? [{ ...result, groups }] : []
  })
}

// Keep one independent, newest-first list per gateway, even when a program
// was published for only some of the three gateways.
export function gatewayResults(results: PublishedResult[], index = -1, query = '') {
  const filtered = findResults(results, index, query)
  return GATEWAYS.flatMap((gateway, i) => {
    if (index >= 0 && i !== index) return []
    const items = filtered.flatMap(({ event, groups }) => {
      const group = groups.find(g => g.index === i)
      return group ? [{ event, group, order: group.order }] : []
    }).sort((a,b) => b.order - a.order || a.event.code.localeCompare(b.event.code))
    const hasLatest = items.length === 1 || (items.length > 1 && items[0].order > items[1].order)
    return [{ index: i, gateway, items, hasLatest }]
  })
}
