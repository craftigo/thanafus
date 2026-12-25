import React, { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Download, Eye, Lock, Pencil, RotateCcw, Save, ScanLine, ShieldAlert, Trash2, Unlock } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { collegeGateway, gatewayOrder } from '@/utils/gateways'
import { downloadCsvFile } from '@/utils/export'
import { buildTablePdf, downloadBlob } from '@/utils/schedulePdf'
import { codeLabel } from '@/utils/participantCodes'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Modal } from '@/components/ui/Modal'
import { ConfirmDelete } from '@/components/ui/ConfirmDelete'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { cn } from '@/utils/cn'

const GRADE_PTS: Record<string, number> = { '': 0, A: 5, B: 3, C: 1 }

export const AdminResultsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const events = useFestStore((s) => s.events)
  const scores = useFestStore((s) => s.scores)
  const registrations = useFestStore((s) => s.registrations)
  const participants = useFestStore((s) => s.participants)
  const colleges = useFestStore((s) => s.colleges)
  const judges = useFestStore((s) => s.judges)
  const publishEventResults = useFestStore((s) => s.publishEventResults)
  const lockEventScores = useFestStore((s) => s.lockEventScores)
  const unlockEventScores = useFestStore((s) => s.unlockEventScores)
  const updateScoreEntry = useFestStore((s) => s.updateScoreEntry)
  const deleteScoreEntry = useFestStore((s) => s.deleteScoreEntry)

  const [filter, setFilter] = useState<'all' | 'scored' | 'published' | 'unpublished'>('all')
  const [gatewayFilter, setGatewayFilter] = useState<string>('all')
  const [inspectEventId, setInspectEventId] = useState<string | null>(null)
  // The score the admin asked to delete, held until the question is answered.
  const [pendingScoreDelete, setPendingScoreDelete] = useState<{
    id: string
    what: string
    detail: string
  } | null>(null)

  const resolveScoreGw = (s: (typeof scores)[number]) =>
    s.gateway || colleges.find((c) => c.id === s.collegeId)?.district || 'Gateway 1 · Azhiyur'

  const filteredEvents = events.filter((ev) => {
    const count = scores.filter(
      (s) => s.eventId === ev.id && (gatewayFilter === 'all' || resolveScoreGw(s) === gatewayFilter)
    ).length
    if (filter === 'scored') return count > 0
    if (filter === 'published') return ev.resultsPublished
    if (filter === 'unpublished') return !ev.resultsPublished
    return true
  })

  const inspectEvent = events.find((e) => e.id === inspectEventId)
  const inspectScores = inspectEvent
    ? scores.filter(
        (s) =>
          s.eventId === inspectEvent.id &&
          (gatewayFilter === 'all' || resolveScoreGw(s) === gatewayFilter)
      )
    : []

  const calcPoints = (isGroup: boolean, grade: string, posStr: string) => {
    const gp = GRADE_PTS[grade] || 0
    const pMap: Record<string, number> = isGroup
      ? { '': 0, '1': 10, '2': 5, '3': 3 }
      : { '': 0, '1': 5, '2': 3, '3': 1 }
    return gp + (pMap[posStr] || 0)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">Scoring &amp; Result Publication</h1>
          <p className="text-xs opacity-70 mt-1">
            Inspect judge-submitted scores, edit grades/positions, lock, or publish results. Publishing recalculates each gateway's leaderboard: a college is ranked only against the colleges in its own gateway.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-xl bg-white/[0.04] border border-white/10 p-1">
          {([
            { id: 'all', label: `All (${events.length})` },
            { id: 'scored', label: `Has Scores (${events.filter((e) => scores.some((s) => s.eventId === e.id)).length})` },
            { id: 'published', label: 'Published' },
            { id: 'unpublished', label: 'Unpublished' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition',
                filter === tab.id ? 'bg-[#38BDF8] text-[#111015]' : 'text-slate-300 hover:text-white'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Gateway Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
          Gateway:
        </span>
        {['all', 'Gateway 1 · Azhiyur', 'Gateway 2 · Athinhal', 'Gateway 3 · Alakkode'].map((gw) => (
          <button
            key={gw}
            type="button"
            onClick={() => setGatewayFilter(gw)}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition',
              gatewayFilter === gw
                ? 'bg-[#F4A629] text-[#111015]'
                : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
            )}
          >
            {gw === 'all' ? 'All Gateways (Combined)' : gw}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filteredEvents.map((ev) => {
          const evScores = scores.filter(
            (s) => s.eventId === ev.id && (gatewayFilter === 'all' || resolveScoreGw(s) === gatewayFilter)
          )
          const isLocked = evScores.some((s) => s.status === 'locked' || s.status === 'published')
          return (
            <div
              key={ev.id}
              className={cn(
                'rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4',
                light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18'
              )}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#38BDF8]">{ev.code}</span>
                  <StatusBadge label={ev.resultsPublished ? 'Published' : 'Unpublished'} variant={ev.resultsPublished ? 'green' : 'gold'} />
                </div>
                <h3 className="font-heading font-semibold text-base mt-1">{ev.title}</h3>
                <p className="text-xs opacity-65">
                  {evScores.length} scored {evScores.length === 1 ? 'entry' : 'entries'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setInspectEventId(ev.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1D9FD8]/40 bg-[#1D9FD8]/15 text-[#38BDF8] px-3 py-1.5 text-xs font-semibold cursor-pointer hover:bg-[#1D9FD8]/25 transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <Pencil className="w-3 h-3" />
                  <span>View / Edit Scores ({evScores.length})</span>
                </button>
                {isLocked ? (
                  <button
                    type="button"
                    onClick={() => unlockEventScores(ev.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 px-3 py-1.5 text-xs cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" /> Unlock
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => lockEventScores(ev.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 px-3 py-1.5 text-xs cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" /> Lock
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => publishEventResults(ev.id, !ev.resultsPublished)}
                  className={cn(
                    'rounded-xl px-4 py-1.5 text-xs font-semibold cursor-pointer',
                    ev.resultsPublished ? 'bg-rose-500/20 text-rose-400' : 'bg-[#38BDF8] text-[#111015]'
                  )}
                >
                  {ev.resultsPublished ? 'Unpublish' : 'Publish Results'}
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Inspect & Edit Judge Scores Modal */}
      <Modal
        open={Boolean(inspectEvent)}
        onClose={() => setInspectEventId(null)}
        title={inspectEvent ? `${inspectEvent.code} — ${inspectEvent.title}` : 'Judge Scores'}
        subtitle="Review judge-submitted grades, positions, remarks & edit directly"
        light={light}
      >
        {inspectEvent && (
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            {inspectScores.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No judge scores submitted for this program yet.
              </p>
            ) : (
              inspectScores.map((sc) => {
                const reg = registrations.find((r) => r.id === sc.registrationId)
                const col = colleges.find((c) => c.id === sc.collegeId)
                const judge = judges.find((j) => j.id === sc.judgeId)
                const names = (reg?.participantIds || [])
                  .map((pid) => participants.find((p) => p.id === pid)?.fullName)
                  .filter(Boolean)
                  .join(', ')
                const isGroup = inspectEvent.participationType === 'group'

                return (
                  <div
                    key={sc.id}
                    className="rounded-2xl border border-white/10 bg-[#081026] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#38BDF8]">
                            {codeLabel(sc.codeLetter)}
                          </span>
                          <span className="text-xs font-bold text-white">
                            {names || reg?.teamName || 'Participant'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {col?.name || sc.collegeId} • Judge: <strong className="text-[#F4A629]">{judge?.name || sc.judgeId}</strong> • Updated {sc.updatedAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-[#1D9FD8]/20 px-2.5 py-1 text-xs font-extrabold text-[#38BDF8]">
                          {sc.pointsAwarded} pts
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingScoreDelete({
                              id: sc.id,
                              what: `${inspectEvent.code} ${inspectEvent.title} - ${
                                names || reg?.teamName || 'entry with no student on the roster'
                              } - judge ${judge?.name || sc.judgeId}`,
                              detail: `Only this judge's score for this entry is removed${
                                sc.totalScore ? ` (${sc.totalScore} marks` : ''
                              }${sc.totalScore ? (sc.pointsAwarded ? `, ${sc.pointsAwarded} pts)` : ')') : ''}. The entry and its students stay, and the college's points are recalculated.${
                                sc.status === 'locked' || sc.status === 'published' || inspectEvent.resultsPublished
                                  ? ' These results are locked or published, so the standings change with this.'
                                  : ''
                              }`,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 transition hover:bg-rose-500/30 cursor-pointer"
                          aria-label={`Delete score for ${names || reg?.teamName || 'this entry'}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete score
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
                          Grade
                        </label>
                        <CustomSelect
                          value={sc.grade || ''}
                          onChange={(val) => {
                            const nextGrade = val as '' | 'A' | 'B' | 'C'
                            const posStr = sc.position ? String(sc.position) : ''
                            const pts = calcPoints(isGroup, nextGrade, posStr)
                            updateScoreEntry(sc.id, {
                              grade: nextGrade || undefined,
                              totalScore: pts,
                              pointsAwarded: pts,
                            })
                          }}
                          options={[
                            { value: '', label: 'No Grade' },
                            { value: 'A', label: 'Grade A (+5)' },
                            { value: 'B', label: 'Grade B (+3)' },
                            { value: 'C', label: 'Grade C (+1)' },
                          ]}
                        />
                      </div>

                      <div>
                        <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
                          Position / Place
                        </label>
                        <CustomSelect
                          value={sc.position ? String(sc.position) : ''}
                          onChange={(val) => {
                            const pts = calcPoints(isGroup, sc.grade || '', val)
                            updateScoreEntry(sc.id, {
                              position: val ? (Number(val) as 1 | 2 | 3) : undefined,
                              totalScore: pts,
                              pointsAwarded: pts,
                            })
                          }}
                          options={[
                            { value: '', label: 'No Position' },
                            { value: '1', label: `1st Place (+${isGroup ? 10 : 5})` },
                            { value: '2', label: `2nd Place (+${isGroup ? 5 : 3})` },
                            { value: '3', label: `3rd Place (+${isGroup ? 3 : 1})` },
                          ]}
                        />
                      </div>

                      <div>
                        <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
                          Remarks / Judge Note
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            defaultValue={sc.remarks}
                            onBlur={(e) => {
                              if (e.target.value !== sc.remarks) {
                                updateScoreEntry(sc.id, { remarks: e.target.value })
                              }
                            }}
                            placeholder="Remarks..."
                            className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs text-white"
                          />
                          <Save className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </Modal>

      <ConfirmDelete
        open={Boolean(pendingScoreDelete)}
        title="Delete this score?"
        what={pendingScoreDelete ? `Score: ${pendingScoreDelete.what}` : ''}
        detail={pendingScoreDelete?.detail}
        confirmLabel="Delete score"
        light={light}
        onCancel={() => setPendingScoreDelete(null)}
        onConfirm={() => {
          if (pendingScoreDelete) deleteScoreEntry(pendingScoreDelete.id)
          setPendingScoreDelete(null)
        }}
      />
    </div>
  )
}

export const AdminScannerPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const showToast = useFestStore((s) => s.showToast)
  const [step, setStep] = useState<'select' | 'processing' | 'review' | 'imported'>('select')
  const [sheetName, setSheetName] = useState('MUS-104_Sufi_Ensemble_Sheet.jpg')
  const [rows, setRows] = useState([
    { id: 1, code: 'Q11', score: 91, confidence: 98, matched: true, verified: true },
    { id: 2, code: 'Q12', score: 86, confidence: 95, matched: true, verified: true },
    { id: 3, code: 'Q99', score: 79, confidence: 62, matched: false, verified: false },
  ])

  const runSimulation = () => {
    setStep('processing')
    setTimeout(() => setStep('review'), 900)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <StatusBadge label="Simulated AI OCR Workflow — No External AI API" variant="terracotta" />
          <h1 className="font-heading text-2xl font-bold mt-2">AI Result Sheet Scanner (Demo)</h1>
        </div>
      </div>

      <div className={cn('rounded-2xl border p-6 space-y-5', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
        {step === 'select' && (
          <div className="space-y-4">
            <label className="block text-sm font-medium">1. Select Sample Physical Result Sheet</label>
            <select
              value={sheetName}
              onChange={(e) => setSheetName(e.target.value)}
              className="w-full max-w-md rounded-xl border border-current/20 bg-transparent px-4 py-2.5 text-sm"
            >
              <option value="MUS-104_Sufi_Ensemble_Sheet.jpg" className="text-black">MUS-104 Sufi Ensemble Sheet (Sample)</option>
              <option value="LIT-205_Extempore_Sheet.jpg" className="text-black">LIT-205 Extempore Sheet (Sample)</option>
            </select>
            <div className="rounded-2xl border border-dashed border-[#38BDF8]/40 p-8 text-center space-y-2">
              <ScanLine className="w-8 h-8 text-[#38BDF8] mx-auto" />
              <p className="text-sm font-medium">Preview: {sheetName}</p>
              <p className="text-xs opacity-65">Simulated handwritten judge tally sheet ready for extraction.</p>
            </div>
            <button type="button" onClick={runSimulation} className="rounded-xl bg-[#38BDF8] text-[#111015] px-5 py-2.5 text-xs font-semibold cursor-pointer">
              Run Simulated Extraction →
            </button>
          </div>
        )}

        {step === 'processing' && (
          <div className="py-12 text-center space-y-3">
            <ScanLine className="w-10 h-10 text-[#38BDF8] mx-auto animate-pulse" />
            <p className="font-heading text-lg font-semibold">Simulating Document OCR &amp; Code-Letter Matching...</p>
          </div>
        )}

        {step === 'review' && (
          <div className="space-y-4">
            <p className="text-sm font-semibold">Simulated Extracted Rows — Verify Mismatches Before Import</p>
            <div className="space-y-2">
              {rows.map((r) => (
                <div key={r.id} className="rounded-xl border border-current/15 p-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-3">
                    {r.matched ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-rose-400" />}
                    <input
                      type="text"
                      value={r.code}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((x) => (x.id === r.id ? { ...x, code: e.target.value, matched: true, verified: true } : x))
                        )
                      }
                      className="w-20 rounded-lg border border-current/20 bg-transparent px-2 py-1 font-mono text-xs"
                    />
                    <span>Score: <strong>{r.score}</strong></span>
                    <StatusBadge label={`${r.confidence}% Confidence`} variant={r.confidence > 85 ? 'green' : 'danger'} />
                  </div>
                  {!r.matched && <span className="text-xs text-rose-400">Code mismatch — edit code to verify</span>}
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setStep('imported')
                  showToast('Simulated AI scan import confirmed into demo log')
                }}
                className="rounded-xl bg-[#38BDF8] text-[#111015] px-5 py-2.5 text-xs font-semibold cursor-pointer"
              >
                Confirm Simulated Import
              </button>
              <button type="button" onClick={() => setStep('select')} className="rounded-xl border border-current/20 px-4 py-2 text-xs cursor-pointer">
                Reset
              </button>
            </div>
          </div>
        )}

        {step === 'imported' && (
          <div className="py-8 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <h3 className="font-heading text-xl font-bold">Simulated Import Recorded</h3>
            <p className="text-xs opacity-70">All extracted scores are tagged as Phase 01 simulated demonstration data.</p>
            <button type="button" onClick={() => setStep('select')} className="rounded-xl bg-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-semibold cursor-pointer">
              Scan Another Sample
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export const AdminVersionsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const resultVersions = useFestStore((s) => s.resultVersions)
  const events = useFestStore((s) => s.events)
  const rollbackResultVersion = useFestStore((s) => s.rollbackResultVersion)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Result Versioning &amp; Rollback</h1>
        <p className="text-xs opacity-70 mt-1">Inspect immutable version snapshots and restore previous result states locally.</p>
      </div>
      <div className="space-y-3">
        {resultVersions.map((rv) => {
          const ev = events.find((e) => e.id === rv.eventId)
          return (
            <div
              key={rv.id}
              className={cn(
                'rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4',
                light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18'
              )}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusBadge label={`v${rv.versionNumber} • ${rv.source.replace('_', ' ')}`} variant="gold" />
                  <span className="text-xs opacity-60">{rv.timestamp}</span>
                </div>
                <p className="font-heading font-semibold">{ev?.title ?? rv.eventId}</p>
                <p className="text-xs opacity-75">{rv.reason} — {rv.summary}</p>
                <p className="text-xs text-[#38BDF8]">Impact: {rv.pointsImpact}</p>
              </div>
              <button
                type="button"
                onClick={() => rollbackResultVersion(rv.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#38BDF8]/40 px-4 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/10 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Restore v{rv.versionNumber}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export const AdminPenaltiesPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const colleges = useFestStore((s) => s.colleges)
  const penalties = useFestStore((s) => s.penalties)
  const addPenalty = useFestStore((s) => s.addPenalty)
  const revokePenalty = useFestStore((s) => s.revokePenalty)

  const [collegeId, setCollegeId] = useState(colleges[0]?.id ?? 'col-1')
  const [points, setPoints] = useState(5)
  const [reason, setReason] = useState('')

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) return
    addPenalty({
      collegeId,
      points,
      reason,
      notes: 'Applied via Super Admin Penalty Console (Demo)',
      incidentDate: '2026-12-13',
      officerName: 'Super Admin (Demo)',
      officerRole: 'Festival Controller',
    })
    setReason('')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Penalty &amp; Deduction Governance</h1>
        <p className="text-xs opacity-70 mt-1">Apply or revoke point deductions. College earned, penalty, and net points update automatically.</p>
      </div>

      <form onSubmit={handleAdd} className={cn('rounded-2xl border p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
        <div>
          <label className="text-xs opacity-70 block mb-1">College</label>
          <select value={collegeId} onChange={(e) => setCollegeId(e.target.value)} className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs">
            {colleges.slice(0, 20).map((c) => <option key={c.id} value={c.id} className="text-black">{c.shortName}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs opacity-70 block mb-1">Points</label>
          <input type="number" min={1} max={50} value={points} onChange={(e) => setPoints(Number(e.target.value))} className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs" />
        </div>
        <div>
          <label className="text-xs opacity-70 block mb-1">Reason</label>
          <input type="text" required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Late stage reporting..." className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs" />
        </div>
        <button type="submit" className="rounded-xl bg-[#FF4D2E] text-white px-4 py-2 text-xs font-semibold cursor-pointer">
          Apply Deduction
        </button>
      </form>

      <div className="space-y-3">
        {penalties.map((p) => {
          const col = colleges.find((c) => c.id === p.collegeId)
          return (
            <div key={p.id} className={cn('rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-4', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-5 h-5 text-[#E5987B]" />
                <div>
                  <p className="font-semibold text-sm">{col?.name} <span className="text-rose-400">(-{p.points} pts)</span></p>
                  <p className="text-xs opacity-70">{p.reason} • {p.officerName} ({p.incidentDate})</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge label={p.status} variant={p.status === 'active' ? 'danger' : 'muted'} />
                {p.status === 'active' && (
                  <button type="button" onClick={() => revokePenalty(p.id)} className="rounded-lg border border-current/20 px-3 py-1 text-xs cursor-pointer">
                    Revoke
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export const AdminIdCardDesignerPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const participants = useFestStore((s) => s.participants)
  const colleges = useFestStore((s) => s.colleges)
  const deleteParticipant = useFestStore((s) => s.deleteParticipant)
  const showToast = useFestStore((s) => s.showToast)

  const [selectedId, setSelectedId] = useState(participants[0]?.id ?? 'part-1')
  const [side, setSide] = useState<'front' | 'back'>('front')
  const [accent, setAccent] = useState('#38BDF8')
  const [nameY, setNameY] = useState(56)

  const person = participants.find((p) => p.id === selectedId) ?? participants[0]
  const col = colleges.find((c) => c.id === person?.collegeId)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Digital ID Card Designer</h1>
        <p className="text-xs opacity-70 mt-1">Customize badge layout, preview front/back, and simulate bulk export.</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={cn('lg:col-span-5 rounded-2xl border p-5 space-y-4', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
          <div>
            <label className="text-xs opacity-70 block mb-1">
              Preview Participant ({participants.length} in the roster)
            </label>
            <div className="flex items-center gap-2">
              <select
                value={person?.id ?? ''}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              >
                {participants.length === 0 && <option value="">No participants yet</option>}
                {participants.map((p) => (
                  <option key={p.id} value={p.id} className="text-black">{p.chestNumber} — {p.fullName}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (!person) return
                  deleteParticipant(person.id)
                  showToast(`${person.fullName} removed from the roster`)
                }}
                disabled={!person}
                className="shrink-0 rounded-xl border border-red-500/40 px-3 py-2 text-xs text-red-400 cursor-pointer disabled:opacity-40"
              >
                Remove
              </button>
            </div>
            <p className="mt-1 text-[11px] opacity-60">
              The list is the live roster. Removing a participant here takes them out of it.
            </p>
          </div>
          <div>
            <label className="text-xs opacity-70 block mb-1">Name Vertical Position ({nameY}%)</label>
            <input type="range" min={35} max={75} value={nameY} onChange={(e) => setNameY(Number(e.target.value))} className="w-full accent-[#38BDF8]" />
          </div>
          <div className="flex gap-2">
            {['#38BDF8', '#FF4D2E', '#3E8E6E'].map((c) => (
              <button key={c} type="button" onClick={() => setAccent(c)} className="w-7 h-7 rounded-full border border-white/30 cursor-pointer" style={{ backgroundColor: c }} aria-label={`Color ${c}`} />
            ))}
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={() => setSide(side === 'front' ? 'back' : 'front')} className="rounded-xl border border-current/20 px-4 py-2 text-xs cursor-pointer">
              Flip to {side === 'front' ? 'Back' : 'Front'}
            </button>
            <button type="button" onClick={() => showToast('Simulated bulk ID card PDF pack generated for 50 colleges')} className="rounded-xl bg-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-semibold cursor-pointer">
              Bulk Export (Simulated)
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 flex justify-center">
          <div className="w-80 h-[470px] rounded-3xl bg-[#131216] text-[#F5F2EA] border-2 p-6 relative overflow-hidden shadow-2xl flex flex-col justify-between" style={{ borderColor: accent }}>
            {side === 'front' ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold tracking-widest text-sm" style={{ color: accent }}>THANAFUS 2026</span>
                  <span className="text-[10px] uppercase opacity-70">ARTIST PASS</span>
                </div>
                <div className="w-24 h-24 rounded-2xl mx-auto flex items-center justify-center font-display text-2xl font-bold bg-[#1F1F1D]" style={{ color: accent }}>
                  {person?.avatarSeed}
                </div>
                <div style={{ marginTop: `${(nameY - 56) * 2}px` }} className="text-center space-y-1">
                  <p className="font-heading text-xl font-bold">{person?.fullName}</p>
                  <p className="text-xs opacity-75">{col?.shortName}</p>
                  <p className="font-mono text-sm font-bold pt-1" style={{ color: accent }}>{person?.chestNumber}</p>
                </div>
                <div className="rounded-xl bg-white text-[#111015] p-2.5 text-center text-[10px] font-mono">
                  [ QR CODE PLACEHOLDER: {person?.chestNumber} ]
                </div>
              </>
            ) : (
              <div className="my-auto text-center space-y-4">
                <p className="font-heading font-bold text-lg" style={{ color: accent }}>Festival Pass Guidelines</p>
                <p className="text-xs opacity-75 leading-relaxed">
                  Present this digital badge at Green Room QR desks 30 minutes prior to stage call. Non-transferable.
                </p>
                <p className="text-[11px] font-mono opacity-60">Verification: {person?.chestNumber}-DEMO</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export const AdminAppealsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const appeals = useFestStore((s) => s.appeals)
  const replacements = useFestStore((s) => s.replacements)
  const colleges = useFestStore((s) => s.colleges)
  const events = useFestStore((s) => s.events)
  const resolveAppeal = useFestStore((s) => s.resolveAppeal)
  const resolveReplacement = useFestStore((s) => s.resolveReplacement)
  const deleteAppeal = useFestStore((s) => s.deleteAppeal)
  const deleteReplacement = useFestStore((s) => s.deleteReplacement)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="font-heading text-2xl font-bold">Appeals &amp; Participant Replacements</h1>
        {appeals.map((a) => (
          <div key={a.id} className={cn('rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
            <div>
              <StatusBadge label={a.status.replace('_', ' ')} variant={a.status === 'approved' ? 'green' : a.status === 'rejected' ? 'danger' : 'gold'} />
              <h3 className="font-heading font-semibold mt-2">{a.title}</h3>
              <p className="text-xs opacity-75">{colleges.find((c) => c.id === a.collegeId)?.shortName} • {events.find((e) => e.id === a.eventId)?.code} • {a.description}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => resolveAppeal(a.id, 'approved', 'Upheld by Jury Desk')} className="rounded-xl bg-emerald-500/20 text-emerald-400 px-3 py-1.5 text-xs cursor-pointer">Approve</button>
              <button type="button" onClick={() => resolveAppeal(a.id, 'rejected', 'No rule violation found')} className="rounded-xl bg-rose-500/20 text-rose-400 px-3 py-1.5 text-xs cursor-pointer">Reject</button>
              {confirmDelete === `appeal-${a.id}` ? (
                <>
                  <button type="button" onClick={() => { deleteAppeal(a.id); setConfirmDelete(null) }} className="rounded-xl bg-red-600 text-white px-3 py-1.5 text-xs font-bold cursor-pointer">Delete for good</button>
                  <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-xl border border-current/25 px-3 py-1.5 text-xs cursor-pointer">Cancel</button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(`appeal-${a.id}`)} className="rounded-xl border border-red-500/40 text-red-400 px-3 py-1.5 text-xs cursor-pointer">Delete</button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h2 className="font-heading text-xl font-bold">Replacement Requests</h2>
        {replacements.map((r) => (
          <div key={r.id} className={cn('rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
            <div>
              <StatusBadge label={r.status} variant={r.status === 'approved' ? 'green' : 'gold'} />
              <p className="text-sm font-semibold mt-2">{r.reason}</p>
              <p className="text-xs opacity-70">{colleges.find((c) => c.id === r.collegeId)?.shortName} • {r.previousParticipantId} → {r.newParticipantId}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {r.status === 'pending' && (
                <>
                  <button type="button" onClick={() => resolveReplacement(r.id, 'approved')} className="rounded-xl bg-emerald-500/20 text-emerald-400 px-3 py-1.5 text-xs cursor-pointer">Approve</button>
                  <button type="button" onClick={() => resolveReplacement(r.id, 'rejected')} className="rounded-xl bg-rose-500/20 text-rose-400 px-3 py-1.5 text-xs cursor-pointer">Reject</button>
                </>
              )}
              {confirmDelete === `replacement-${r.id}` ? (
                <>
                  <button type="button" onClick={() => { deleteReplacement(r.id); setConfirmDelete(null) }} className="rounded-xl bg-red-600 text-white px-3 py-1.5 text-xs font-bold cursor-pointer">Delete for good</button>
                  <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-xl border border-current/25 px-3 py-1.5 text-xs cursor-pointer">Cancel</button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(`replacement-${r.id}`)} className="rounded-xl border border-red-500/40 text-red-400 px-3 py-1.5 text-xs cursor-pointer">Delete</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export const AdminReportsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const colleges = useFestStore((s) => s.colleges)
  const certificates = useFestStore((s) => s.certificates)
  const events = useFestStore((s) => s.events)
  const scores = useFestStore((s) => s.scores)
  const participants = useFestStore((s) => s.participants)
  const registrations = useFestStore((s) => s.registrations)
  const showToast = useFestStore((s) => s.showToast)

  const publishedEvents = events.filter((ev) => ev.resultsPublished)
  const publishedResults = scores
    .filter((score) => publishedEvents.some((ev) => ev.id === score.eventId))
    .map((score) => {
      const ev = events.find((each) => each.id === score.eventId)
      const registration = registrations.find((each) => each.id === score.registrationId)
      const person = registration
        ? participants.find((each) => registration.participantIds.includes(each.id))
        : undefined
      const college = colleges.find((each) => each.id === score.collegeId)
      return {
        event: ev ? `${ev.code} ${ev.title}` : score.eventId,
        position: score.position ? `#${score.position}` : score.grade ? `Grade ${score.grade}` : '-',
        name: person?.fullName ?? score.codeLetter ?? 'Participant',
        college: college?.name ?? '',
        points: String(score.pointsAwarded ?? ''),
      }
    })

  const exportResultsPdf = () => {
    const printedOn = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    const blob = buildTablePdf({
      title: 'THANAFUS 7.0 - PUBLISHED RESULTS',
      subtitle: `${publishedEvents.length} published items`,
      meta: `Printed ${printedOn}`,
      sections: [
        {
          heading: 'Results',
          emptyNote: 'No item has published results yet. Publish a result in Scoring & Results first.',
          columns: [
            { label: 'Item', width: 190 },
            { label: 'Position', width: 70 },
            { label: 'Participant', width: 120 },
            { label: 'College', width: 120 },
            { label: 'Pts', width: 40 },
          ],
          rows: publishedResults.map((row) => [row.event, row.position, row.name, row.college, row.points]),
        },
      ],
    })
    downloadBlob(blob, 'thanafus-published-results.pdf')
  }

  const exportCertificatesCsv = () => {
    downloadCsvFile(
      'thanafus-issued-certificates.csv',
      ['Verification code', 'Event', 'Name', 'Position or role', 'Issued'],
      certificates.map((c) => [c.verificationCode, c.eventTitle, c.recipientName, c.positionOrRole, c.issuedDate]),
    )
    showToast(`Exported ${certificates.length} certificate record${certificates.length === 1 ? '' : 's'}`)
  }

  const exportStandingsCsv = () => {
    downloadCsvFile(
      'thanafus-50-colleges-standings.csv',
      ['Gateway', 'Gateway Rank', 'Code', 'College', 'City', 'Earned', 'Penalty', 'Total'],
      [...colleges]
        .sort((a, b) => gatewayOrder(collegeGateway(a)) - gatewayOrder(collegeGateway(b)) || a.rank - b.rank)
        .map((c) => [
          collegeGateway(c),
          c.rank,
          c.code,
          c.name,
          c.city,
          c.earnedPoints,
          c.penaltyPoints,
          c.totalPoints,
        ])
    )
    showToast('Exported real CSV report of 50 colleges')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Certificates &amp; Reports</h1>
        <p className="text-xs opacity-70 mt-1">Every export here reads the live festival data.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button type="button" onClick={exportStandingsCsv} className="rounded-2xl border border-[#38BDF8]/30 bg-[#38BDF8]/15 p-5 text-left hover:bg-[#38BDF8]/25 cursor-pointer">
          <Download className="w-5 h-5 text-[#38BDF8] mb-2" />
          <p className="font-heading font-semibold">College Points (Real CSV)</p>
          <p className="text-xs opacity-70 mt-1">Downloads 50-college standings</p>
        </button>
        <button type="button" onClick={exportResultsPdf} className={cn('rounded-2xl border p-5 text-left cursor-pointer', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
          <Download className="w-5 h-5 text-[#38BDF8] mb-2" />
          <p className="font-heading font-semibold">Published Results (PDF)</p>
          <p className="text-xs opacity-70 mt-1">{publishedResults.length} result lines from {publishedEvents.length} published items</p>
        </button>
        <button type="button" onClick={exportCertificatesCsv} className={cn('rounded-2xl border p-5 text-left cursor-pointer', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
          <Download className="w-5 h-5 text-[#38BDF8] mb-2" />
          <p className="font-heading font-semibold">Issued Certificates (CSV)</p>
          <p className="text-xs opacity-70 mt-1">{certificates.length} issued records</p>
        </button>
      </div>
    </div>
  )
}

export const AdminSettingsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const addAnnouncement = useFestStore((s) => s.addAnnouncement)
  const showToast = useFestStore((s) => s.showToast)
  const auditLogs = useFestStore((s) => s.auditLogs)
  const participants = useFestStore((s) => s.participants)
  const registrations = useFestStore((s) => s.registrations)
  const scores = useFestStore((s) => s.scores)
  const judges = useFestStore((s) => s.judges)
  const events = useFestStore((s) => s.events)
  const colleges = useFestStore((s) => s.colleges)
  const clearAllEventData = useFestStore((s) => s.clearAllEventData)
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [clearConfirm, setClearConfirm] = useState('')
  const [clearing, setClearing] = useState(false)

  const handleBroadcast = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !message.trim()) return
    addAnnouncement({ title, message, audience: 'all', urgent: true })
    setTitle('')
    setMessage('')
  }

  const handleExportBackup = () => {
    const state = useFestStore.getState()
    const snapshot = {
      exportedAt: new Date().toISOString(),
      colleges: state.colleges,
      participants: state.participants,
      events: state.events,
      registrations: state.registrations,
      scores: state.scores,
      judges: state.judges,
      penalties: state.penalties,
      appeals: state.appeals,
      participationLimits: state.participationLimits,
    }
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `THANAFUS-Backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('Downloaded full database backup JSON')
  }

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'))
        useFestStore.setState((prev) => ({
          ...prev,
          ...(Array.isArray(parsed.colleges) && parsed.colleges.length > 0 ? { colleges: parsed.colleges } : {}),
          ...(Array.isArray(parsed.participants) ? { participants: parsed.participants } : {}),
          ...(Array.isArray(parsed.events) && parsed.events.length > 0 ? { events: parsed.events } : {}),
          ...(Array.isArray(parsed.registrations) ? { registrations: parsed.registrations } : {}),
          ...(Array.isArray(parsed.scores) ? { scores: parsed.scores } : {}),
          ...(Array.isArray(parsed.judges) && parsed.judges.length > 0 ? { judges: parsed.judges } : {}),
          ...(Array.isArray(parsed.penalties) ? { penalties: parsed.penalties } : {}),
          ...(Array.isArray(parsed.appeals) ? { appeals: parsed.appeals } : {}),
          ...(parsed.participationLimits ? { participationLimits: parsed.participationLimits } : {}),
        }))
        showToast('Backup restored & synced to Supabase database!')
      } catch {
        showToast('Invalid backup JSON file')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">System Settings, Database Backup &amp; Audit Logs</h1>

      {/* Database Backup & Restore */}
      <div className={cn('rounded-2xl border p-5 space-y-4', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading font-semibold text-[#38BDF8]">Supabase Cloud Sync &amp; JSON Backup</h2>
            <p className="text-xs opacity-70 mt-0.5">
              Live Database: <strong>{colleges.length}</strong> colleges • <strong>{events.length}</strong> programs • <strong>{participants.length}</strong> participants • <strong>{registrations.length}</strong> registrations • <strong>{scores.length}</strong> scores • <strong>{judges.length}</strong> judges
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="rounded-xl bg-[#F4A629] text-[#111015] px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download Backup (JSON)
            </button>
            <label className="rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              Restore Backup (JSON)
              <input type="file" accept=".json,application/json" onChange={handleImportBackup} className="hidden" />
            </label>
          </div>
        </div>
      </div>

      <form onSubmit={handleBroadcast} className={cn('rounded-2xl border p-5 space-y-3', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
        <h2 className="font-heading font-semibold">Broadcast Live Announcement</h2>
        <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Announcement title..." className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
        <input type="text" required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Message for stages, TV display & dashboards..." className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-semibold cursor-pointer">Send Broadcast</button>
      </form>
      <div className="rounded-2xl border border-red-500/40 bg-red-500/5 p-5 space-y-3">
        <h2 className="font-heading font-semibold text-red-400">Danger zone: clear all fest data</h2>
        <p className="text-xs opacity-80">
          Deletes every registration, participant, score, result version, penalty, appeal, replacement request and
          schedule slot, here and in the shared database, so every device sees it gone. Colleges, events, judges and
          accounts are kept. Download a backup first if there is any doubt. This cannot be undone.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={clearConfirm}
            onChange={(e) => setClearConfirm(e.target.value)}
            placeholder="Type CLEAR ALL to confirm"
            className="rounded-xl border border-red-400/40 bg-transparent px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={clearConfirm.trim().toUpperCase() !== 'CLEAR ALL' || clearing}
            onClick={async () => {
              setClearing(true)
              const ok = await clearAllEventData()
              setClearing(false)
              setClearConfirm('')
              showToast(ok ? 'All fest data cleared everywhere' : 'Cleared here, but the shared row refused it. Reload and try again.')
            }}
            className="rounded-xl bg-red-500 text-white px-4 py-2 text-xs font-extrabold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {clearing ? 'Clearing...' : 'Clear all data'}
          </button>
        </div>
      </div>

      <div className={cn('rounded-2xl border p-5 space-y-2', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
        <h2 className="font-heading font-semibold mb-2">Immutable Audit Log (Demo)</h2>
        {auditLogs.map((l) => (
          <div key={l.id} className="text-xs py-2 border-b border-current/10 flex justify-between">
            <span><strong>{l.action}</strong> — {l.target} ({l.actor})</span>
            <span className="opacity-60">{l.timestamp}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
