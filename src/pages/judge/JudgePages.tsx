import React, { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { EyeOff, Gavel, Lock } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'

export const JudgeDashboardPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const judges = useFestStore((s) => s.judges)
  const currentJudgeId = useFestStore((s) => s.currentJudgeId)
  const setCurrentJudge = useFestStore((s) => s.setCurrentJudge)
  const events = useFestStore((s) => s.events)

  const judge = judges.find((j) => j.id === currentJudgeId) ?? judges[0]
  const assignedEvents = events.filter((e) => judge.assignedEventIds.includes(e.id))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-[#D9FF3F]">Judge Adjudication Panel</p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold mt-1">{judge.name}</h1>
          <p className="text-xs opacity-70">{judge.affiliation}</p>
        </div>
        <select
          value={judge.id}
          onChange={(e) => setCurrentJudge(e.target.value)}
          aria-label="Switch demo judge"
          className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs"
        >
          {judges.map((j) => <option key={j.id} value={j.id} className="text-black">{j.name}</option>)}
        </select>
      </div>

      <div className="rounded-2xl border border-[#D9FF3F]/30 bg-[#D9FF3F]/10 p-4 flex items-center gap-3 text-xs">
        <EyeOff className="w-4 h-4 text-[#D9FF3F] shrink-0" />
        <span><strong>Anonymous Judging Active:</strong> College names, participant names, logos, and IDs are hidden during scoring.</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {assignedEvents.map((ev) => (
          <div key={ev.id} className={cn('rounded-2xl border p-5 space-y-3', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/18')}>
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[#D9FF3F]">{ev.code}</span>
              <StatusBadge label={ev.status.replace('_', ' ')} variant="gold" />
            </div>
            <h2 className="font-heading text-xl font-bold">{ev.title}</h2>
            <p className="text-xs opacity-70">Day {ev.day} • {ev.timeSlot}</p>
            <Link to="/judge/scoring" className="inline-flex items-center gap-1.5 rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-4 py-2 text-xs font-semibold">
              <Gavel className="w-3.5 h-3.5" /> Open Scoring Sheet
            </Link>
          </div>
        ))}
      </div>
    </div>
  )
}

export const JudgeScoringPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const judges = useFestStore((s) => s.judges)
  const currentJudgeId = useFestStore((s) => s.currentJudgeId)
  const events = useFestStore((s) => s.events)
  const registrations = useFestStore((s) => s.registrations)
  const scores = useFestStore((s) => s.scores)
  const saveScore = useFestStore((s) => s.saveScore)
  const lockEventScores = useFestStore((s) => s.lockEventScores)

  const judge = judges.find((j) => j.id === currentJudgeId) ?? judges[0]
  const assignedEvents = events.filter((e) => judge.assignedEventIds.includes(e.id))
  const [eventId, setEventId] = useState(assignedEvents[0]?.id ?? events[0].id)

  const event = events.find((e) => e.id === eventId) ?? events[0]
  const entries = registrations.filter((r) => r.eventId === event.id)
  const [drafts, setDrafts] = useState<Record<string, Record<string, number>>>({})
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({})
  const [showRules, setShowRules] = useState(false)
  const [adminNote, setAdminNote] = useState('')
  const showToast = useFestStore((s) => s.showToast)

  const isLocked = scores.some((s) => s.eventId === event.id && (s.status === 'locked' || s.status === 'published'))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">Anonymous Scoring Sheet</h1>
          <p className="text-xs opacity-70 mt-1">Evaluating by Code Letter only — participant &amp; college identities concealed.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            className="rounded-xl border border-current/20 px-3 py-2 text-xs cursor-pointer"
          >
            {showRules ? 'Hide Rules' : 'Event Rules & Instructions'}
          </button>
          <select value={event.id} onChange={(e) => setEventId(e.target.value)} className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs">
            {assignedEvents.map((ev) => <option key={ev.id} value={ev.id} className="text-black">{ev.code} — {ev.title}</option>)}
          </select>
        </div>
      </div>

      {showRules && (
        <div className="rounded-xl border border-[#D9FF3F]/30 bg-[#D9FF3F]/10 p-4 text-xs space-y-1.5">
          <p className="font-bold uppercase tracking-wider text-[#D9FF3F]">Judging Instructions — {event.title}</p>
          {event.rules.map((r, i) => <p key={i}>• {r}</p>)}
        </div>
      )}

      {isLocked && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-center gap-2 text-xs text-emerald-400">
          <Lock className="w-4 h-4" /> Scores for this event are locked. Super Admin must unlock to edit.
        </div>
      )}

      <div className="space-y-4">
        {entries.map((reg) => {
          const existing = scores.find((s) => s.eventId === event.id && s.registrationId === reg.id)
          const critScores = drafts[reg.id] ?? existing?.criteriaScores ?? {}
          const total = event.criteria.reduce((sum, c) => sum + (critScores[c.id] ?? 0), 0)

          return (
            <div key={reg.id} className={cn('rounded-2xl border p-5 space-y-4', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/18')}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] font-mono font-bold px-3 py-1.5 text-sm">
                    Code {reg.codeLetter}
                  </span>
                  <span className="text-xs opacity-65">Anonymous Entry</span>
                </div>
                <span className="font-display text-2xl font-bold text-[#D9FF3F]">{total} / 100</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {event.criteria.map((c) => (
                  <div key={c.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="opacity-75">{c.name}</span>
                      <span className="font-mono">{critScores[c.id] ?? 0}/{c.maxScore}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={c.maxScore}
                      disabled={isLocked}
                      value={critScores[c.id] ?? 0}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [reg.id]: { ...critScores, [c.id]: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#D9FF3F]"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  disabled={isLocked}
                  value={remarksMap[reg.id] ?? existing?.remarks ?? ''}
                  onChange={(e) => setRemarksMap((prev) => ({ ...prev, [reg.id]: e.target.value }))}
                  placeholder="Jury remarks..."
                  className="flex-1 rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() =>
                    saveScore({
                      eventId: event.id,
                      registrationId: reg.id,
                      collegeId: reg.collegeId,
                      codeLetter: reg.codeLetter,
                      judgeId: judge.id,
                      criteriaScores: critScores,
                      totalScore: total,
                      pointsAwarded: existing?.pointsAwarded ?? 0,
                      remarks: remarksMap[reg.id] ?? existing?.remarks ?? 'Evaluated in demo',
                      status: 'submitted',
                    })
                  }
                  className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-4 py-2 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Save Score
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {!isLocked && entries.length > 0 && (
        <button
          type="button"
          onClick={() => lockEventScores(event.id)}
          className="rounded-xl bg-[#1F1F1D] text-[#F5F2EA] border border-[#D9FF3F]/30 px-6 py-2.5 text-xs font-semibold cursor-pointer"
        >
          Final Lock &amp; Submit Event Sheet
        </button>
      )}

      <div className={cn('rounded-xl border p-4 space-y-2', light ? 'bg-white border-[#0D0D0D]' : 'bg-[#161616] border-[#2E2E2B]')}>
        <label className="text-xs font-semibold block">Confidential Notes to Super Admin</label>
        <div className="flex gap-2">
          <input type="text" value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="Report tie, stage disturbance, or time-bell note..." className="flex-1 rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs" />
          <button
            type="button"
            onClick={() => {
              if (!adminNote.trim()) return
              showToast('Note sent to Super Admin jury desk (Demo)')
              setAdminNote('')
            }}
            className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-4 py-2 text-xs font-bold cursor-pointer"
          >
            Send Note
          </button>
        </div>
      </div>
    </div>
  )
}

export const JudgeHistoryPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const scores = useFestStore((s) => s.scores)
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-2xl font-bold">Own Scoring History</h1>
      <div className="space-y-2">
        {scores.map((s) => (
          <div key={s.id} className={cn('rounded-xl border p-4 flex justify-between text-xs', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/18')}>
            <span>Code <strong>{s.codeLetter}</strong> • Score {s.totalScore} • {s.remarks}</span>
            <StatusBadge label={s.status} variant={s.status === 'published' ? 'green' : 'gold'} />
          </div>
        ))}
      </div>
    </div>
  )
}
