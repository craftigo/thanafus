import { INITIAL_COLLEGES } from '@/data/mock/colleges'
import { INITIAL_EVENTS } from '@/data/mock/events'
import { fetchPublicSnapshot, fetchStateVersion, type SyncableFestData } from '@/lib/supabaseSync'
import { gatewayDay, normaliseSettings, timesForPrograms, type ScheduleSettings } from '@/lib/scheduleEngine'
import { GATEWAYS } from '@/utils/gateways'
import { supabase } from '@/utils/supabase'
import { publishedResults } from './resultFeed'
import type { Announcement, College, CommitteeMember, EventItem, FestProgram, MediaAlbum, NewsUpdate,
  Participant, Registration, ResultVersion, ScheduleSlot, ScoreEntry } from '@/types'

// The illustrated templates use HTML strings. Only escaped, display-ready fields go into them.
export function escapeText(value: unknown) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}
const number = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0
const labels = ['Azhiyur', 'Athinhal', 'Alakkode']
const colors = ['#EF4E26', '#2B388E', '#F5A21F']
const rows = <T>(value: unknown, fallback: T[] = []): T[] => Array.isArray(value) ? value : fallback

export function festivalData(snapshot: SyncableFestData & { albums?: unknown[] }, status: 'ready'|'loading'|'offline' = 'ready') {
  const settings = normaliseSettings(snapshot.scheduleSettings as ScheduleSettings)
  const participants = rows<Participant>(snapshot.participants)
  const colleges = rows<College>(snapshot.colleges, INITIAL_COLLEGES).filter(c => !c.status || c.status === 'approved')
  const events = rows<EventItem>(snapshot.events, INITIAL_EVENTS)
  const published = new Set(events.filter(e => e.resultsPublished).map(e => e.id))
  // The row's own status is the gate. A program is published gateway by gateway, so
  // the item's flag alone must not print another gateway's unpublished places.
  const scores = rows<ScoreEntry>(snapshot.scores).filter(s => s.status === 'published' && published.has(s.eventId))
  const schedule = rows<FestProgram>(snapshot.programs).filter(p => p.status === 'Published' && p.placement)
  const times = timesForPrograms(schedule, settings)
  // Senior, Junior and General are three separate competitions. Each category score
  // adds only the published points from the items that carry that age category, so
  // the three together are the same earned figure the Total is built from.
  const eventAges = new Map<string, string[]>(events.map(e => [e.id, (e.ageCategories ?? []) as string[]]))
  const categoryPoints = (list: ScoreEntry[], age: string) => list.reduce(
    (sum, s) => (eventAges.get(s.eventId)?.includes(age) ? sum + number(s.pointsAwarded) : sum), 0)
  const gateways = GATEWAYS.map((gateway, index) => {
    const name = labels[index]
    const day = gatewayDay(settings, gateway)
    return {
      name, gateway, date: day.isoDate, accent: colors[index], img:'tower-'+name.toLowerCase(),
      colleges: colleges.filter(c => c.district === gateway).map(c => {
        const seed = INITIAL_COLLEGES.find(s => s.id === c.id)
        const points = scores.filter(s => s.collegeId === c.id)
        const total = number(c.totalPoints)
        const earned = number(c.earnedPoints ?? points.reduce((sum,s) => sum+number(s.pointsAwarded),0))
        const medals = [1,2,3].map((place,i) => Math.max(
          number([c.goldMedals,c.silverMedals,c.bronzeMedals][i]),
          points.filter(s => s.position === place).length))
        return {
          id: c.id, name: escapeText(c.name), shortName: escapeText(c.shortName || c.name),
          code: escapeText(c.code), town: escapeText(c.city || seed?.city), gateway,
          artists: participants.filter(p => p.collegeId === c.id).length, earned, total, medals,
          seniorPoints: categoryPoints(points,'senior'), juniorPoints: categoryPoints(points,'junior'),
          generalPoints: categoryPoints(points,'general'),
          rank: number(c.rank), previous: number(c.previousRank),
          penalty: number(c.penaltyPoints ?? Math.max(0, earned-total)),
        }
      }).sort((a,b) => a.rank-b.rank || b.total-a.total)
    }
  })
  const programs = events.map((ev,i) => ({
    id: ev.id, num: i+1, code: escapeText(ev.code), title: escapeText(ev.title),
    duration: escapeText(ev.timeSlot || (number(ev.durationMinutes)+' min')),
    age: escapeText(ev.ageCategories?.[0] || 'general'), stageType: escapeText(ev.stageType),
    participationType: escapeText(ev.participationType), minMembers: number(ev.minMembers), maxMembers: number(ev.maxMembers),
    criteria: (ev.criteria ?? []).map(c => ({name:escapeText(c.name),maxScore:number(c.maxScore)})),
    rules: (ev.rules ?? []).map(escapeText), published: !!ev.resultsPublished,
  }))
  return { status, gateways, programs, colleges, participants, events, scores, settings, times, schedule,
    results: publishedResults(events, scores, colleges, rows<ResultVersion>(snapshot.resultVersions), participants),
    slots: rows<ScheduleSlot>(snapshot.schedule),
    news: rows<NewsUpdate>(snapshot.news).filter(n => n.status === 'published'),
    albums: rows<MediaAlbum>(snapshot.albums).filter(a => a.status === 'published'),
    announcements: rows<Announcement>(snapshot.announcements).filter(n => n.audience === 'all'),
    members: rows<CommitteeMember>(snapshot.committeeMembers).filter(m => m.isPublic) }
}
export type Festival = ReturnType<typeof festivalData>

// Keep the visitor's view independent of any saved staff workspace, including drafts.
export const initialFestival = festivalData({}, 'loading')
let lastVersion: number | null = null
export async function loadFestival(): Promise<Festival | null> {
  if (!supabase) {
    const { useFestStore } = await import('@/store/useFestStore')
    return festivalData(useFestStore.getState())
  }
  // On first load the snapshot is always needed. Polls can skip unchanged data.
  const [version, initial] = await Promise.all([
    fetchStateVersion(), lastVersion == null ? fetchPublicSnapshot() : undefined,
  ])
  if (version != null && version === lastVersion) return null
  const data = initial === undefined ? await fetchPublicSnapshot() : initial
  if (!data) return null
  lastVersion = version
  return festivalData(data)
}

export async function candidateDetails(person: Participant) {
  if (supabase) {
    const { data, error } = await supabase.rpc('festival_candidate', { p_id: person.id })
    if (!error && data) return {
      registrations: rows<Registration>(data.registrations),
    }
  }
  const { useFestStore } = await import('@/store/useFestStore')
  const state = useFestStore.getState()
  if (supabase && !(state.remoteSync.authoritative && (state.authenticatedRole === 'super_admin' ||
    (state.authenticatedRole === 'college_leader' && state.lockedCollegeSession === person.collegeId)))) return null
  return {
    registrations: state.registrations.filter(r => r.participantIds.includes(person.id) && r.status === 'approved'),
  }
}
