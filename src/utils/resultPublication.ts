import type { EventItem, ResultVersion, ScoreEntry } from '@/types'
import { GATEWAYS } from './gateways.ts'

// Older records have a newest-first admin log. Copy only the relative order,
// never historical scores or unpublished results, into the public event fields.
export function restorePublicationOrder(events: EventItem[], versions: ResultVersion[]) {
  if (!versions.length) return events
  const previous = new Map<string, Record<string, number>>()
  versions.forEach(({ eventId, reason }, i) => {
    if (!/^published\b/i.test(reason)) return
    const gates = GATEWAYS.filter(g => reason.includes(g))
    const order = previous.get(eventId) ?? {}
    for (const gateway of gates.length ? gates : GATEWAYS) order[gateway] ??= -i - 1
    previous.set(eventId, order)
  })
  return events.map(event => {
    const history = previous.get(event.id)
    if (!event.resultsPublished || !history) return event
    const resultOrderByGateway = { ...event.resultOrderByGateway }
    for (const gate of event.publishedGateways ?? GATEWAYS) {
      if (history[gate] != null) resultOrderByGateway[gate] ??= history[gate]
    }
    return { ...event, resultOrderByGateway }
  })
}

// Entries are sorted by score. Only entries in the same gateway share a podium.
export function programPlaces(program: ScoreEntry[], gatewayOf: (s: ScoreEntry) => string) {
  const places = new Map<string, 1 | 2 | 3>()
  const counts = new Map<string, number>()
  for (const score of program) {
    const gateway = gatewayOf(score)
    const rank = (counts.get(gateway) ?? 0) + 1
    counts.set(gateway, rank)
    const place = score.position ?? (score.totalScore > 0 ? rank : 0)
    if (place === 1 || place === 2 || place === 3) places.set(score.id, place)
  }
  return places
}
