import type { EventItem, Registration, ScheduleSlot, ScoreEntry } from '@/types'

export function chestNumber(raw: string): string {
  let text = raw.trim()
  try {
    if (text.startsWith('{')) text = JSON.parse(text).chestNumber
    else if (/^https?:\/\//i.test(text)) {
      const url = new URL(text)
      const path = url.hash ? url.hash.slice(1) : url.pathname
      const [part, query] = path.replace(/^\/+/, '').split('?')
      const match = /^candidate(?:\/([^/]+))?\/?$/i.exec(part)
      if (!match) return ''
      text = decodeURIComponent(match[1] || new URLSearchParams(query || url.search).get('chest') || '')
    }
  } catch { return '' }
  return typeof text === 'string' && /^[a-z0-9_-]{1,38}$/i.test(text.trim()) ? text.trim().toUpperCase() : ''
}

function maximum(score: ScoreEntry, ev: EventItem) {
  // Grade/position entries use points as their total. Criterion-based entries use marks.
  const keys = Object.keys(score.criteriaScores || {})
  const pointsOnly = keys.every(key=>key==='total') && score.totalScore===score.pointsAwarded
  const max = pointsOnly
    ? Number(ev.pointsConfig?.first) + Number(ev.pointsConfig?.gradeA)
    : (ev.criteria ?? []).reduce((sum,c)=>sum+Number(c.maxScore),0)
  return Number.isFinite(max) && max > 0 && max >= score.totalScore ? max : null
}

// A program can finish before its marks are published. A slot on a different
// gateway must never mark this student's program as finished.
function isFinished(event: EventItem, slots: ScheduleSlot[], gateway?: string) {
  const eventSlots = slots.filter(slot => slot.eventId === event.id)
  const local = gateway ? eventSlots.filter(slot => slot.gateway === gateway) : []
  const relevant = local.length ? local : eventSlots.filter(slot => !slot.gateway)
  if (relevant.length) return relevant.every(slot => slot.status === 'completed')
  return event.status === 'completed' || event.status === 'pending_results' || event.resultsPublished === true
}

export function scoreSummary(registrations: Registration[], events: EventItem[], scores: ScoreEntry[],
  slots: ScheduleSlot[] = [], gateway?: string) {
  const lines = registrations.flatMap(reg => {
    const event = events.find(e => e.id === reg.eventId)
    if (!event || reg.status !== 'approved') return []
    const score = event.resultsPublished ? scores.find(s => s.registrationId === reg.id &&
      s.eventId === event.id && s.status === 'published') : undefined
    const completed = !!score || isFinished(event, slots, reg.gateway || gateway)
    return [{event, reg, score, completed, max: score ? maximum(score, event) : null}]
  })
  const totalPrograms = new Set(lines.map(line => line.event.id)).size
  const completed = new Set(lines.filter(line => line.completed).map(line => line.event.id)).size
  const pending = totalPrograms - completed
  const results = lines.filter(line => line.score)
  const total = results.reduce((sum,line)=>sum+Number(line.score?.totalScore || 0),0)
  const points = results.reduce((sum,line)=>sum+Number(line.score?.pointsAwarded || 0),0)
  const max = results.every(line=>line.max) ? results.reduce((sum,line)=>sum+Number(line.max),0) : 0
  return { lines, totalPrograms, completed, pending, total, points, count: results.length, max,
    average: results.length ? total/results.length : null,
    percentage: max ? total*100/max : null }
}
