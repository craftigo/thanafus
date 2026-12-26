import React, { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Info,
  KeyRound,
  Layers,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trophy,
  Users,
} from 'lucide-react'
import { syncFestStateFromSupabase, useFestStore } from '@/store/useFestStore'
import type { DemoRole, EventItem, ScoreEntry } from '@/types'
import { galleryAccess, setGalleryCode } from '@/lib/galleryAccess'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/utils/cn'
import { downloadCsvFile } from '@/utils/export'
import { GATEWAYS, collegeGateway, entryGateway, gatewayShort } from '@/utils/gateways'
import { codeLabel } from '@/utils/participantCodes'

export const AdminUsersPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const users = useFestStore((s) => s.users)
  const addUser = useFestStore((s) => s.addUser)
  const toggleUserStatus = useFestStore((s) => s.toggleUserStatus)
  const showToast = useFestStore((s) => s.showToast)
  const mediaAccessCode = useFestStore((s) => s.mediaAccessCode)
  const setMediaAccessCode = useFestStore((s) => s.setMediaAccessCode)
  const [codeDraft, setCodeDraft] = useState('')
  const [access, setAccess] = useState<Awaited<ReturnType<typeof galleryAccess>> | 'loading'>('loading')
  const [savingCode, setSavingCode] = useState(false)
  useEffect(() => {
    void galleryAccess().then(setAccess).catch(() => setAccess('unavailable'))
  }, [])
  const shared = access === 'enabled' || access === 'disabled'
  const canChangeCode = !savingCode && (shared || access === 'local')
  async function saveCode(value: string) {
    if (!canChangeCode) return
    if (shared) {
      if (value && (value.length < 10 || new TextEncoder().encode(value).length > 72)) {
        showToast('Use at least 10 characters and at most 72 bytes.')
        return
      }
      setSavingCode(true)
      try {
        if (!await setGalleryCode(value)) throw Error()
        setAccess(value ? 'enabled' : 'disabled')
        showToast(value ? 'Media code updated. Sign in again on the media devices.' : 'Media access disabled.')
      } catch { showToast('Could not change the media code. Check your admin session.') }
      finally { setSavingCode(false) }
    } else setMediaAccessCode(value)
    setCodeDraft('')
  }

  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | DemoRole>('all')
  const [openAdd, setOpenAdd] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<DemoRole>('college_leader')
  const [unit, setUnit] = useState('')

  const filtered = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false
    if (query.trim() && !u.name.toLowerCase().includes(query.toLowerCase()) && !u.email.toLowerCase().includes(query.toLowerCase())) {
      return false
    }
    return true
  })

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !email.trim()) return
    addUser({ name, email, role, collegeOrUnit: unit || 'Festival Unit', status: 'active' })
    setName('')
    setEmail('')
    setUnit('')
    setOpenAdd(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">User &amp; Role Management</h1>
          <p className="text-xs opacity-70 mt-1">Manage demo accounts, role assignments, account status, and password resets.</p>
        </div>
        <button
          type="button"
          onClick={() => setOpenAdd(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] text-[#111015] border-2 border-[#0D0D0D] px-4 py-2 text-xs font-mono font-bold uppercase cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Create User
        </button>
      </div>

      <div className="rounded-2xl border border-current/15 p-4 space-y-3">
        <div>
          <h2 className="text-sm font-bold">Media team sign-in</h2>
          <p className="text-[11px] opacity-70 mt-0.5">
            The media team signs in on the login page with the username <span className="font-mono">media</span> and
            this code. Clear disables team access.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="password" autoComplete="new-password" disabled={!canChangeCode}
            value={codeDraft}
            onChange={(e) => setCodeDraft(e.target.value)}
            placeholder="Media team code"
            className="w-full max-w-xs rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs outline-none"
          />
          <button
            type="button"
            disabled={!canChangeCode || !codeDraft.trim()} onClick={() => void saveCode(codeDraft.trim())}
            className="rounded-xl bg-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-bold cursor-pointer"
          >
            Save code
          </button>
          <button
            type="button"
            disabled={!canChangeCode} onClick={() => { if (window.confirm('Disable media team sign-in?')) void saveCode('') }}
            className="rounded-xl border border-current/25 px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            Clear
          </button>
          <span className="text-[11px] opacity-60">
            {access === 'loading' ? 'Checking gallery access…' :
              access === 'enabled' ? 'Media team access is active.' : access === 'disabled' ? 'Media team access is disabled.' :
              access === 'local' ? (mediaAccessCode ? 'Local code set.' : 'Local sign-in disabled.') :
              access === 'unconfigured' ? 'Complete the Supabase gallery setup to enable shared uploads.' :
              'Could not check gallery access.'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or email..."
            className="w-full rounded-xl border border-current/20 bg-transparent pl-9 pr-3 py-2 text-xs outline-none"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | DemoRole)}
          aria-label="Filter by role"
          className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs"
        >
          <option value="all" className="text-black">All Roles</option>
          <option value="super_admin" className="text-black">Super Admin</option>
          <option value="college_leader" className="text-black">College Leader</option>
          <option value="judge" className="text-black">Judge</option>
          <option value="media_team" className="text-black">Media Team</option>
          <option value="coordinator" className="text-black">Coordinator</option>
        </select>
      </div>

      <div className="space-y-3">
        {filtered.map((u) => (
          <div key={u.id} className={cn('rounded-xl border-2 p-4 flex flex-wrap items-center justify-between gap-4', light ? 'bg-white border-[#0D0D0D]' : 'bg-[#17161B] border-[#2E2E2B]')}>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-heading font-bold text-sm">{u.name}</span>
                <StatusBadge label={u.role.replace('_', ' ')} variant="gold" />
                <StatusBadge label={u.status} variant={u.status === 'active' ? 'green' : 'danger'} />
              </div>
              <p className="text-xs opacity-70 mt-1">{u.email} • {u.collegeOrUnit} • Active {u.lastActive}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => showToast(`Simulated password reset link generated for ${u.email}`)}
                className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-3 py-1.5 text-xs cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" /> Reset Password
              </button>
              <button
                type="button"
                onClick={() => toggleUserStatus(u.id)}
                className="rounded-lg border border-current/20 px-3 py-1.5 text-xs cursor-pointer"
              >
                {u.status === 'active' ? 'Disable' : 'Enable'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Create Demo User" light={light}>
        <form onSubmit={handleCreate} className="space-y-3">
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Fictional Email" className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <select value={role} onChange={(e) => setRole(e.target.value as DemoRole)} className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm">
              <option value="college_leader" className="text-black">College Leader</option>
              <option value="judge" className="text-black">Judge</option>
              <option value="media_team" className="text-black">Media Team</option>
              <option value="coordinator" className="text-black">Coordinator</option>
              <option value="super_admin" className="text-black">Super Admin</option>
            </select>
            <input type="text" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="College / Unit" className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="w-full rounded-xl bg-[#38BDF8] text-[#111015] border-2 border-[#0D0D0D] py-2.5 text-xs font-mono font-bold uppercase cursor-pointer">
            Create Account
          </button>
        </form>
      </Modal>
    </div>
  )
}

type IntelCategoryKey = 'junior' | 'senior' | 'general'

const INTEL_CATEGORIES: Array<{ key: IntelCategoryKey; label: string; dot: string; accent: string }> = [
  { key: 'junior', label: 'Junior', dot: '#6CD2F5', accent: 'text-[#6CD2F5]' },
  { key: 'senior', label: 'Senior', dot: '#C9A7F5', accent: 'text-[#C9A7F5]' },
  { key: 'general', label: 'General', dot: '#FCE08B', accent: 'text-[#FCE08B]' },
]

function eventIntelCategory(ev: EventItem): IntelCategoryKey {
  if (ev.ageCategories?.includes('junior')) return 'junior'
  if (ev.ageCategories?.includes('senior')) return 'senior'
  return 'general'
}

function isScorePublished(score: ScoreEntry, ev?: EventItem): boolean {
  return score.status === 'published' || Boolean(ev?.resultsPublished)
}

interface MemberScoreDetail {
  eventId: string
  eventCode: string
  eventTitle: string
  category: IntelCategoryKey
  gateway: string
  codeLetter: string
  totalScore: number
  grade?: string
  position?: number
  pointsAwarded: number
  published: boolean
  status: ScoreEntry['status']
  updatedAt: string
}

interface TopMemberRecord {
  id: string
  displayName: string
  subLabel: string
  collegeId: string
  collegeName: string
  gateway: string
  category: IntelCategoryKey
  totalPoints: number
  publishedPoints: number
  unpublishedPoints: number
  totalScoreSum: number
  eventsCount: number
  breakdown: MemberScoreDetail[]
}

export const AdminIntelligencePage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const events = useFestStore((s) => s.events)
  const scores = useFestStore((s) => s.scores)
  const registrations = useFestStore((s) => s.registrations)
  const participants = useFestStore((s) => s.participants)
  const colleges = useFestStore((s) => s.colleges)
  const appeals = useFestStore((s) => s.appeals)
  const showToast = useFestStore((s) => s.showToast)

  const [categoryFilter, setCategoryFilter] = useState<'all' | IntelCategoryKey>('all')
  const [gatewayFilter, setGatewayFilter] = useState<'all' | string>('all')
  const [explorerQuery, setExplorerQuery] = useState('')
  const [explorerStatus, setExplorerStatus] = useState<'all' | 'published' | 'unpublished' | 'not_entered'>('all')
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [countdown, setCountdown] = useState(15)
  const [syncing, setSyncing] = useState(false)
  const [selectedMember, setSelectedMember] = useState<TopMemberRecord | null>(null)

  const handleRefresh = async (silent = false) => {
    setSyncing(true)
    try {
      await syncFestStateFromSupabase(!silent)
      setCountdown(15)
    } catch {
      if (!silent) showToast('Could not refresh from database right now')
    } finally {
      setSyncing(false)
    }
  }

  useEffect(() => {
    if (!autoRefresh) return
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          void handleRefresh(true)
          return 15
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [autoRefresh])

  const eventMap = useMemo(() => {
    const map = new Map<string, EventItem>()
    events.forEach((ev) => map.set(ev.id, ev))
    return map
  }, [events])

  const collegeMap = useMemo(() => {
    const map = new Map<string, (typeof colleges)[number]>()
    colleges.forEach((c) => map.set(c.id, c))
    return map
  }, [colleges])

  const registrationMap = useMemo(() => {
    const map = new Map<string, (typeof registrations)[number]>()
    registrations.forEach((r) => map.set(r.id, r))
    return map
  }, [registrations])

  const participantMap = useMemo(() => {
    const map = new Map<string, (typeof participants)[number]>()
    participants.forEach((p) => map.set(p.id, p))
    return map
  }, [participants])

  const filteredScores = useMemo(() => {
    return scores.filter((s) => {
      const ev = eventMap.get(s.eventId)
      if (!ev) return false
      if (categoryFilter !== 'all' && eventIntelCategory(ev) !== categoryFilter) return false
      if (gatewayFilter !== 'all' && entryGateway(s, colleges) !== gatewayFilter) return false
      return true
    })
  }, [scores, eventMap, categoryFilter, gatewayFilter, colleges])

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (categoryFilter !== 'all' && eventIntelCategory(ev) !== categoryFilter) return false
      return true
    })
  }, [events, categoryFilter])

  const eventStatusRows = useMemo(() => {
    return filteredEvents.map((ev) => {
      const evScores = scores.filter((s) => {
        if (s.eventId !== ev.id) return false
        if (gatewayFilter !== 'all' && entryGateway(s, colleges) !== gatewayFilter) return false
        return true
      })
      const evRegs = registrations.filter((r) => {
        if (r.eventId !== ev.id) return false
        if (gatewayFilter !== 'all' && entryGateway(r, colleges) !== gatewayFilter) return false
        return true
      })
      const hasScores = evScores.length > 0
      const publishedScoresCount = evScores.filter((s) => isScorePublished(s, ev)).length
      const isPublished = ev.resultsPublished || (hasScores && publishedScoresCount === evScores.length)
      const isWaitingPublish = hasScores && !isPublished
      const isNotEntered = !hasScores
      const cat = eventIntelCategory(ev)
      return {
        event: ev,
        category: cat,
        regCount: evRegs.length,
        scoreCount: evScores.length,
        publishedScoresCount,
        unpublishedScoresCount: evScores.length - publishedScoresCount,
        hasScores,
        isPublished,
        isWaitingPublish,
        isNotEntered,
      }
    })
  }, [filteredEvents, scores, registrations, gatewayFilter, colleges])

  const summary = useMemo(() => {
    const totalEvents = eventStatusRows.length
    const entered = eventStatusRows.filter((r) => r.hasScores).length
    const notEntered = totalEvents - entered
    const published = eventStatusRows.filter((r) => r.isPublished).length
    const waitingPublish = eventStatusRows.filter((r) => r.isWaitingPublish).length
    const entryPct = totalEvents > 0 ? Math.round((entered / totalEvents) * 100) : 0
    const pubPct = totalEvents > 0 ? Math.round((published / totalEvents) * 100) : 0

    const pendingAppeals = appeals.filter((a) => {
      if (a.status !== 'pending' && a.status !== 'under_review') return false
      if (gatewayFilter === 'all') return true
      const col = collegeMap.get(a.collegeId)
      return col ? collegeGateway(col) === gatewayFilter : false
    }).length

    const draftScores = filteredScores.filter((s) => s.status === 'draft').length
    const needsReview = pendingAppeals + draftScores

    const registeredParticipants = new Set<string>()
    registrations.forEach((r) => {
      if (gatewayFilter !== 'all' && entryGateway(r, colleges) !== gatewayFilter) return
      const ev = eventMap.get(r.eventId)
      if (!ev) return
      if (categoryFilter !== 'all' && eventIntelCategory(ev) !== categoryFilter) return
      r.participantIds.forEach((pid) => registeredParticipants.add(pid))
      r.participants?.forEach((p) => registeredParticipants.add(p.id))
    })

    return {
      totalEvents,
      entered,
      notEntered,
      published,
      waitingPublish,
      entryPct,
      pubPct,
      needsReview,
      pendingAppeals,
      draftScores,
      totalRegisteredStudents: registeredParticipants.size || participants.length,
    }
  }, [eventStatusRows, appeals, gatewayFilter, collegeMap, filteredScores, registrations, colleges, eventMap, categoryFilter, participants.length])

  const categoryProgress = useMemo(() => {
    const cats = categoryFilter === 'all' ? INTEL_CATEGORIES : INTEL_CATEGORIES.filter((c) => c.key === categoryFilter)
    return cats.map((cat) => {
      const catEvents = events.filter((ev) => eventIntelCategory(ev) === cat.key)
      let entered = 0
      let published = 0
      let unpublished = 0
      let notEntered = 0

      catEvents.forEach((ev) => {
        const evScores = scores.filter((s) => {
          if (s.eventId !== ev.id) return false
          if (gatewayFilter !== 'all' && entryGateway(s, colleges) !== gatewayFilter) return false
          return true
        })
        if (evScores.length === 0) {
          notEntered += 1
        } else {
          entered += 1
          const allPub = ev.resultsPublished || evScores.every((s) => s.status === 'published')
          if (allPub) {
            published += 1
          } else {
            unpublished += 1
          }
        }
      })

      const total = catEvents.length
      const entryPct = total > 0 ? Math.round((entered / total) * 100) : 0
      const pubPct = total > 0 ? Math.round((published / total) * 100) : 0
      return {
        ...cat,
        total,
        entered,
        notEntered,
        published,
        unpublished,
        entryPct,
        pubPct,
      }
    })
  }, [events, scores, categoryFilter, gatewayFilter, colleges])

  const topMembersByCategory = useMemo(() => {
    const cats = categoryFilter === 'all' ? INTEL_CATEGORIES : INTEL_CATEGORIES.filter((c) => c.key === categoryFilter)
    return cats.map((cat) => {
      const map = new Map<string, TopMemberRecord>()

      scores.forEach((s) => {
        const ev = eventMap.get(s.eventId)
        if (!ev) return
        const evCat = eventIntelCategory(ev)
        if (evCat !== cat.key) return
        const gw = entryGateway(s, colleges)
        if (gatewayFilter !== 'all' && gw !== gatewayFilter) return

        const col = collegeMap.get(s.collegeId)
        const reg = registrationMap.get(s.registrationId)
        const published = isScorePublished(s, ev)

        // Resolve member identity (prefer individual participant, fallback to team/college)
        let memberId = ''
        let displayName = ''
        let subLabel = ''

        if (reg && reg.participantIds.length === 1) {
          const pid = reg.participantIds[0]
          const p = participantMap.get(pid)
          const embedded = reg.participants?.find((ep) => ep.id === pid)
          memberId = `p:${pid}`
          displayName = p?.fullName || embedded?.fullName || reg.teamName || col?.shortName || s.codeLetter
          subLabel = p?.chestNumber || embedded?.chestNumber || s.codeLetter || 'IND'
        } else if (reg && reg.participants && reg.participants.length === 1) {
          const embedded = reg.participants[0]
          memberId = `p:${embedded.id}`
          displayName = embedded.fullName
          subLabel = embedded.chestNumber || s.codeLetter || 'IND'
        } else {
          memberId = `t:${s.collegeId}:${reg?.id ?? s.id}`
          displayName = reg?.teamName || col?.shortName || col?.name || codeLabel(s.codeLetter)
          subLabel = s.codeLetter || 'TEAM'
        }

        const existing = map.get(memberId)
        const detail: MemberScoreDetail = {
          eventId: ev.id,
          eventCode: ev.code,
          eventTitle: ev.title,
          category: evCat,
          gateway: gw,
          codeLetter: s.codeLetter,
          totalScore: s.totalScore,
          grade: s.grade,
          position: s.position,
          pointsAwarded: s.pointsAwarded,
          published,
          status: s.status,
          updatedAt: s.updatedAt,
        }

        if (existing) {
          existing.totalPoints += s.pointsAwarded
          if (published) existing.publishedPoints += s.pointsAwarded
          else existing.unpublishedPoints += s.pointsAwarded
          existing.totalScoreSum += s.totalScore
          existing.eventsCount += 1
          existing.breakdown.push(detail)
        } else {
          map.set(memberId, {
            id: memberId,
            displayName,
            subLabel,
            collegeId: s.collegeId,
            collegeName: col?.name || col?.shortName || 'Unknown College',
            gateway: gw,
            category: evCat,
            totalPoints: s.pointsAwarded,
            publishedPoints: published ? s.pointsAwarded : 0,
            unpublishedPoints: published ? 0 : s.pointsAwarded,
            totalScoreSum: s.totalScore,
            eventsCount: 1,
            breakdown: [detail],
          })
        }
      })

      const members = Array.from(map.values())
        .sort((a, b) => b.totalPoints - a.totalPoints || b.totalScoreSum - a.totalScoreSum)
        .slice(0, 5)

      return {
        ...cat,
        totalScored: map.size,
        members,
      }
    })
  }, [scores, eventMap, colleges, gatewayFilter, categoryFilter, collegeMap, registrationMap, participantMap])

  const explorerRows = useMemo(() => {
    const q = explorerQuery.trim().toLowerCase()
    const rows: Array<{
      key: string
      kind: 'score' | 'missing'
      eventCode: string
      eventTitle: string
      category: IntelCategoryKey
      gateway: string
      codeLetter: string
      collegeName: string
      participantName: string
      totalScore: number | null
      grade?: string
      pointsAwarded: number | null
      statusLabel: string
      statusVariant: 'green' | 'gold' | 'danger'
      isPublished: boolean
    }> = []

    if (explorerStatus !== 'not_entered') {
      filteredScores.forEach((s) => {
        const ev = eventMap.get(s.eventId)
        if (!ev) return
        const published = isScorePublished(s, ev)
        if (explorerStatus === 'published' && !published) return
        if (explorerStatus === 'unpublished' && published) return

        const col = collegeMap.get(s.collegeId)
        const reg = registrationMap.get(s.registrationId)
        const gw = entryGateway(s, colleges)
        const participantName =
          reg?.participants?.map((p) => p.fullName).join(', ') ||
          reg?.participantIds.map((pid) => participantMap.get(pid)?.fullName).filter(Boolean).join(', ') ||
          reg?.teamName ||
          col?.shortName ||
          '—'

        const haystack = `${ev.code} ${ev.title} ${s.codeLetter} ${col?.name ?? ''} ${col?.shortName ?? ''} ${participantName}`.toLowerCase()
        if (q && !haystack.includes(q)) return

        rows.push({
          key: s.id,
          kind: 'score',
          eventCode: ev.code,
          eventTitle: ev.title,
          category: eventIntelCategory(ev),
          gateway: gw,
          codeLetter: s.codeLetter,
          collegeName: col?.shortName || col?.name || '—',
          participantName,
          totalScore: s.totalScore,
          grade: s.grade,
          pointsAwarded: s.pointsAwarded,
          statusLabel: published ? 'Published' : s.status === 'draft' ? 'Draft' : s.status === 'locked' ? 'Locked' : 'Unpublished',
          statusVariant: published ? 'green' : s.status === 'draft' ? 'danger' : 'gold',
          isPublished: published,
        })
      })
    }

    if (explorerStatus === 'all' || explorerStatus === 'not_entered') {
      eventStatusRows
        .filter((r) => r.isNotEntered)
        .forEach((r) => {
          const haystack = `${r.event.code} ${r.event.title} ${r.category} not entered`.toLowerCase()
          if (q && !haystack.includes(q)) return
          rows.push({
            key: `missing-${r.event.id}`,
            kind: 'missing',
            eventCode: r.event.code,
            eventTitle: r.event.title,
            category: r.category,
            gateway: gatewayFilter === 'all' ? 'All' : gatewayFilter,
            codeLetter: '—',
            collegeName: `${r.regCount} entries`,
            participantName: 'Awaiting judge submission',
            totalScore: null,
            pointsAwarded: null,
            statusLabel: 'Not Entered',
            statusVariant: 'danger',
            isPublished: false,
          })
        })
    }

    return rows
  }, [filteredScores, explorerQuery, explorerStatus, eventMap, collegeMap, registrationMap, colleges, participantMap, eventStatusRows, gatewayFilter])

  const handleExportTop5 = () => {
    const headers = ['Category', 'Rank', 'Member / Team', 'Chest / Code', 'College', 'Gateway', 'Total Points', 'Published Points', 'Unpublished Points', 'Events Scored']
    const rows: (string | number)[][] = []
    topMembersByCategory.forEach((group) => {
      group.members.forEach((m, idx) => {
        rows.push([
          group.label,
          idx + 1,
          m.displayName,
          m.subLabel,
          m.collegeName,
          gatewayShort(m.gateway),
          m.totalPoints,
          m.publishedPoints,
          m.unpublishedPoints,
          m.eventsCount,
        ])
      })
    })
    downloadCsvFile('thanafus-intelligence-top5.csv', headers, rows)
    showToast('Exported Category Top 5 CSV')
  }

  const handleExportEvents = () => {
    const headers = ['Event Code', 'Event Title', 'Category', 'Entries', 'Scores Entered', 'Published Scores', 'Unpublished Scores', 'Status']
    const rows = eventStatusRows.map((r) => [
      r.event.code,
      r.event.title,
      r.category,
      r.regCount,
      r.scoreCount,
      r.publishedScoresCount,
      r.unpublishedScoresCount,
      r.isPublished ? 'Published' : r.isWaitingPublish ? 'Waiting Publish' : 'Not Entered',
    ])
    downloadCsvFile('thanafus-intelligence-events.csv', headers, rows)
    showToast('Exported Events Status CSV')
  }

  const surfaceCard = light ? 'tf-card-light' : 'tf-card-dark'
  const subtlePill = light
    ? 'bg-[#EAE6DE] border-[#D8D3C8] text-[#1D1B18]'
    : 'bg-white/[0.04] border-white/10 text-white'

  const rankBadgeStyle = (idx: number) => {
    if (idx === 0) return 'bg-[#FCE08B] text-[#161518] border-[#F4C44E]'
    if (idx === 1) return 'bg-[#C9A7F5] text-[#161518] border-[#B285EE]'
    if (idx === 2) return 'bg-[#F8C89B] text-[#161518] border-[#E8A568]'
    return light ? 'bg-[#E5E1D8] text-[#35322D] border-[#CFC9BC]' : 'bg-white/[0.08] text-white/80 border-white/10'
  }

  return (
    <div className="space-y-5">
      {/* Confidential Top Intelligence Banner */}
      <div
        className={cn(
          'rounded-3xl p-5 sm:p-6 border relative overflow-hidden',
          light
            ? 'bg-gradient-to-br from-[#1C1D24] via-[#191B26] to-[#13141B] text-[#F5F3EE] border-black/15 shadow-lg'
            : 'bg-gradient-to-br from-[#181822] via-[#14151D] to-[#0F1016] text-white border-white/10 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]'
        )}
      >
        <div className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-[#C9A7F5]/15 blur-3xl" />
        <div className="pointer-events-none absolute right-24 -bottom-20 w-56 h-56 rounded-full bg-[#6CD2F5]/12 blur-3xl" />

        <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-200 px-3 py-1 text-[10px] font-semibold tracking-wider uppercase">
                <ShieldAlert className="w-3 h-3" />
                Admin Intelligence Center — Confidential
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCE08B]/15 border border-[#FCE08B]/35 text-[#FCE08B] px-3 py-1 text-[10px] font-semibold tracking-wider uppercase">
                <Clock className="w-3 h-3" />
                Includes Real Unpublished Saved Scores
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#6CD2F5]/15 border border-[#6CD2F5]/30 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-[#6CD2F5]" />
              </div>
              <div>
                <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Result Intelligence Center
                </h1>
                <p className="text-xs text-white/65 mt-0.5">
                  Live Internal Result Monitor • Category Top 5 Score Analytics • Judge Entry Status
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAutoRefresh((v) => !v)
                setCountdown(15)
              }}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition cursor-pointer',
                autoRefresh
                  ? 'bg-[#7FE5A8]/15 border-[#7FE5A8]/35 text-[#7FE5A8]'
                  : 'bg-white/[0.06] border-white/15 text-white/75'
              )}
            >
              <span className={cn('w-2 h-2 rounded-full', autoRefresh ? 'bg-[#7FE5A8] animate-pulse' : 'bg-white/40')} />
              {autoRefresh ? `Auto-Refresh: ${countdown}s` : 'Auto-Refresh: Paused'}
            </button>

            <button
              type="button"
              onClick={() => void handleRefresh(false)}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-2 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', syncing && 'animate-spin')} />
              Refresh Now
            </button>

            <button
              type="button"
              onClick={handleExportTop5}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-2 text-xs font-semibold text-white transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Top 5
            </button>

            <button
              type="button"
              onClick={handleExportEvents}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C9A7F5] hover:bg-[#d5b9f7] text-[#14151C] px-3.5 py-2 text-xs font-bold transition cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Export Events
            </button>
          </div>
        </div>
      </div>

      {/* 6 Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className={cn(surfaceCard, 'p-4 flex flex-col justify-between min-h-[118px]')}>
          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider opacity-65">
            <span>Total Events</span>
            <Layers className="w-3.5 h-3.5 opacity-60" />
          </div>
          <div className="flex items-end justify-between gap-2 mt-2">
            <span className="font-heading text-3xl font-bold tabular-nums">
              <AnimatedNumber value={summary.totalEvents} />
            </span>
            <span className="text-[11px] opacity-55 mb-1">Fest</span>
          </div>
          <p className="text-[11px] opacity-60 mt-1.5">{summary.totalRegisteredStudents} students registered</p>
        </div>

        <div className={cn(surfaceCard, 'p-4 flex flex-col justify-between min-h-[118px] border-[#6CD2F5]/25')}>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6CD2F5]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Results Entered</span>
          </div>
          <div className="flex items-end justify-between gap-2 mt-2">
            <span className="font-heading text-3xl font-bold tabular-nums text-[#6CD2F5]">
              <AnimatedNumber value={summary.entered} />
            </span>
            <span className="text-xs font-semibold text-[#6CD2F5] mb-1">{summary.entryPct}%</span>
          </div>
          <div className={cn('h-1.5 rounded-full overflow-hidden mt-2', light ? 'bg-black/10' : 'bg-white/10')}>
            <div className="h-full rounded-full bg-[#6CD2F5] transition-all duration-500" style={{ width: `${summary.entryPct}%` }} />
          </div>
        </div>

        <div className={cn(surfaceCard, 'p-4 flex flex-col justify-between min-h-[118px] border-rose-400/25')}>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-rose-400">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Not Entered</span>
          </div>
          <div className="flex items-end justify-between gap-2 mt-2">
            <span className="font-heading text-3xl font-bold tabular-nums text-rose-400">
              <AnimatedNumber value={summary.notEntered} />
            </span>
            <span className="text-[11px] font-semibold text-rose-400/85 mb-1">Pending Work</span>
          </div>
          <p className="text-[11px] text-rose-400/80 mt-1.5">{summary.notEntered} events missing</p>
        </div>

        <div className={cn(surfaceCard, 'p-4 flex flex-col justify-between min-h-[118px] border-[#7FE5A8]/25')}>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#7FE5A8]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Published</span>
          </div>
          <div className="flex items-end justify-between gap-2 mt-2">
            <span className="font-heading text-3xl font-bold tabular-nums text-[#7FE5A8]">
              <AnimatedNumber value={summary.published} />
            </span>
            <span className="text-xs font-semibold text-[#7FE5A8] mb-1">{summary.pubPct}%</span>
          </div>
          <div className={cn('h-1.5 rounded-full overflow-hidden mt-2', light ? 'bg-black/10' : 'bg-white/10')}>
            <div className="h-full rounded-full bg-[#7FE5A8] transition-all duration-500" style={{ width: `${summary.pubPct}%` }} />
          </div>
        </div>

        <div className={cn(surfaceCard, 'p-4 flex flex-col justify-between min-h-[118px] border-[#FCE08B]/25')}>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#FCE08B]">
            <Clock className="w-3.5 h-3.5" />
            <span>Waiting Publish</span>
          </div>
          <div className="flex items-end justify-between gap-2 mt-2">
            <span className="font-heading text-3xl font-bold tabular-nums text-[#FCE08B]">
              <AnimatedNumber value={summary.waitingPublish} />
            </span>
            <span className="text-[11px] font-semibold text-[#FCE08B]/85 mb-1">Admin Action</span>
          </div>
          <p className="text-[11px] opacity-65 mt-1.5">Entered &amp; ready to publish</p>
        </div>

        <div className={cn(surfaceCard, 'p-4 flex flex-col justify-between min-h-[118px] border-[#C9A7F5]/25')}>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#C9A7F5]">
            <Eye className="w-3.5 h-3.5" />
            <span>Needs Review</span>
          </div>
          <div className="flex items-end justify-between gap-2 mt-2">
            <span className="font-heading text-3xl font-bold tabular-nums text-[#C9A7F5]">
              <AnimatedNumber value={summary.needsReview} />
            </span>
            <span className="text-[11px] font-semibold text-[#C9A7F5]/85 mb-1">Pending/Flags</span>
          </div>
          <p className="text-[11px] opacity-65 mt-1.5">
            {summary.pendingAppeals} appeals • {summary.draftScores} drafts
          </p>
        </div>
      </div>

      {/* Category & Gateway Filter Pills */}
      <div className={cn(surfaceCard, 'p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3')}>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">
          <span className="text-[10px] font-semibold uppercase tracking-wider opacity-55 mr-1 shrink-0">Category:</span>
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={cn(
              'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer',
              categoryFilter === 'all'
                ? 'bg-[#6CD2F5] text-[#14151C] border-transparent'
                : subtlePill
            )}
          >
            All Categories
          </button>
          {INTEL_CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategoryFilter(cat.key)}
              className={cn(
                'shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer',
                categoryFilter === cat.key
                  ? 'bg-[#C9A7F5] text-[#14151C] border-transparent'
                  : subtlePill
              )}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: categoryFilter === cat.key ? '#14151C' : cat.dot }} />
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">
          <span className="text-[10px] font-semibold uppercase tracking-wider opacity-55 mr-1 shrink-0">Gateway:</span>
          <button
            type="button"
            onClick={() => setGatewayFilter('all')}
            className={cn(
              'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border transition cursor-pointer',
              gatewayFilter === 'all'
                ? 'bg-[#FCE08B] text-[#14151C] border-transparent'
                : subtlePill
            )}
          >
            All Gateways
          </button>
          {GATEWAYS.map((gw) => (
            <button
              key={gw}
              type="button"
              onClick={() => setGatewayFilter(gw)}
              className={cn(
                'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border transition cursor-pointer',
                gatewayFilter === gw
                  ? 'bg-[#FCE08B] text-[#14151C] border-transparent'
                  : subtlePill
              )}
            >
              {gatewayShort(gw)}
            </button>
          ))}
        </div>
      </div>

      {/* Category Result Progress & Completion */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#6CD2F5]" />
            Category Result Progress &amp; Completion
          </h2>
          <span className="text-[11px] opacity-60">Real database counts per division</span>
        </div>

        <div className={cn('grid grid-cols-1 gap-4', categoryProgress.length === 1 ? 'md:grid-cols-1 max-w-xl' : 'md:grid-cols-3')}>
          {categoryProgress.map((cat) => (
            <div key={cat.key} className={cn(surfaceCard, 'p-5 space-y-4')}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.dot }} />
                  <h3 className="font-heading text-lg font-bold">{cat.label}</h3>
                </div>
                <span className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-semibold', subtlePill)}>
                  {cat.total} Events
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className={cn('rounded-2xl p-3 border', light ? 'bg-[#EAE6DE]/75 border-[#DAD5CA]' : 'bg-white/[0.03] border-white/[0.07]')}>
                  <p className="text-[10px] opacity-60">Entered</p>
                  <p className="font-heading text-xl font-bold text-[#6CD2F5] mt-0.5 tabular-nums">{cat.entered}</p>
                </div>
                <div className={cn('rounded-2xl p-3 border', light ? 'bg-[#EAE6DE]/75 border-[#DAD5CA]' : 'bg-white/[0.03] border-white/[0.07]')}>
                  <p className="text-[10px] opacity-60">Not Entered</p>
                  <p className="font-heading text-xl font-bold text-rose-400 mt-0.5 tabular-nums">{cat.notEntered}</p>
                </div>
                <div className={cn('rounded-2xl p-3 border', light ? 'bg-[#EAE6DE]/75 border-[#DAD5CA]' : 'bg-white/[0.03] border-white/[0.07]')}>
                  <p className="text-[10px] opacity-60">Published</p>
                  <p className="font-heading text-xl font-bold text-[#7FE5A8] mt-0.5 tabular-nums">{cat.published}</p>
                </div>
                <div className={cn('rounded-2xl p-3 border', light ? 'bg-[#EAE6DE]/75 border-[#DAD5CA]' : 'bg-white/[0.03] border-white/[0.07]')}>
                  <p className="text-[10px] opacity-60">Unpublished</p>
                  <p className="font-heading text-xl font-bold text-[#FCE08B] mt-0.5 tabular-nums">{cat.unpublished}</p>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="opacity-70">Entry Progress</span>
                    <span className="font-semibold text-[#6CD2F5] tabular-nums">{cat.entryPct}%</span>
                  </div>
                  <div className={cn('h-1.5 rounded-full overflow-hidden', light ? 'bg-black/10' : 'bg-white/10')}>
                    <div className="h-full rounded-full bg-[#6CD2F5] transition-all duration-500" style={{ width: `${cat.entryPct}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="opacity-70">Publication Progress</span>
                    <span className="font-semibold text-[#7FE5A8] tabular-nums">{cat.pubPct}%</span>
                  </div>
                  <div className={cn('h-1.5 rounded-full overflow-hidden', light ? 'bg-black/10' : 'bg-white/10')}>
                    <div className="h-full rounded-full bg-[#7FE5A8] transition-all duration-500" style={{ width: `${cat.pubPct}%` }} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Category Top 5 Members (Internal Real Score) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-base font-bold flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#FCE08B]" />
              Category Top 5 Members (Internal Real Score)
            </h2>
            <p className="text-xs opacity-60 mt-0.5">
              Ranked by authoritative accumulated score from all entered events. Click any member to view full event breakdown.
            </p>
          </div>
          <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold', light ? 'bg-[#F5E8B8]/70 border-[#E8D28C] text-[#4A3B08]' : 'bg-[#FCE08B]/10 border-[#FCE08B]/25 text-[#FCE08B]')}>
            <Sparkles className="w-3 h-3" />
            Shows Published + Unpublished internal scores
          </span>
        </div>

        {topMembersByCategory.map((group) => (
          <div key={group.key} className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: group.dot }} />
              <span>{group.label} Top 5</span>
              <span className="opacity-50 font-normal normal-case">({group.totalScored} members scored)</span>
            </div>

            {group.members.length === 0 ? (
              <div className={cn(surfaceCard, 'p-5 text-xs opacity-65 flex items-center justify-between')}>
                <span>No entered scores yet for {group.label}{gatewayFilter !== 'all' ? ` in ${gatewayShort(gatewayFilter)}` : ''}.</span>
                <span className="text-[11px] opacity-60">Waiting for judge entries</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                {group.members.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMember(m)}
                    className={cn(
                      surfaceCard,
                      'p-4 text-left flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer group',
                      idx === 0 && 'ring-1 ring-[#FCE08B]/40'
                    )}
                  >
                    <div className="space-y-2.5 w-full">
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold', rankBadgeStyle(idx))}>
                          {idx === 0 && <Trophy className="w-3 h-3" />}
                          #{idx + 1}
                        </span>
                        <span className={cn('rounded-md border px-2 py-0.5 text-[10px] font-semibold opacity-75 truncate max-w-[90px]', subtlePill)}>
                          {m.subLabel}
                        </span>
                      </div>

                      <div>
                        <p className="font-heading font-bold text-sm leading-snug line-clamp-1 group-hover:text-[#6CD2F5] transition-colors">
                          {m.displayName}
                        </p>
                        <p className="text-[11px] opacity-60 mt-0.5 flex items-center gap-1.5 line-clamp-1">
                          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: group.dot }} />
                          <span className="truncate">{m.collegeName}</span>
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 w-full">
                      <div className="flex items-end justify-between border-t border-current/10 pt-2.5">
                        <span className="text-[11px] opacity-60">Total Score:</span>
                        <span className="font-heading text-xl font-bold tabular-nums leading-none">
                          {m.totalPoints} <span className="text-[11px] font-normal opacity-60">pts</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 text-[10px] font-semibold tabular-nums">
                        <div className={cn('rounded-lg px-2 py-1 flex items-center justify-between', light ? 'bg-[#D7F0E0] text-[#14472B]' : 'bg-[#7FE5A8]/12 text-[#7FE5A8]')}>
                          <span className="opacity-75">Pub</span>
                          <span>{m.publishedPoints} pts</span>
                        </div>
                        <div className={cn('rounded-lg px-2 py-1 flex items-center justify-between', light ? 'bg-[#F5E8B8] text-[#4A3B08]' : 'bg-[#FCE08B]/12 text-[#FCE08B]')}>
                          <span className="opacity-75">Unpub</span>
                          <span>{m.unpublishedPoints} pts</span>
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Searchable Result Explorer */}
      <div className={cn(surfaceCard, 'p-5 space-y-4')}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-base font-bold">Searchable Result Explorer</h2>
            <p className="text-xs opacity-60 mt-0.5">
              Inspect both published, unpublished (internal), and missing events in real time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 sm:flex-none">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="text"
                value={explorerQuery}
                onChange={(e) => setExplorerQuery(e.target.value)}
                placeholder="Search event, code, student, college..."
                className={cn(
                  'w-full rounded-full border pl-8 pr-3.5 py-2 text-xs outline-none transition',
                  light
                    ? 'bg-[#EAE6DE] border-[#D5CFC2] text-[#1D1B18] placeholder:text-[#6B675E] focus:border-[#6CD2F5]'
                    : 'bg-white/[0.04] border-white/10 text-white placeholder:text-white/40 focus:border-[#6CD2F5]/60'
                )}
              />
            </div>

            {(['all', 'published', 'unpublished', 'not_entered'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setExplorerStatus(st)}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer',
                  explorerStatus === st
                    ? st === 'published'
                      ? 'bg-[#7FE5A8] text-[#14151C] border-transparent'
                      : st === 'unpublished'
                        ? 'bg-[#FCE08B] text-[#14151C] border-transparent'
                        : st === 'not_entered'
                          ? 'bg-rose-400 text-[#14151C] border-transparent'
                          : 'bg-[#6CD2F5] text-[#14151C] border-transparent'
                    : subtlePill
                )}
              >
                {st === 'all' ? 'All' : st === 'published' ? 'Published' : st === 'unpublished' ? 'Unpublished' : 'Not Entered'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[420px] overflow-y-auto rounded-2xl border border-current/10">
          <table className="w-full text-left border-collapse text-xs">
            <thead className={cn('sticky top-0 z-10 text-[10px] uppercase tracking-wider opacity-70', light ? 'bg-[#E6E2D9]' : 'bg-[#1D1E26]')}>
              <tr>
                <th className="py-2.5 px-3 font-semibold">Event</th>
                <th className="py-2.5 px-3 font-semibold">Category</th>
                <th className="py-2.5 px-3 font-semibold">Gateway</th>
                <th className="py-2.5 px-3 font-semibold">Code</th>
                <th className="py-2.5 px-3 font-semibold">Participant / College</th>
                <th className="py-2.5 px-3 font-semibold text-right">Score</th>
                <th className="py-2.5 px-3 font-semibold text-right">Points</th>
                <th className="py-2.5 px-3 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/8">
              {explorerRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center opacity-55">
                    No matching results found for the active filters.
                  </td>
                </tr>
              ) : (
                explorerRows.map((row) => (
                  <tr
                    key={row.key}
                    className={cn(
                      'transition-colors',
                      light ? 'hover:bg-black/[0.03]' : 'hover:bg-white/[0.03]'
                    )}
                  >
                    <td className="py-2.5 px-3">
                      <p className="font-semibold leading-tight">{row.eventTitle}</p>
                      <p className="text-[10px] opacity-55 mt-0.5">{row.eventCode}</p>
                    </td>
                    <td className="py-2.5 px-3 capitalize opacity-80">{row.category}</td>
                    <td className="py-2.5 px-3 opacity-80">{row.gateway === 'All' ? 'All' : gatewayShort(row.gateway)}</td>
                    <td className="py-2.5 px-3 font-semibold">{row.codeLetter}</td>
                    <td className="py-2.5 px-3">
                      <p className="font-medium leading-tight">{row.participantName}</p>
                      <p className="text-[10px] opacity-55 mt-0.5">{row.collegeName}</p>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold">
                      {row.totalScore !== null ? (
                        <>
                          {row.totalScore}
                          {row.grade ? <span className="ml-1 opacity-60 font-normal">({row.grade})</span> : null}
                        </>
                      ) : (
                        <span className="opacity-40">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">
                      {row.pointsAwarded !== null ? (
                        <span className={row.isPublished ? 'text-[#7FE5A8]' : 'text-[#FCE08B]'}>+{row.pointsAwarded}</span>
                      ) : (
                        <span className="opacity-40">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <StatusBadge label={row.statusLabel} variant={row.statusVariant} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Member Score Breakdown Modal */}
      <Modal
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title={selectedMember ? `${selectedMember.displayName} — Full Score Breakdown` : ''}
        subtitle={
          selectedMember
            ? `${selectedMember.collegeName} • ${gatewayShort(selectedMember.gateway)} • ${selectedMember.category.toUpperCase()}`
            : undefined
        }
        light={light}
        maxWidth="max-w-2xl"
        sheetOnMobile
      >
        {selectedMember && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className={cn('rounded-2xl p-3.5 border', light ? 'bg-[#EAE6DE] border-[#D5CFC2]' : 'bg-white/[0.04] border-white/10')}>
                <p className="text-[10px] uppercase tracking-wider opacity-60">Total Internal</p>
                <p className="font-heading text-2xl font-bold mt-0.5 tabular-nums">{selectedMember.totalPoints} pts</p>
              </div>
              <div className={cn('rounded-2xl p-3.5 border', light ? 'bg-[#D7F0E0] border-[#B4DFC4] text-[#14472B]' : 'bg-[#7FE5A8]/10 border-[#7FE5A8]/25 text-[#7FE5A8]')}>
                <p className="text-[10px] uppercase tracking-wider opacity-75">Published</p>
                <p className="font-heading text-2xl font-bold mt-0.5 tabular-nums">{selectedMember.publishedPoints} pts</p>
              </div>
              <div className={cn('rounded-2xl p-3.5 border', light ? 'bg-[#F5E8B8] border-[#E5CF82] text-[#4A3B08]' : 'bg-[#FCE08B]/10 border-[#FCE08B]/25 text-[#FCE08B]')}>
                <p className="text-[10px] uppercase tracking-wider opacity-75">Unpublished</p>
                <p className="font-heading text-2xl font-bold mt-0.5 tabular-nums">{selectedMember.unpublishedPoints} pts</p>
              </div>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {selectedMember.breakdown.map((item, idx) => (
                <div
                  key={`${item.eventId}-${item.codeLetter}-${idx}`}
                  className={cn(
                    'rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs',
                    light ? 'bg-[#EAE6DE]/60 border-[#D5CFC2]' : 'bg-white/[0.03] border-white/10'
                  )}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{item.eventTitle}</span>
                      <StatusBadge
                        label={item.published ? 'Published' : `Unpublished (${item.status})`}
                        variant={item.published ? 'green' : 'gold'}
                      />
                    </div>
                    <p className="text-[11px] opacity-65 mt-0.5">
                      {item.eventCode} • {codeLabel(item.codeLetter)} • {gatewayShort(item.gateway)}
                      {item.position ? ` • Place #${item.position}` : ''}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-heading text-base font-bold">
                      +{item.pointsAwarded} pts
                    </p>
                    <p className="text-[11px] opacity-65">
                      Score {item.totalScore}{item.grade ? ` • Grade ${item.grade}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export const AdminCertificatesPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const certificates = useFestStore((s) => s.certificates)
  const issueCertificate = useFestStore((s) => s.issueCertificate)
  const showToast = useFestStore((s) => s.showToast)

  const [recipientName, setRecipientName] = useState('')
  const [collegeName, setCollegeName] = useState('Al-Qalam College')
  const [eventTitle, setEventTitle] = useState('Classical Vocal Solo')
  const [type, setType] = useState<'winner' | 'participation' | 'volunteer'>('winner')

  const handleIssue = (e: React.FormEvent) => {
    e.preventDefault()
    if (!recipientName.trim()) return
    issueCertificate({
      type,
      recipientName,
      collegeName,
      eventTitle,
      positionOrRole: type === 'winner' ? 'First Place • Grade A' : type === 'volunteer' ? 'Committee Lead' : 'Participant',
    })
    setRecipientName('')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">Certificate Management &amp; Templates</h1>
          <p className="text-xs opacity-70 mt-1">Issue individual or bulk winner, participation, and volunteer certificates.</p>
        </div>
        <button
          type="button"
          onClick={() => showToast(`Simulated bulk generation for ${certificates.length} certificates`)}
          className="rounded-xl bg-[#38BDF8] text-[#111015] border-2 border-[#0D0D0D] px-4 py-2 text-xs font-mono font-bold uppercase cursor-pointer"
        >
          Bulk Generate (Simulated)
        </button>
      </div>

      <form onSubmit={handleIssue} className={cn('rounded-xl border-2 p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end', light ? 'bg-white border-[#0D0D0D]' : 'bg-[#17161B] border-[#2E2E2B]')}>
        <input type="text" required value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Recipient Name" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
        <input type="text" value={collegeName} onChange={(e) => setCollegeName(e.target.value)} placeholder="College" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
        <input type="text" value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="Event / Committee" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
        <select value={type} onChange={(e) => setType(e.target.value as 'winner' | 'participation' | 'volunteer')} className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs">
          <option value="winner" className="text-black">Winner</option>
          <option value="participation" className="text-black">Participation</option>
          <option value="volunteer" className="text-black">Volunteer</option>
        </select>
        <button type="submit" className="rounded-lg bg-[#2E4DFF] text-white px-4 py-2 text-xs font-mono font-bold uppercase cursor-pointer">Issue Certificate</button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {certificates.map((c) => (
          <div key={c.id} className="rounded-xl border-2 border-[#38BDF8] bg-[#131216] text-[#F5F2EA] p-5 flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#38BDF8]" />
                <span className="font-mono text-xs text-[#38BDF8]">{c.verificationCode}</span>
                <StatusBadge label={c.type} variant="gold" />
              </div>
              <h3 className="font-heading font-bold text-lg mt-1">{c.recipientName}</h3>
              <p className="text-xs text-[#8E8E86]">{c.collegeName} • {c.eventTitle} ({c.positionOrRole})</p>
            </div>
            <button type="button" onClick={() => showToast(`Simulated PDF preview: ${c.verificationCode}`)} className="rounded-lg border border-[#38BDF8] text-[#38BDF8] px-3 py-1.5 text-xs font-mono cursor-pointer">
              Preview
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export const AdminCommitteesSupportPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const committees = useFestStore((s) => s.committees)
  const tickets = useFestStore((s) => s.tickets)
  const resolveTicket = useFestStore((s) => s.resolveTicket)
  const card = cn('rounded-xl border-2 p-5', light ? 'bg-white border-[#0D0D0D]' : 'bg-[#17161B] border-[#2E2E2B]')

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-2xl font-bold">Committees, Support Tickets &amp; Branding</h1>
        <p className="text-xs opacity-70 mt-1">Manage the 8 operational committees and resolve support tickets from leaders &amp; volunteers.</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {committees.map((c) => (
          <div key={c.id} className={card}>
            <Users className="w-4 h-4 text-[#38BDF8] mb-2" />
            <p className="font-heading font-bold text-sm">{c.name}</p>
            <p className="text-xs opacity-70">{c.leadName} • {c.memberCount} vols</p>
          </div>
        ))}
      </div>

      <div className={card}>
        <h2 className="font-heading font-bold mb-4 flex items-center gap-2"><Ticket className="w-4 h-4 text-[#FF4D2E]" /> Support Tickets Queue</h2>
        <div className="space-y-3">
          {tickets.map((t) => (
            <div key={t.id} className="rounded-lg border border-current/15 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <StatusBadge label={t.priority} variant={t.priority === 'high' ? 'danger' : 'gold'} />
                  <StatusBadge label={t.status} variant={t.status === 'resolved' ? 'green' : 'terracotta'} />
                </div>
                <p className="font-semibold text-sm mt-1.5">{t.subject}</p>
                <p className="text-xs opacity-70">{t.fromName} • {t.createdAt}</p>
              </div>
              {t.status === 'open' && (
                <button
                  type="button"
                  onClick={() => resolveTicket(t.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 text-[#111015] px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <h2 className="font-heading font-bold mb-2 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#38BDF8]" /> Theme &amp; Branding Status</h2>
        <p className="text-xs opacity-75">Current active theme: <strong>Kinetic Festival Poster (Temporary Phase 01)</strong>. Centralized tokens allow full Phase 02 rebranding without rewriting application logic.</p>
      </div>
    </div>
  )
}

export const AdminParticipationLimitsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const participationLimits = useFestStore((s) => s.participationLimits)
  const updateParticipationLimits = useFestStore((s) => s.updateParticipationLimits)

  const [maxInd, setMaxInd] = useState(participationLimits.maxIndividualPerStudent)
  const [maxGrp, setMaxGrp] = useState(participationLimits.maxGroupPerStudent)
  const [maxHifz, setMaxHifz] = useState(participationLimits.maxHifzPerStudent)
  const [maxCol, setMaxCol] = useState(participationLimits.maxEntriesPerCollegePerItem)
  const [cats, setCats] = useState(participationLimits.categories)

  const card = cn(
    'rounded-2xl border p-5 sm:p-6 space-y-4',
    light ? 'bg-white border-slate-200' : 'bg-[#17161B]/95 border-white/10'
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/admin" className="text-xs font-semibold text-slate-400 hover:text-white transition">
            ← Back to Dashboard
          </Link>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold mt-1">
            Participation Limits Management
          </h1>
          <p className="text-xs opacity-70 mt-1">
            Set maximum number of participations per participant based on category, event type, and participation type.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#1D9FD8]/30 bg-[#191820] p-5 space-y-2 text-xs">
        <p className="font-bold text-[#38BDF8] flex items-center gap-1.5">
          <Info className="w-4 h-4" /> How it works:
        </p>
        <ul className="space-y-1 text-slate-300 list-disc list-inside">
          <li>Set limits for each category (Junior, Senior, General) and global student rules.</li>
          <li>Official THANAFUS 7.0 Rules: Max 4 Individual items, Max 3 Group items, Max 1 Hifz item per student, Max 1 entry per college per item.</li>
          <li>When a college leader registers a participant, the system strictly validates and blocks exceeding these limits.</li>
          <li>Set to 0 to allow unlimited participations for that rule.</li>
        </ul>
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#F4A629]">
              THANAFUS 7.0 Global Participation Rules
            </h2>
            <p className="text-xs opacity-65">Enforced across all 28 programs and 40 colleges</p>
          </div>
          <button
            type="button"
            onClick={() =>
              updateParticipationLimits({
                maxIndividualPerStudent: maxInd,
                maxGroupPerStudent: maxGrp,
                maxHifzPerStudent: maxHifz,
                maxEntriesPerCollegePerItem: maxCol,
                categories: cats,
              })
            }
            className="rounded-xl bg-[#F4A629] hover:brightness-110 text-[#111015] px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Save className="w-3.5 h-3.5" /> Save All Limits
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Max Individual / Student', val: maxInd, set: setMaxInd },
            { label: 'Max Group / Student', val: maxGrp, set: setMaxGrp },
            { label: 'Max Hifz Items / Student', val: maxHifz, set: setMaxHifz },
            { label: 'Max Entries / College / Item', val: maxCol, set: setMaxCol },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-current/15 bg-white/[0.03] p-4 space-y-2">
              <label className="block text-xs font-semibold opacity-80">{item.label}</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={item.val}
                  onChange={(e) => item.set(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-current/20 bg-transparent px-3 py-2 text-sm font-bold"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateParticipationLimits({
                      maxIndividualPerStudent: maxInd,
                      maxGroupPerStudent: maxGrp,
                      maxHifzPerStudent: maxHifz,
                      maxEntriesPerCollegePerItem: maxCol,
                    })
                  }
                  className="rounded-lg bg-[#F4A629] text-[#111015] px-3 py-2 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Save className="w-3 h-3" /> Save
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {(['junior', 'senior', 'general'] as const).map((catKey) => {
        const title =
          catKey === 'junior'
            ? 'Junior Category (11 Items — All Individual)'
            : catKey === 'senior'
              ? 'Senior Category (10 Items — All Individual)'
              : 'General Category (7 Items — 6 Team + 1 Individual)'
        const c = cats[catKey]
        const updateCat = (field: keyof typeof c, value: number) =>
          setCats((prev) => ({
            ...prev,
            [catKey]: { ...prev[catKey], [field]: Math.max(0, value) },
          }))

        return (
          <div key={catKey} className={card}>
            <h3 className="font-heading text-lg font-bold">{title}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { label: 'Stage — Individual Limit', field: 'stageIndividual' as const, val: c.stageIndividual },
                { label: 'Stage — Group Limit', field: 'stageGroup' as const, val: c.stageGroup },
                { label: 'Non-Stage — Individual Limit', field: 'nonStageIndividual' as const, val: c.nonStageIndividual },
                { label: 'Non-Stage — Group Limit', field: 'nonStageGroup' as const, val: c.nonStageGroup },
              ].map((f) => (
                <div key={f.field} className="rounded-xl border border-current/15 bg-white/[0.03] p-3.5 space-y-2">
                  <label className="block text-xs font-semibold opacity-75">{f.label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={f.val}
                      onChange={(e) => updateCat(f.field, Number(e.target.value))}
                      className="w-full rounded-lg border border-current/20 bg-transparent px-3 py-2 text-sm font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => updateParticipationLimits({ categories: cats })}
                      className="rounded-lg bg-[#F4A629] text-[#111015] px-3 py-2 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Save className="w-3 h-3" /> Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
