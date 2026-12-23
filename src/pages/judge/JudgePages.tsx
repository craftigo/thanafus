import React, { useMemo, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, CheckCircle2, Lock, MessageSquare, Phone, Save, Search, User } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { cn } from '@/utils/cn'
import { codeLabel } from '@/utils/participantCodes'

type GradeVal = '' | 'A' | 'B' | 'C'

const GRADE_POINTS: Record<GradeVal, number> = { '': 0, A: 5, B: 3, C: 1 }

const JudgeCommandCenter: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const [searchParams] = useSearchParams()
  const judges = useFestStore((s) => s.judges)
  const currentJudgeId = useFestStore((s) => s.currentJudgeId)
  const events = useFestStore((s) => s.events)
  const registrations = useFestStore((s) => s.registrations)
  const colleges = useFestStore((s) => s.colleges)
  const scores = useFestStore((s) => s.scores)
  // A score the shared database has not accepted yet: shown on the row, never dropped.
  const pendingScores = useFestStore((s) => s.pendingScores)
  const venues = useFestStore((s) => s.venues)
  const saveScore = useFestStore((s) => s.saveScore)
  const lockEventScores = useFestStore((s) => s.lockEventScores)
  const showToast = useFestStore((s) => s.showToast)

  const judge = judges.find((j) => j.id === currentJudgeId) ?? judges[0]

  const [query, setQuery] = useState('')
  const [judgeNameByEvent, setJudgeNameByEvent] = useState<Record<string, string>>({})
  const [judgePhoneByEvent, setJudgePhoneByEvent] = useState<Record<string, string>>({})
  const [gatewayFilter, setGatewayFilter] = useState<string>('all')
  const [catFilter, setCatFilter] = useState<'all' | 'junior' | 'senior' | 'general'>('all')
  const [typeFilter, setTypeFilter] = useState<'all' | 'stage' | 'off_stage' | 'individual' | 'group'>('all')
  const [selectedEventId, setSelectedEventId] = useState<string>(searchParams.get('event') || events[0]?.id || '')

  const [gradeDraft, setGradeDraft] = useState<Record<string, GradeVal>>({})
  const [posDraft, setPosDraft] = useState<Record<string, '' | '1' | '2' | '3'>>({})
  const [feedback, setFeedback] = useState('')

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase()
    return events.filter((ev) => {
      if (q && !ev.title.toLowerCase().includes(q) && !ev.code.toLowerCase().includes(q)) return false
      if (catFilter !== 'all' && !ev.ageCategories.includes(catFilter)) return false
      if (typeFilter === 'stage' && ev.stageType !== 'stage') return false
      if (typeFilter === 'off_stage' && ev.stageType !== 'off_stage') return false
      if (typeFilter === 'individual' && ev.participationType !== 'individual') return false
      if (typeFilter === 'group' && ev.participationType !== 'group') return false
      return true
    })
  }, [events, query, catFilter, typeFilter])

  const event = events.find((e) => e.id === selectedEventId) ?? filteredEvents[0] ?? events[0]
  if (!event) {
    return <div className="p-8 text-sm text-[#5C5B63]">No programs loaded yet.</div>
  }

  const resolveRegGateway = (r: (typeof registrations)[number]) =>
    r.gateway || colleges.find((c) => c.id === r.collegeId)?.district || 'Gateway 1 · Azhiyur'

  const venue = venues.find((v) => v.id === event.venueId)
  const entries = registrations.filter(
    (r) =>
      r.eventId === event.id &&
      r.status !== 'rejected' &&
      (gatewayFilter === 'all' || resolveRegGateway(r) === gatewayFilter)
  )
  const entryIds = new Set(entries.map((e) => e.id))
  const isLocked =
    event.resultsPublished ||
    (entries.length > 0 &&
      scores.some(
        (s) =>
          s.eventId === event.id &&
          entryIds.has(s.registrationId) &&
          (s.status === 'locked' || s.status === 'published')
      ))

  const calcPoints = (grade: GradeVal, pos: '' | '1' | '2' | '3') => {
    const gp = GRADE_POINTS[grade] || 0
    const pMap =
      event.participationType === 'group'
        ? { '': 0, '1': 10, '2': 5, '3': 3 }
        : { '': 0, '1': 5, '2': 3, '3': 1 }
    return gp + (pMap[pos] || 0)
  }

  const currentJudgeName = judgeNameByEvent[event.id] ?? ''
  const currentJudgePhone = judgePhoneByEvent[event.id] ?? ''

  const handleSaveAll = () => {
    entries.forEach((entry) => {
      const existing = scores.find((s) => s.eventId === event.id && s.registrationId === entry.id)
      const grade = gradeDraft[entry.id] ?? ((existing?.grade as GradeVal) || '')
      const posStr = posDraft[entry.id] ?? (existing?.position ? (String(existing.position) as '1' | '2' | '3') : '')
      const pts = calcPoints(grade, posStr)
      const judgeMeta =
        currentJudgeName.trim() || currentJudgePhone.trim()
          ? `[Judge: ${currentJudgeName.trim() || 'N/A'}${currentJudgePhone.trim() ? ` | ${currentJudgePhone.trim()}` : ''}]`
          : ''
      const remarksWithJudge = judgeMeta
        ? `${judgeMeta} ${feedback || existing?.remarks || ''}`.trim()
        : feedback || existing?.remarks || ''
      saveScore({
        eventId: event.id,
        registrationId: entry.id,
        collegeId: entry.collegeId,
        gateway: resolveRegGateway(entry),
        codeLetter: entry.codeLetter,
        judgeId: judge?.id ?? 'jdg-1',
        criteriaScores: existing?.criteriaScores ?? { total: pts },
        totalScore: pts,
        grade: grade || undefined,
        position: posStr ? (Number(posStr) as 1 | 2 | 3) : undefined,
        pointsAwarded: pts,
        remarks: remarksWithJudge,
        status: 'submitted',
      })
    })
    showToast(`Saved scores for ${event.code} — ${event.title}`)
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* ── LEFT PROGRAM SIDEBAR (matching screenshot) ── */}
      <aside
        className={cn(
          'lg:col-span-4 xl:col-span-3 lg:sticky lg:top-20 rounded-2xl border overflow-hidden flex flex-col max-h-[82vh]',
          light ? 'tf-card-light' : 'tf-card-dark'
        )}
      >
        <div className="p-4 border-b border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <Link to="/" className="inline-flex items-center gap-2 text-xs font-bold text-[#4A4A52] hover:text-white">
              <ArrowLeft className="w-4 h-4" />
              <div>
                <div className="text-[11px] font-black tracking-wider text-white">THANAFUS 7.0</div>
                <div className="text-[9px] uppercase tracking-widest text-[#2B388E]">Judge Command Center</div>
              </div>
            </Link>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#2B388E] block">
              Select Gateway
            </label>
            <CustomSelect
              value={gatewayFilter}
              onChange={setGatewayFilter}
              options={[
                { value: 'all', label: 'All Gateways (Combined)' },
                { value: 'Gateway 1 · Azhiyur', label: 'Gateway 1 · Azhiyur' },
                { value: 'Gateway 2 · Athinhal', label: 'Gateway 2 · Athinhal' },
                { value: 'Gateway 3 · Alakkode', label: 'Gateway 3 · Alakkode' },
              ]}
            />
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#5C5B63]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search programs..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs text-white placeholder:text-[#5C5B63] outline-none focus:border-[#2B388E]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider text-[#5C5B63] block mb-1">
                Category
              </label>
              <CustomSelect
                value={catFilter}
                onChange={(v) => setCatFilter(v as typeof catFilter)}
                options={[
                  { value: 'all', label: 'All Categories' },
                  { value: 'junior', label: 'Junior' },
                  { value: 'senior', label: 'Senior' },
                  { value: 'general', label: 'General' },
                ]}
              />
            </div>
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider text-[#5C5B63] block mb-1">Type</label>
              <CustomSelect
                value={typeFilter}
                onChange={(v) => setTypeFilter(v as typeof typeFilter)}
                options={[
                  { value: 'all', label: 'All Types' },
                  { value: 'stage', label: 'Stage' },
                  { value: 'off_stage', label: 'Off-Stage' },
                  { value: 'individual', label: 'Individual' },
                  { value: 'group', label: 'Group' },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Scrollable Program List */}
        <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
          {filteredEvents.map((ev) => {
            const active = ev.id === event.id
            const count = registrations.filter(
              (r) =>
                r.eventId === ev.id &&
                r.status !== 'rejected' &&
                (gatewayFilter === 'all' || resolveRegGateway(r) === gatewayFilter)
            ).length
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedEventId(ev.id)}
                className={cn(
                  'w-full text-left px-4 py-3 transition-all cursor-pointer',
                  active
                    ? 'bg-[#2B388E]/14 border-l-2 border-[#2B388E]'
                    : light
                      ? 'hover:bg-[#EEF0F6]/80'
                      : 'hover:bg-white/[0.03]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white truncate">{ev.title}</span>
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full text-[9px] font-bold uppercase shrink-0',
                      ev.resultsPublished
                        ? 'bg-[#2B388E]/20 text-[#2B388E] border border-[#2B388E]/30'
                        : 'bg-[#F5A21F]/15 text-[#2B388E] border border-[#F5A21F]/30'
                    )}
                  >
                    {ev.resultsPublished ? 'Published' : ev.status}
                  </span>
                </div>
                <div className="text-[10px] text-[#5C5B63] mt-1">
                  {ev.code} • {ev.ageCategories.join(', ')} • {ev.stageType === 'stage' ? 'Stage' : 'Off-Stage'} •{' '}
                  {count} entries
                </div>
              </button>
            )
          })}
        </div>
      </aside>

      {/* ── RIGHT SCORING WORKSPACE (matching screenshot) ── */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-5">
        {/* Event Header Card */}
        <motion.div
          key={event.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            'rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4',
            light ? 'tf-card-light' : 'tf-card-dark'
          )}
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-xl sm:text-2xl font-black uppercase tracking-tight text-white">
                {event.title}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#1E2A78] text-[#2B388E] text-[10px] font-extrabold uppercase">
                {event.participationType}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F5A21F]/20 text-[#2B388E] text-[10px] font-extrabold">
                {entries.length} Entries
              </span>
              <span
                className={cn(
                  'px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase',
                  event.resultsPublished ? 'bg-[#2B388E]/20 text-[#2B388E]' : 'bg-white/10 text-[#4A4A52]'
                )}
              >
                {event.resultsPublished ? 'Published' : event.status}
              </span>
            </div>
            <p className="text-xs text-[#5C5B63]">
              Code: {event.code} | Category Level: {event.ageCategories.join(', ')} | Venue:{' '}
              {venue?.name ?? 'Main Stage'} | Duration: {event.timeSlot}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isLocked ? (
              <span className="px-4 py-2 rounded-xl bg-[#2B388E]/15 border border-[#2B388E]/35 text-[#2B388E] text-xs font-bold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Published &amp; live! Read-only for judges.
              </span>
            ) : (
              <>
                <button
                  type="button"
                  disabled={entries.length === 0}
                  onClick={handleSaveAll}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#1E2A78] to-[#2B388E] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-40"
                >
                  <Save className="w-3.5 h-3.5" /> Save Scores
                </button>
                <button
                  type="button"
                  disabled={entries.length === 0}
                  onClick={() => lockEventScores(event.id)}
                  className="px-4 py-2 rounded-xl bg-[#EF4E26] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-40"
                >
                  <Lock className="w-3.5 h-3.5" /> Lock Event
                </button>
              </>
            )}
          </div>
        </motion.div>

        {/* Judge Name & Phone Number Bar for this Program */}
        <div
          className={cn(
            'rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-2 gap-3',
            light ? 'bg-white border-[#DCDEE7]' : 'bg-[#231F20] border-[#F5A21F]/25'
          )}
        >
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#2B388E] flex items-center gap-1.5">
              <User className="w-3 h-3" />
              <span>Judge Name ({event.code})</span>
            </label>
            <input
              type="text"
              disabled={isLocked}
              value={currentJudgeName}
              onChange={(e) =>
                setJudgeNameByEvent((prev) => ({ ...prev, [event.id]: e.target.value }))
              }
              placeholder="Type Judge Name..."
              className="w-full px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/15 text-xs font-semibold text-white placeholder:text-[#5C5B63] outline-none focus:border-[#F5A21F] disabled:opacity-50"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#2B388E] flex items-center gap-1.5">
              <Phone className="w-3 h-3" />
              <span>Judge Phone Number</span>
            </label>
            <input
              type="tel"
              disabled={isLocked}
              value={currentJudgePhone}
              onChange={(e) =>
                setJudgePhoneByEvent((prev) => ({ ...prev, [event.id]: e.target.value }))
              }
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/15 text-xs font-semibold text-white placeholder:text-[#5C5B63] outline-none focus:border-[#389AC4] disabled:opacity-50"
            />
          </div>
        </div>

        {/* Participants Scoring Sheet Table */}
        <div
          className={cn(
            'rounded-2xl border overflow-hidden',
            light ? 'bg-white border-[#DCDEE7]' : 'bg-[#0C101D] border-white/10 shadow-xl'
          )}
        >
          <div className="px-5 py-3.5 border-b border-white/10 flex items-center gap-2.5">
            <h2 className="text-sm font-bold text-white">Participants Scoring Sheet</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#2B388E]/20 text-[#2B388E] text-[10px] font-bold">
              {entries.length} Assigned Entries
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#231F20] text-[10px] uppercase tracking-wider text-[#5C5B63] border-b border-white/10">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Code Letter</th>
                  <th className="px-4 py-3">Member ID / Candidate</th>
                  <th className="px-4 py-3">Grade</th>
                  <th className="px-4 py-3">Position / Place</th>
                  <th className="px-4 py-3 text-right">Calculated Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {entries.map((entry, idx) => {
                  const existing = scores.find((s) => s.eventId === event.id && s.registrationId === entry.id)
                  const grade = gradeDraft[entry.id] ?? ((existing?.grade as GradeVal) || '')
                  const pos =
                    posDraft[entry.id] ?? (existing?.position ? (String(existing.position) as '1' | '2' | '3') : '')
                  const calc = calcPoints(grade, pos)
                  return (
                    <tr key={entry.id} className="hover:bg-white/[0.03] transition">
                      <td className="px-4 py-3 text-[#5C5B63] font-semibold">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center justify-center min-w-[36px] px-2.5 py-1 rounded-lg bg-[#1E2A78] border border-[#2B388E]/40 text-[#2B388E] font-extrabold">
                          {entry.codeLetter}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-[#F5A21F]/15 border border-[#F5A21F]/30 text-[#2B388E] font-mono font-bold text-[11px]">
                            {entry.id.toUpperCase()}
                          </span>
                          <span className="font-bold text-[#3A3A40]">
                            Anonymous Entry ({entry.participantIds.length} pax)
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <CustomSelect
                          disabled={isLocked}
                          value={grade}
                          onChange={(val) => setGradeDraft((p) => ({ ...p, [entry.id]: val as GradeVal }))}
                          className="w-36"
                          options={[
                            { value: '', label: 'No Grade' },
                            { value: 'A', label: 'Grade A (+5)' },
                            { value: 'B', label: 'Grade B (+3)' },
                            { value: 'C', label: 'Grade C (+1)' },
                          ]}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <CustomSelect
                          disabled={isLocked}
                          value={pos}
                          onChange={(val) => setPosDraft((p) => ({ ...p, [entry.id]: val as '' | '1' | '2' | '3' }))}
                          className="w-36"
                          options={[
                            { value: '', label: 'No Position' },
                            { value: '1', label: '🥇 1st Place' },
                            { value: '2', label: '🥈 2nd Place' },
                            { value: '3', label: '🥉 3rd Place' },
                          ]}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex items-center justify-center min-w-[44px] px-3 py-1 rounded-lg bg-[#231F20] border border-[#2B388E]/30 font-display font-black text-sm text-[#2B388E]">
                          {calc}
                          {(() => {
                            const saved = scores.find((sc) => sc.eventId === event.id && sc.registrationId === entry.id)
                            const pending = saved ? pendingScores.find((p) => p.id === saved.id) : undefined
                            if (!pending) return null
                            return (
                              <span
                                title={pending.message}
                                className="mt-1 block rounded-md bg-[#EF4E26]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#C13C1B]"
                              >
                                Not saved yet
                              </span>
                            )
                          })()}
                        </span>
                      </td>
                    </tr>
                  )
                })}
                {entries.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-[#5C5B63]">
                      No participants registered for <strong>{event.title}</strong> yet. Entries added by Team Leaders will appear here by Code Letter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Judge Feedback & Performance Remarks */}
        <div
          className={cn(
            'rounded-2xl border p-5 space-y-3',
            light ? 'bg-white border-[#DCDEE7]' : 'bg-[#0C101D] border-white/10 shadow-xl'
          )}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-[#2B388E] flex items-center gap-2">
              <MessageSquare className="w-4 h-4" /> Judge Feedback &amp; Performance Remarks
            </h3>
            <button
              type="button"
              onClick={() => {
                if (!feedback.trim()) return
                showToast(`Feedback saved for ${event.code}`)
              }}
              className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white cursor-pointer"
            >
              Save Remarks
            </button>
          </div>
          <textarea
            rows={2}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Provide constructive feedback, notes on tajweed, rhythm, expression, or evaluation remarks..."
            className="w-full rounded-xl bg-[#231F20] border border-white/10 p-3 text-xs text-white placeholder:text-[#6B6A73] outline-none focus:border-[#2B388E]"
          />
        </div>
      </div>
    </div>
  )
}

export const JudgeDashboardPage: React.FC = () => <JudgeCommandCenter />
export const JudgeScoringPage: React.FC = () => <JudgeCommandCenter />

export const JudgeHistoryPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const scores = useFestStore((s) => s.scores)
  const events = useFestStore((s) => s.events)
  // A score the shared database has not accepted yet: shown, never dropped.
  const pendingScores = useFestStore((s) => s.pendingScores)
  const saveScoreNow = useFestStore((s) => s.saveScoreNow)
  const [retryingId, setRetryingId] = React.useState<string | null>(null)

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-extrabold">Scoring History</h1>
      {scores.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#0C101D] p-8 text-center text-xs text-[#5C5B63]">
          No scores submitted yet.
        </div>
      ) : (
        <div className="space-y-3">
          {scores.map((s) => {
            const ev = events.find((e) => e.id === s.eventId)
            return (
              <div
                key={s.id}
                className={cn(
                  'rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3',
                  light ? 'bg-white border-[#DCDEE7]' : 'bg-[#0C101D] border-white/10'
                )}
              >
                <div>
                  <p className="font-bold text-sm">
                    {ev?.title ?? s.eventId} • {codeLabel(s.codeLetter)}
                  </p>
                  <p className="text-xs opacity-65">Updated {s.updatedAt}</p>
                </div>
                <span className="font-display font-extrabold text-lg text-[#2B388E]">{s.totalScore} pts</span>
                {(() => {
                  const pending = pendingScores.find((p) => p.id === s.id)
                  if (!pending) return null
                  return (
                    <div className="w-full rounded-xl border border-[#EF4E26]/45 bg-[#EF4E26]/12 px-3 py-2 space-y-1.5">
                      <p className="text-[10px] font-black uppercase tracking-wide text-[#C13C1B]">
                        Not saved to the shared database yet
                      </p>
                      <p className="text-[11px] leading-relaxed text-[#C13C1B]/90">{pending.message}</p>
                      <button
                        type="button"
                        disabled={retryingId === s.id}
                        onClick={async () => {
                          setRetryingId(s.id)
                          await saveScoreNow(s.id)
                          setRetryingId(null)
                        }}
                        className="rounded-lg border border-[#EF4E26]/50 bg-[#EF4E26]/20 px-2.5 py-1 text-[11px] font-bold text-[#C13C1B] disabled:opacity-60 cursor-pointer"
                      >
                        {retryingId === s.id ? 'Saving...' : 'Retry save'}
                      </button>
                    </div>
                  )
                })()}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
