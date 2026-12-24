import type { EventItem, Registration, ScoreEntry } from '@/types'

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

export function scoreSummary(registrations: Registration[], events: EventItem[], scores: ScoreEntry[]) {
  const lines = registrations.flatMap(reg => {
    const event = events.find(e => e.id === reg.eventId)
    if (!event || reg.status !== 'approved') return []
    const score = event.resultsPublished ? scores.find(s => s.registrationId === reg.id &&
      s.eventId === event.id && s.status === 'published') : undefined
    return [{event, reg, score, max: score ? maximum(score, event) : null}]
  })
  const results = lines.filter(line => line.score)
  const total = results.reduce((sum,line)=>sum+Number(line.score?.totalScore || 0),0)
  const points = results.reduce((sum,line)=>sum+Number(line.score?.pointsAwarded || 0),0)
  const max = results.every(line=>line.max) ? results.reduce((sum,line)=>sum+Number(line.max),0) : 0
  return { lines, total, points, count: results.length, max,
    average: results.length ? total/results.length : null,
    percentage: max ? total*100/max : null }
}
