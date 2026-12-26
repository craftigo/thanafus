import React, { useMemo, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, CheckCircle2, MessageSquare, Phone, RotateCcw, Save, Search, User } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { cn } from '@/utils/cn'
import { codeLabel, codeText, printedChestNumber } from '@/utils/participantCodes'

type GradeVal = '' | 'A' | 'B' | 'C'

const GRADE_POINTS: Record<GradeVal, number> = { '': 0, A: 5, B: 3, C: 1 }

const JudgeCommandCenter: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const [searchParams] = useSearchParams()
  const judges = useFestStore((s) => s.judges)
  const currentJudgeId = useFestStore((s) => s.currentJudgeId)
  const events = useFestStore((s) => s.events)
  const registrations = useFestStore((s) => s.registrations)
  const participants = useFestStore((s) => s.participants)
  const colleges = useFestStore((s) => s.colleges)
  const scores = useFestStore((s) => s.scores)
  // A score the shared database has not accepted yet: shown on the row, never dropped.
  const pendingScores = useFestStore((s) => s.pendingScores)
  const venues = useFestStore((s) => s.venues)
  const judgeScoringOpen = useFestStore((s) => s.judgeScoringOpen)
  const saveScore = useFestStore((s) => s.saveScore)
  const showToast = useFestStore((s) => s.showToast)

  const judge = judges.find((j) => j.id === currentJudgeId) ?? judges[0]

  const [query, setQuery] = useState('')
  const [judgeNameByEvent, setJudgeNameByEvent] = useState<Record<string, string>>({})
  const [judgePhoneByEvent, setJudgePhoneByEvent] = useState<Record<string, string>>({})
  const [gatewayFilter, setGatewayFilter] = useState<string>('Gateway 1 · Azhiyur')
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
    return <div className="p-8 text-sm text-slate-400">No programs loaded yet.</div>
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
    !judgeScoringOpen ||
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
  const hasJudgeName = currentJudgeName.trim().length > 0
  const canSaveScores = entries.length > 0 && hasJudgeName

  const handleSaveAll = () => {
    if (!judgeScoringOpen) {
      showToast('Judge mark editing is currently turned OFF by Admin')
      return
    }
    if (!hasJudgeName) {
      showToast('Please enter Judge Name before saving scores')
      return
    }
    entries.forEach((entry) => {
      const existing = scores.find((s) => s.eventId === event.id && s.registrationId === entry.id)
      const grade = gradeDraft[entry.id] ?? ((existing?.grade as GradeVal) || '')
      const posStr = posDraft[entry.id] ?? (existing?.position ? (String(existing.position) as '1' | '2' | '3') : '')
      const pts = calcPoints(grade, posStr)
      // Never create empty 0-point score rows for students with no grade or position.
      if (!existing && !grade && !posStr && pts === 0) return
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
            <Link to="/" className="inline-flex items-center gap-2 text-xs font-bold text-slate-300 hover:text-white">
              <ArrowLeft className="w-4 h-4" />
              <div>
                <div className="text-[11px] font-black tracking-wider text-white">THANAFUS 7.0</div>
                <div className="text-[9px] uppercase tracking-widest text-[#38BDF8]">Judge Command Center</div>
              </div>
            </Link>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#38BDF8] block">
              Select Gateway
            </label>
            <CustomSelect
              value={gatewayFilter}
              onChange={setGatewayFilter}
              options={[
                { value: 'Gateway 1 · Azhiyur', label: 'Gateway 1 · Azhiyur' },
                { value: 'Gateway 2 · Athinhal', label: 'Gateway 2 · Athinhal' },
                { value: 'Gateway 3 · Alakkode', label: 'Gateway 3 · Alakkode' },
              ]}
            />
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search programs..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs text-white placeholder:text-slate-400 outline-none focus:border-[#1D9FD8]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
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
              <label className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Type</label>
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
                    ? 'bg-[#C9A7F5]/14 border-l-2 border-[#C9A7F5]'
                    : light
                      ? 'hover:bg-[#e5e2dc]/80'
                      : 'hover:bg-white/[0.03]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white truncate">{ev.title}</span>
                  {(() => {
                    const evEntries = registrations.filter(
                      (r) =>
                        r.eventId === ev.id &&
                        r.status !== 'rejected' &&
                        (gatewayFilter === 'all' || resolveRegGateway(r) === gatewayFilter)
                    )
                    const hasScores = evEntries.some((entry) => {
                      const s = scores.find((sc) => sc.eventId === ev.id && sc.registrationId === entry.id)
                      return Boolean(s && (Boolean(s.grade) || Boolean(s.position) || (s.pointsAwarded ?? 0) > 0))
                    })
                    const displayStatus = ev.resultsPublished ? 'Published' : hasScores ? 'pending_results' : 'upcoming'
                    return (
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[9px] font-bold uppercase shrink-0',
                          ev.resultsPublished
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : hasScores
                              ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                              : 'bg-[#F5A623]/15 text-[#F5A623] border border-[#F5A623]/30'
                        )}
                      >
                        {displayStatus}
                      </span>
                    )
                  })()}
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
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
              <span className="px-2.5 py-0.5 rounded-full bg-[#1E2A78] text-[#38BDF8] text-[10px] font-extrabold uppercase">
                {event.participationType}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F5A623]/20 text-[#F5A623] text-[10px] font-extrabold">
                {entries.length} Entries
              </span>
              {(() => {
                const hasEventScores = entries.some((entry) => {
                  const s = scores.find((sc) => sc.eventId === event.id && sc.registrationId === entry.id)
                  return Boolean(s && (Boolean(s.grade) || Boolean(s.position) || (s.pointsAwarded ?? 0) > 0))
                })
                const headerStatus = event.resultsPublished ? 'Published' : hasEventScores ? 'pending_results' : 'upcoming'
                return (
                  <span
                    className={cn(
                      'px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase',
                      event.resultsPublished
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : hasEventScores
                          ? 'bg-sky-500/15 text-sky-300'
                          : 'bg-white/10 text-slate-300'
                    )}
                  >
                    {headerStatus}
                  </span>
                )
              })()}
            </div>
            <p className="text-xs text-slate-400">
              Code: {event.code} | Category Level: {event.ageCategories.join(', ')} | Venue:{' '}
              {venue?.name ?? 'Main Stage'} | Duration: {event.timeSlot}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!judgeScoringOpen ? (
              <span className="px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs font-bold inline-flex items-center gap-1.5">
                Judge Mark Edit OFF by Admin (Read-only)
              </span>
            ) : isLocked ? (
              <span className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Published &amp; live! Read-only for judges.
              </span>
            ) : null}
          </div>
        </motion.div>

        {/* Judge Name & Phone Number Bar for this Program */}
        <div
          className={cn(
            'rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-2 gap-3',
            light ? 'bg-white border-slate-200' : 'bg-[#111015] border-[#F4A629]/25'
          )}
        >
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#F4A629] flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5">
                <User className="w-3 h-3" />
                <span>Judge Name ({event.code}) *</span>
              </span>
              {!hasJudgeName && !isLocked && (
                <span className="text-[9px] font-semibold text-amber-300 normal-case">
                  Required to save scores
                </span>
              )}
            </label>
            <input
              type="text"
              required
              disabled={isLocked}
              value={currentJudgeName}
              onChange={(e) =>
                setJudgeNameByEvent((prev) => ({ ...prev, [event.id]: e.target.value }))
              }
              placeholder="Type Judge Name (Required)..."
              className={cn(
                'w-full px-3.5 py-2 rounded-xl bg-white/[0.05] border text-xs font-semibold text-white placeholder:text-slate-400 outline-none focus:border-[#F4A629] disabled:opacity-50',
                !hasJudgeName && !isLocked ? 'border-amber-400/60' : 'border-white/15'
              )}
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#38BDF8] flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5">
                <Phone className="w-3 h-3" />
                <span>Judge Phone Number</span>
              </span>
              <span className="text-[9px] font-medium text-slate-400 normal-case">
                Optional • Numbers only
              </span>
            </label>
            <input
              type="tel"
              inputMode="numeric"
              pattern="[0-9+]*"
              disabled={isLocked}
              value={currentJudgePhone}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '').slice(0, 15)
                setJudgePhoneByEvent((prev) => ({ ...prev, [event.id]: cleaned }))
              }}
              placeholder="9876543210"
              className="w-full px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/15 text-xs font-semibold text-white placeholder:text-slate-400 outline-none focus:border-[#38BDF8] disabled:opacity-50"
            />
          </div>
        </div>

        {/* Participants Scoring Sheet Table */}
        <div
          className={cn(
            'rounded-2xl border overflow-hidden',
            light ? 'bg-white border-slate-200' : 'bg-[#0C101D] border-white/10 shadow-xl'
          )}
        >
          <div className="px-5 py-3.5 border-b border-white/10 flex items-center gap-2.5">
            <h2 className="text-sm font-bold text-white">Participants Scoring Sheet</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#1D9FD8]/20 text-[#38BDF8] text-[10px] font-bold">
              {entries.length} Assigned Entries
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#111015] text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Code Letter</th>
                  <th className="px-4 py-3">HFZ Code</th>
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
                  // The judges work from the code letter now (HFZ113), the number the ID
                  // card and the printed forms carry, so the CDIC number column shows
                  // that. The college's own chest number stays underneath in small type
                  // so a roster can still be matched, with the old "TH " prefix dropped
                  // the way the printed forms drop it.
                  const roster = entry.participantIds
                    .map((pid) => participants.find((p) => p.id === pid))
                    .filter((person): person is NonNullable<typeof person> => Boolean(person))
                  const codes = roster.map((person) => codeText(person.codeLetter)).filter(Boolean)
                  const chests = roster.map((person) => printedChestNumber(person.chestNumber)).filter(Boolean)
                  const rawCode = (entry.codeLetter || '').trim()
                  const isCdicInCode = /^HFZ\d+$/i.test(rawCode)
                  const assignedCodeLetter = rawCode && !isCdicInCode ? rawCode : ''
                  const displayCode = codes.join(', ') || (isCdicInCode ? rawCode : '')
                  const displayChest = chests.join(', ')

                  return (
                    <tr key={entry.id} className="hover:bg-white/[0.03] transition">
                      <td className="px-4 py-3 text-slate-400 font-semibold">{idx + 1}</td>
                      <td className="px-4 py-3">
                        {assignedCodeLetter ? (
                          <span className="inline-flex items-center justify-center min-w-[36px] px-2.5 py-1 rounded-lg bg-[#1E2A78] border border-[#1D9FD8]/40 text-[#38BDF8] font-extrabold">
                            {assignedCodeLetter}
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center min-w-[56px] px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/10 text-slate-400 font-medium text-[11px]">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2.5 py-0.5 rounded bg-[#F5A623]/15 border border-[#F5A623]/30 text-[#F5A623] font-mono font-bold text-[11px]">
                          {displayCode || '—'}
                        </span>
                        {displayChest && displayChest !== displayCode ? (
                          <span className="mt-1 block font-mono text-[10px] text-slate-500">{displayChest}</span>
                        ) : null}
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
                        <span className="inline-flex items-center justify-center min-w-[44px] px-3 py-1 rounded-lg bg-[#111015] border border-[#1D9FD8]/30 font-display font-black text-sm text-[#F5A623]">
                          {calc}
                          {(() => {
                            const saved = scores.find((sc) => sc.eventId === event.id && sc.registrationId === entry.id)
                            const pending = saved ? pendingScores.find((p) => p.id === saved.id) : undefined
                            if (!pending) return null
                            return (
                              <span
                                title={pending.message}
                                className="mt-1 block rounded-md bg-[#E45231]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#FF6B4A]"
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
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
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
            light ? 'bg-white border-slate-200' : 'bg-[#0C101D] border-white/10 shadow-xl'
          )}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-[#38BDF8] flex items-center gap-2">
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
            disabled={isLocked}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Provide constructive feedback, notes on tajweed, rhythm, expression, or evaluation remarks..."
            className="w-full rounded-xl bg-[#111015] border border-white/10 p-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-[#1D9FD8] disabled:opacity-50"
          />
        </div>

        {!isLocked && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={entries.length === 0}
              onClick={() => {
                const clearedGrades: Record<string, GradeVal> = {}
                const clearedPos: Record<string, '' | '1' | '2' | '3'> = {}
                entries.forEach((e) => {
                  clearedGrades[e.id] = ''
                  clearedPos[e.id] = ''
                })
                setGradeDraft(clearedGrades)
                setPosDraft(clearedPos)
                setFeedback('')
                showToast('All scores cleared in draft — click Save Official Scores to apply')
              }}
              className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset All Scores
            </button>
            <button
              type="button"
              disabled={!canSaveScores}
              onClick={handleSaveAll}
              title={!hasJudgeName ? 'Enter Judge Name to save scores' : undefined}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#1E2A78] to-[#1D9FD8] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Save className="w-3.5 h-3.5" /> Save Official Scores
            </button>
          </div>
        )}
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
        <div className="rounded-2xl border border-white/10 bg-[#0C101D] p-8 text-center text-xs text-slate-400">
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
                  light ? 'bg-white border-slate-200' : 'bg-[#0C101D] border-white/10'
                )}
              >
                <div>
                  <p className="font-bold text-sm">
                    {ev?.title ?? s.eventId} • {codeLabel(s.codeLetter)}
                  </p>
                  <p className="text-xs opacity-65">Updated {s.updatedAt}</p>
                </div>
                <span className="font-display font-extrabold text-lg text-[#F5A623]">{s.totalScore} pts</span>
                {(() => {
                  const pending = pendingScores.find((p) => p.id === s.id)
                  if (!pending) return null
                  return (
                    <div className="w-full rounded-xl border border-[#E45231]/45 bg-[#E45231]/12 px-3 py-2 space-y-1.5">
                      <p className="text-[10px] font-black uppercase tracking-wide text-[#FF6B4A]">
                        Not saved to the shared database yet
                      </p>
                      <p className="text-[11px] leading-relaxed text-[#FF6B4A]/90">{pending.message}</p>
                      <button
                        type="button"
                        disabled={retryingId === s.id}
                        onClick={async () => {
                          setRetryingId(s.id)
                          await saveScoreNow(s.id)
                          setRetryingId(null)
                        }}
                        className="rounded-lg border border-[#E45231]/50 bg-[#E45231]/20 px-2.5 py-1 text-[11px] font-bold text-[#FF6B4A] disabled:opacity-60 cursor-pointer"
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
