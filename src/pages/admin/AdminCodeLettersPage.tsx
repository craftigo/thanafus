import React, { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Eraser,
  Filter,
  RotateCcw,
  Save,
  Search,
  Shield,
  Shuffle,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import type { Participant } from '@/types'
import { codeText } from '@/utils/participantCodes'
import { AGE_CATEGORY_LABELS } from '@/config/ageCategories'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { cn } from '@/utils/cn'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

function indexToCodeLetter(idx: number): string {
  if (idx < 26) return LETTERS[idx]
  const first = LETTERS[Math.floor(idx / 26) - 1] || 'A'
  const second = LETTERS[idx % 26]
  return `${first}${second}`
}

/**
 * What the Chest No column shows.
 *
 * The column keeps its name and its place, but the number in it is the student's own
 * HFZ code (HFZ001), the one the ID card and the printed forms carry, not the chest
 * number the college gave them: the roster keeps that number untouched, so this is a
 * display-only swap and no stored row changes. A student with no code shows "No HFZ"
 * instead of a number that would read as a code, and an entry with nobody on record
 * (a team entry with no members attached) shows a dash.
 */
function chestColumnFor(
  reg: { codeLetter?: string; participantIds: string[] },
  participants: Participant[],
): { text: string; missing: boolean } {
  const roster = reg.participantIds
    .map((pid) => participants.find((p) => p.id === pid))
    .filter((person): person is Participant => Boolean(person))
  const codes = roster.map((person) => codeText(person.codeLetter)).filter(Boolean)
  if (codes.length > 0) return { text: codes.join(', '), missing: false }
  // An entry saved before its students carried a code can still hold the captain's
  // code in its own field; the judge sheet reads that field the same way.
  const own = (reg.codeLetter ?? '').trim()
  if (/^HFZ\d+$/i.test(own)) return { text: own.toUpperCase(), missing: false }
  return { text: roster.length > 0 ? 'No HFZ' : '—', missing: true }
}

export const AdminCodeLettersPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const events = useFestStore((s) => s.events)
  const registrations = useFestStore((s) => s.registrations)
  const participants = useFestStore((s) => s.participants)
  const colleges = useFestStore((s) => s.colleges)
  const updateRegistrationCodeLetters = useFestStore((s) => s.updateRegistrationCodeLetters)
  const showToast = useFestStore((s) => s.showToast)

  const [viewMode, setViewMode] = useState<'sheets' | 'scanner'>('sheets')
  const [shuffleDrawOn, setShuffleDrawOn] = useState(false)
  const [gatewayFilter, setGatewayFilter] = useState<string>('all')
  const [catFilter, setCatFilter] = useState<'all' | 'junior' | 'senior' | 'general'>('all')
  const [typeFilter, setTypeFilter] = useState<'all' | 'stage' | 'off_stage' | 'individual' | 'group'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)
  const [draftCodes, setDraftCodes] = useState<Record<string, string>>({})
  const [chestSearch, setChestSearch] = useState('')

  // Code Letter Shuffle & Custom Draw state
  const [shuffleCat, setShuffleCat] = useState<'all' | 'junior' | 'senior' | 'general'>('all')
  const [shuffleEventId, setShuffleEventId] = useState<string>('')
  const [batchPreset, setBatchPreset] = useState<'3' | '6' | '9' | '12' | 'custom'>('6')
  const [customBatch, setCustomBatch] = useState<number>(6)
  const [manualCandidateQuery, setManualCandidateQuery] = useState('')
  const [manualCodeLetter, setManualCodeLetter] = useState('')
  const [isShuffling, setIsShuffling] = useState(false)
  const [scrambleTick, setScrambleTick] = useState(0)
  const [shuffledSlots, setShuffledSlots] = useState<
    Array<{
      slotIdx: number
      codeLetter: string
      registrationId: string
      cdicInput: string
      assignedLabel?: string
      revealed: boolean
      editing: boolean
    }>
  >([])

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return events.filter((ev) => {
      if (catFilter !== 'all' && !ev.ageCategories.includes(catFilter)) return false
      if (typeFilter === 'stage' && ev.stageType !== 'stage') return false
      if (typeFilter === 'off_stage' && ev.stageType !== 'off_stage') return false
      if (typeFilter === 'individual' && ev.participationType !== 'individual') return false
      if (typeFilter === 'group' && ev.participationType !== 'group') return false
      if (q && !ev.title.toLowerCase().includes(q) && !ev.code.toLowerCase().includes(q)) return false
      return true
    })
  }, [events, catFilter, typeFilter, searchQuery])

  const resolveRegGw = (r: (typeof registrations)[number]) =>
    r.gateway || colleges.find((c) => c.id === r.collegeId)?.district || 'Gateway 1 · Azhiyur'

  const activeEvent = events.find((e) => e.id === selectedEventId)
  const activeRegistrations = useMemo(() => {
    if (!activeEvent) return []
    return registrations.filter(
      (r) =>
        r.eventId === activeEvent.id &&
        r.status !== 'rejected' &&
        (gatewayFilter === 'all' || resolveRegGw(r) === gatewayFilter)
    )
  }, [registrations, activeEvent, gatewayFilter])

  const openSheet = (evId: string) => {
    const regs = registrations.filter((r) => r.eventId === evId && r.status !== 'rejected')
    const initial: Record<string, string> = {}
    regs.forEach((r) => {
      initial[r.id] = r.codeLetter || ''
    })
    setDraftCodes(initial)
    setSelectedEventId(evId)
  }

  const handleShuffleAssign = () => {
    if (activeRegistrations.length === 0) return
    const indices = activeRegistrations.map((_, idx) => idx)
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[indices[i], indices[j]] = [indices[j], indices[i]]
    }
    const next: Record<string, string> = {}
    activeRegistrations.forEach((r, idx) => {
      next[r.id] = indexToCodeLetter(indices[idx])
    })
    setDraftCodes(next)
    showToast('Randomly shuffled secret code letters — click Save to apply!')
  }

  const handleClearSheet = () => {
    const cleared: Record<string, string> = {}
    activeRegistrations.forEach((r) => {
      cleared[r.id] = ''
    })
    setDraftCodes(cleared)
  }

  const handleSaveSheet = () => {
    const updates = activeRegistrations.map((r) => ({
      registrationId: r.id,
      codeLetter: draftCodes[r.id] ?? r.codeLetter ?? '',
    }))
    updateRegistrationCodeLetters(updates)
  }

  // Chest No / Scanner lookup
  const matchedCandidate = useMemo(() => {
    const q = chestSearch.trim().toUpperCase()
    if (!q) return undefined
    return participants.find((p) => p.chestNumber.toUpperCase() === q)
  }, [participants, chestSearch])

  const candidateRegs = useMemo(() => {
    if (!matchedCandidate) return []
    return registrations.filter(
      (r) => r.status !== 'rejected' && r.participantIds.includes(matchedCandidate.id)
    )
  }, [registrations, matchedCandidate])

  const shuffleFilteredEvents = useMemo(
    () => events.filter((ev) => shuffleCat === 'all' || ev.ageCategories.includes(shuffleCat)),
    [events, shuffleCat]
  )
  const shuffleEvent = events.find((e) => e.id === shuffleEventId)
  const shuffleEventRegs = useMemo(() => {
    if (!shuffleEvent) return []
    return registrations.filter(
      (r) =>
        r.eventId === shuffleEvent.id &&
        r.status !== 'rejected' &&
        (gatewayFilter === 'all' || resolveRegGw(r) === gatewayFilter)
    )
  }, [registrations, shuffleEvent, gatewayFilter])

  const effectiveBatchSize =
    batchPreset === 'custom' ? Math.max(1, customBatch) : Number(batchPreset)

  const unassignedShuffleRegs = useMemo(
    () => shuffleEventRegs.filter((r) => !r.codeLetter?.trim()),
    [shuffleEventRegs]
  )

  const handleSetCustomLetter = (e: React.FormEvent) => {
    e.preventDefault()
    if (!shuffleEvent) {
      showToast('Please select a program/event first.')
      return
    }
    const q = manualCandidateQuery.trim().toLowerCase()
    const letter = manualCodeLetter.trim().toUpperCase()
    if (!q || !letter) {
      showToast('Enter both candidate chest/name and custom code letter.')
      return
    }
    const targetReg = shuffleEventRegs.find((r) => {
      if (r.teamName?.toLowerCase().includes(q)) return true
      return r.participantIds.some((pid) => {
        const p = participants.find((pt) => pt.id === pid)
        return (
          p?.chestNumber.toLowerCase() === q ||
          p?.fullName.toLowerCase().includes(q)
        )
      })
    })
    if (!targetReg) {
      showToast(`No candidate matching "${manualCandidateQuery.trim()}" found in ${shuffleEvent.title}.`)
      return
    }
    updateRegistrationCodeLetters([{ registrationId: targetReg.id, codeLetter: letter }])
    setManualCandidateQuery('')
    setManualCodeLetter('')
  }

  const buildShuffledSlots = (onlyUnrevealed: boolean) => {
    if (!shuffleEvent) {
      showToast('Please choose an event first!')
      return
    }
    // Exclude code letters already assigned manually or in revealed slots
    const reserved = new Set(
      shuffleEventRegs.map((r) => r.codeLetter?.trim().toUpperCase()).filter(Boolean)
    )
    if (onlyUnrevealed) {
      shuffledSlots
        .filter((s) => s.revealed)
        .forEach((s) => reserved.add(s.codeLetter.toUpperCase()))
    }

    const availableLetters: string[] = []
    let cursor = 0
    while (availableLetters.length < effectiveBatchSize) {
      const candidate = indexToCodeLetter(cursor++)
      if (!reserved.has(candidate)) availableLetters.push(candidate)
    }

    for (let i = availableLetters.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[availableLetters[i], availableLetters[j]] = [availableLetters[j], availableLetters[i]]
    }

    if (onlyUnrevealed && shuffledSlots.length > 0) {
      let ptr = 0
      setShuffledSlots((prev) =>
        prev.map((slot) =>
          slot.revealed
            ? slot
            : {
                ...slot,
                codeLetter: availableLetters[ptr++] || slot.codeLetter,
              }
        )
      )
      showToast('Re-shuffled remaining unrevealed slots!')
      return
    }

    const slots = availableLetters.map((codeLetter, idx) => ({
      slotIdx: idx + 1,
      codeLetter,
      registrationId: unassignedShuffleRegs[idx]?.id || '',
      cdicInput: '',
      assignedLabel: undefined,
      revealed: false,
      editing: false,
    }))

    setShuffledSlots(slots)
    setIsShuffling(true)
    const scrambleInterval = setInterval(() => {
      setScrambleTick((t) => t + 1)
    }, 90)
    setTimeout(() => {
      clearInterval(scrambleInterval)
      setIsShuffling(false)
      showToast('Shuffle complete! Click a card to reveal, then enter CDIC Number.')
    }, 950)
  }

  const normalizeCdic = (v: string) => v.replace(/\s+/g, '').trim().toUpperCase()

  const handleAssignSlotByCdic = (idx: number) => {
    const slot = shuffledSlots[idx]
    if (!slot || !shuffleEvent) return
    const queryNorm = normalizeCdic(slot.cdicInput)
    if (!queryNorm) {
      showToast('Please enter a CDIC Number (e.g. TH 001).')
      return
    }

    const matchedParticipant = participants.find(
      (p) => normalizeCdic(p.chestNumber) === queryNorm
    )
    if (!matchedParticipant) {
      showToast(`No candidate found with CDIC Number "${slot.cdicInput.trim()}".`)
      return
    }

    const matchedReg = shuffleEventRegs.find((r) =>
      r.participantIds.includes(matchedParticipant.id)
    )
    if (!matchedReg) {
      showToast(
        `${matchedParticipant.fullName} (${matchedParticipant.chestNumber}) is not registered in ${shuffleEvent.title}.`
      )
      return
    }

    const letter = slot.codeLetter.trim().toUpperCase()
    updateRegistrationCodeLetters([{ registrationId: matchedReg.id, codeLetter: letter }])
    setShuffledSlots((prev) =>
      prev.map((s, i) =>
        i === idx
          ? {
              ...s,
              registrationId: matchedReg.id,
              assignedLabel: `${matchedParticipant.fullName} (${matchedParticipant.chestNumber})`,
            }
          : s
      )
    )
  }

  const handleStartShuffle = () => buildShuffledSlots(false)
  const handleReshuffleRemaining = () => buildShuffledSlots(true)

  const handleApplyShuffle = () => {
    const valid = shuffledSlots.filter((s) => s.registrationId && s.codeLetter.trim())
    if (valid.length === 0) {
      showToast('Assign at least one participant/team to a shuffled slot first.')
      return
    }
    updateRegistrationCodeLetters(
      valid.map((s) => ({
        registrationId: s.registrationId,
        codeLetter: s.codeLetter.trim().toUpperCase(),
      }))
    )
  }

  const cardSurface = cn(
    'rounded-2xl border p-5 transition',
    light ? 'bg-white border-slate-200' : 'bg-[#17161B]/95 border-white/10'
  )

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F4A629]/15 border border-[#F4A629]/30 flex items-center justify-center text-[#F4A629] shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#F4A629]">
              Candidate Code Letter Manager
            </h1>
            <p className="text-xs opacity-70 mt-0.5">
              Assign secret code letters for events. Unassigned or absent candidates remain blank and are hidden from judges.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('sheets')}
            className={cn(
              'rounded-xl px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition',
              viewMode === 'sheets'
                ? 'bg-[#F4A629] text-[#111015] shadow'
                : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
            )}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Events Sheet View</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('scanner')}
            className={cn(
              'rounded-xl px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition',
              viewMode === 'scanner'
                ? 'bg-[#F4A629] text-[#111015] shadow'
                : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
            )}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Chest No / Scanner</span>
          </button>
        </div>
      </div>

      {/* Code Letter Shuffle & Custom Draw Banner */}
      <div className="rounded-2xl border border-violet-500/35 bg-gradient-to-r from-[#1A103D] via-[#22154D] to-[#131940] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-violet-500/25 border border-violet-400/35 flex items-center justify-center text-violet-300 shrink-0">
            <Shuffle className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-heading text-sm sm:text-base font-bold text-white">
                {shuffleDrawOn ? 'Code Letter Shuffle' : 'Code Letter Shuffle & Custom Draw'}
              </h2>
              {shuffleDrawOn && (
                <span className="rounded-md bg-violet-500/30 border border-violet-400/40 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-violet-200">
                  ACTIVE
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300">
              {shuffleDrawOn
                ? 'Random raffle draw & custom code letter manager'
                : 'Random raffle draw with custom code letter & member assignment'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setShuffleDrawOn((v) => !v)
            setShuffledSlots([])
          }}
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-extrabold cursor-pointer transition',
            shuffleDrawOn
              ? 'border-violet-400 bg-violet-600 text-white shadow-lg shadow-violet-900/50'
              : 'border-white/15 bg-white/10 text-slate-300'
          )}
        >
          <span
            className={cn(
              'w-3.5 h-3.5 rounded-full transition-colors',
              shuffleDrawOn ? 'bg-white' : 'bg-white/80'
            )}
          />
          <span>{shuffleDrawOn ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      {/* Gateway Scope Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
          Gateway Scope:
        </span>
        {['all', 'Gateway 1 · Azhiyur', 'Gateway 2 · Athinhal', 'Gateway 3 · Alakkode'].map((gw) => (
          <button
            key={gw}
            type="button"
            onClick={() => {
              setGatewayFilter(gw)
              setShuffledSlots([])
            }}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition',
              gatewayFilter === gw
                ? 'bg-[#38BDF8] text-[#111015]'
                : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
            )}
          >
            {gw === 'all' ? 'All Gateways' : gw}
          </button>
        ))}
      </div>

      {/* SHUFFLE MODE PANEL (when toggle is ON) */}
      {shuffleDrawOn && (
        <div className="space-y-4">
          <div className={cn(cardSurface, 'space-y-5 border-violet-500/25')}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-violet-400" />
                  <span>Category Filter:</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {([
                    { id: 'all', label: 'All Categories' },
                    { id: 'junior', label: 'Junior' },
                    { id: 'senior', label: 'Senior' },
                    { id: 'general', label: 'General' },
                  ] as const).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setShuffleCat(tab.id)
                        setShuffleEventId('')
                        setShuffledSlots([])
                      }}
                      className={cn(
                        'px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition',
                        shuffleCat === tab.id
                          ? 'bg-violet-600 text-white shadow'
                          : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <span className="text-xs font-bold text-violet-400">
                {shuffleFilteredEvents.length} Programs Found
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
              <div className="lg:col-span-6 space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                  Select Program / Event
                </label>
                <CustomSelect
                  value={shuffleEventId}
                  onChange={(val) => {
                    setShuffleEventId(val)
                    setShuffledSlots([])
                  }}
                  placeholder="Choose an event..."
                  options={shuffleFilteredEvents.map((ev) => ({
                    value: ev.id,
                    label: `${ev.code} — ${ev.title}`,
                    badge: ev.participationType,
                  }))}
                />
              </div>

              <div className="lg:col-span-6 space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                  Shuffle Batch Size
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {(['3', '6', '9', '12', 'custom'] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setBatchPreset(preset)}
                      className={cn(
                        'px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition',
                        batchPreset === preset
                          ? 'bg-violet-600 text-white shadow'
                          : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                      )}
                    >
                      {preset === 'custom' ? 'Custom' : preset}
                    </button>
                  ))}
                  {batchPreset === 'custom' && (
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={customBatch}
                      onChange={(e) => setCustomBatch(Math.max(1, Number(e.target.value)))}
                      className="w-20 rounded-xl border border-violet-400/40 bg-white/[0.06] px-3 py-2 text-xs font-bold text-white text-center"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Selected Event Summary + Custom Code Letter & Member ID */}
          {shuffleEvent && (
            <>
              <div className={cn(cardSurface, 'flex flex-wrap items-center justify-between gap-3 py-4')}>
                <div>
                  <h3 className="font-heading text-base font-extrabold text-white">
                    {shuffleEvent.title}
                  </h3>
                  <p className="text-xs text-slate-400 capitalize">
                    Category: <strong className="text-slate-200">{shuffleEvent.ageCategories.join(', ')}</strong> • Type:{' '}
                    <strong className="text-slate-200">{shuffleEvent.participationType}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="rounded-lg border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-violet-200">
                    {shuffleEventRegs.length} Total Candidates
                  </span>
                  <span className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-emerald-300">
                    {unassignedShuffleRegs.length} Unassigned
                  </span>
                  <span className="rounded-lg border border-[#F4A629]/35 bg-[#F4A629]/15 px-3 py-1 text-[#F4A629]">
                    Batch: {effectiveBatchSize} Slots
                  </span>
                </div>
              </div>

              {/* Custom Code Letter & Member ID */}
              <form
                onSubmit={handleSetCustomLetter}
                className="rounded-2xl border border-[#F4A629]/30 bg-gradient-to-r from-[#1A1612] via-[#13172B] to-[#17161B] p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-heading text-sm font-extrabold text-[#F4A629] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      <span>Custom Code Letter &amp; Member ID</span>
                    </h4>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Set custom code letter and member ID directly. Once assigned, this code letter will{' '}
                      <strong className="text-[#F4A629]">NEVER</strong> be repeated in the shuffle draw.
                    </p>
                  </div>
                  <span className="rounded-md border border-[#F4A629]/30 bg-[#F4A629]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F4A629]">
                    Manual / Custom Option
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-5 space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Candidate (CDIC Number or Name)
                    </label>
                    <input
                      type="text"
                      value={manualCandidateQuery}
                      onChange={(e) => setManualCandidateQuery(e.target.value)}
                      placeholder="TYPE CDIC NO (E.G. TH 001) OR NAME..."
                      className="w-full rounded-xl border border-white/15 bg-[#081026] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F4A629]"
                    />
                  </div>
                  <div className="md:col-span-4 space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Custom Code Letter
                    </label>
                    <input
                      type="text"
                      value={manualCodeLetter}
                      onChange={(e) => setManualCodeLetter(e.target.value.toUpperCase())}
                      placeholder="E.G. A, B, X..."
                      className="w-full rounded-xl border border-white/15 bg-[#081026] px-3.5 py-2.5 text-xs font-mono uppercase text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F4A629]"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-[#A17419] hover:bg-[#F4A629] hover:text-[#111015] text-white font-bold text-xs py-2.5 px-4 flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Set Custom Letter</span>
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isShuffling}
              onClick={handleStartShuffle}
              className="rounded-xl bg-violet-600 hover:bg-violet-500 text-white px-5 py-2.5 text-xs font-extrabold inline-flex items-center gap-2 shadow-lg shadow-violet-950/50 cursor-pointer transition disabled:opacity-60"
            >
              <Shuffle className={cn('w-4 h-4', isShuffling && 'animate-spin')} />
              <span>{isShuffling ? 'Shuffling...' : `Start Shuffle (${effectiveBatchSize} Slots)`}</span>
            </button>

            <button
              type="button"
              disabled={shuffledSlots.length === 0 || isShuffling}
              onClick={handleReshuffleRemaining}
              className="rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 px-4 py-2.5 text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition disabled:opacity-40"
            >
              <RotateCcw className={cn('w-3.5 h-3.5', isShuffling && 'animate-spin')} />
              <span>Re-shuffle Remaining</span>
            </button>

            {shuffledSlots.length > 0 && (
              <button
                type="button"
                onClick={handleApplyShuffle}
                className="rounded-xl bg-[#F4A629] hover:brightness-110 text-[#111015] px-5 py-2.5 text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition"
              >
                <Save className="w-4 h-4" />
                <span>Save &amp; Apply Code Letters</span>
              </button>
            )}
          </div>

          {shuffledSlots.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#38BDF8]">
                {isShuffling
                  ? 'Shuffling secret code letters...'
                  : 'Shuffle complete! Click a card to reveal, then enter CDIC Number to auto-add to this program.'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {shuffledSlots.map((slot, idx) => {
                  const previewLetter = LETTERS[(scrambleTick + idx * 5) % LETTERS.length]
                  return (
                    <motion.div
                      key={`${slot.slotIdx}-${isShuffling ? 'run' : 'idle'}`}
                      initial={isShuffling ? { scale: 0.94, y: 0 } : { opacity: 0, scale: 0.85, rotateY: 90 }}
                      animate={
                        isShuffling
                          ? {
                              y: [0, -10, 0],
                              rotate: [0, idx % 2 === 0 ? -4 : 4, 0],
                              scale: [1, 1.05, 1],
                            }
                          : { opacity: 1, scale: 1, rotateY: 0 }
                      }
                      transition={
                        isShuffling
                          ? { duration: 0.45, repeat: Infinity, delay: idx * 0.06 }
                          : { type: 'spring', stiffness: 260, damping: 20, delay: idx * 0.05 }
                      }
                      onClick={() => {
                        if (isShuffling) return
                        if (!slot.revealed) {
                          setShuffledSlots((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, revealed: true } : s))
                          )
                        }
                      }}
                      className={cn(
                        'rounded-2xl border p-4 min-h-[156px] flex flex-col items-center justify-center text-center transition cursor-pointer',
                        isShuffling
                          ? 'border-violet-400 bg-violet-950/50 shadow-lg shadow-violet-900/40'
                          : slot.assignedLabel
                            ? 'border-emerald-400/50 bg-emerald-950/20'
                            : slot.revealed
                              ? 'border-violet-400/50 bg-[#0D1636]'
                              : 'border-white/10 bg-[#111015] hover:border-violet-400/40'
                      )}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        SLOT {slot.slotIdx}
                      </span>

                      {isShuffling ? (
                        <span className="mt-2 font-display text-4xl font-black text-violet-300 animate-pulse">
                          {previewLetter}
                        </span>
                      ) : !slot.revealed ? (
                        <span className="mt-2 font-display text-4xl font-black text-slate-600">
                          ?
                        </span>
                      ) : (
                        <motion.div
                          initial={{ scale: 0.6, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                          className="w-full mt-2 space-y-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {slot.editing ? (
                            <input
                              type="text"
                              value={slot.codeLetter}
                              onChange={(e) => {
                                const val = e.target.value.toUpperCase()
                                setShuffledSlots((prev) =>
                                  prev.map((s, i) => (i === idx ? { ...s, codeLetter: val } : s))
                                )
                              }}
                              onBlur={() =>
                                setShuffledSlots((prev) =>
                                  prev.map((s, i) => (i === idx ? { ...s, editing: false } : s))
                                )
                              }
                              className="w-16 mx-auto block rounded-lg border border-violet-400/50 bg-violet-500/20 px-2 py-1 text-center font-mono text-lg font-black text-white uppercase"
                            />
                          ) : (
                            <button
                              type="button"
                              title="Click to customize code letter"
                              onClick={() =>
                                setShuffledSlots((prev) =>
                                  prev.map((s, i) => (i === idx ? { ...s, editing: true } : s))
                                )
                              }
                              className="font-display text-3xl font-black text-[#F4A629] hover:scale-105 transition cursor-pointer"
                            >
                              {slot.codeLetter}
                            </button>
                          )}

                          <form
                            onSubmit={(e) => {
                              e.preventDefault()
                              handleAssignSlotByCdic(idx)
                            }}
                            className="space-y-1.5"
                          >
                            <input
                              type="text"
                              value={slot.cdicInput}
                              onChange={(e) => {
                                const val = e.target.value.toUpperCase()
                                setShuffledSlots((prev) =>
                                  prev.map((s, i) => (i === idx ? { ...s, cdicInput: val } : s))
                                )
                              }}
                              placeholder="CDIC NO (E.G. TH 001)"
                              className="w-full rounded-lg border border-white/15 bg-[#081026] px-2.5 py-1.5 text-center font-mono text-[11px] font-bold text-white placeholder:text-slate-500 uppercase focus:outline-none focus:border-[#38BDF8]"
                            />
                            <button
                              type="submit"
                              className="w-full rounded-lg bg-[#38BDF8] hover:brightness-110 text-[#111015] py-1 text-[10px] font-extrabold cursor-pointer transition"
                            >
                              Assign CDIC →
                            </button>
                          </form>

                          {slot.assignedLabel && (
                            <p className="text-[10px] font-bold text-emerald-300 truncate">
                              ✓ {slot.assignedLabel}
                            </p>
                          )}
                        </motion.div>
                      )}
                    </motion.div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW MODE 1: CHEST NO / SCANNER */}
      {!shuffleDrawOn && viewMode === 'scanner' && (
        <div className={cn(cardSurface, 'space-y-5')}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={chestSearch}
                onChange={(e) => setChestSearch(e.target.value.toUpperCase())}
                placeholder="Enter Chest / CDIC Number (e.g. TH001)..."
                className="w-full rounded-xl border border-white/15 bg-white/[0.04] pl-10 pr-4 py-2.5 text-sm font-mono uppercase text-white placeholder:text-slate-400 focus:outline-none focus:border-[#F4A629]"
              />
            </div>
          </div>

          {!chestSearch.trim() ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              Enter a participant&apos;s Chest / CDIC Number above to view &amp; edit their secret Code Letters across all registered programs.
            </p>
          ) : !matchedCandidate ? (
            <p className="text-xs text-[#FF6B4A] py-6 text-center">
              No participant found with Chest / CDIC Number &ldquo;{chestSearch.trim()}&rdquo;.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                <div>
                  <h3 className="font-heading text-lg font-bold text-white">
                    {matchedCandidate.fullName}{' '}
                    <span className="font-mono text-xs text-[#38BDF8]">({matchedCandidate.chestNumber})</span>
                  </h3>
                  <p className="text-xs text-slate-400 capitalize">
                    {AGE_CATEGORY_LABELS[matchedCandidate.ageCategory as keyof typeof AGE_CATEGORY_LABELS] ?? 'Outside the cut-off'} • {colleges.find((c) => c.id === matchedCandidate.collegeId)?.name}
                  </p>
                </div>
              </div>
              {candidateRegs.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">No registered programs found for this participant.</p>
              ) : (
                <div className="space-y-2.5">
                  {candidateRegs.map((reg) => {
                    const ev = events.find((e) => e.id === reg.eventId)
                    const val = draftCodes[reg.id] ?? reg.codeLetter ?? ''
                    return (
                      <div
                        key={reg.id}
                        className="rounded-xl border border-white/10 bg-[#081026] p-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <span className="font-mono text-xs text-[#38BDF8]">{ev?.code}</span>
                          <p className="font-bold text-sm text-white">{ev?.title}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={val}
                            onChange={(e) =>
                              setDraftCodes((prev) => ({
                                ...prev,
                                [reg.id]: e.target.value.toUpperCase(),
                              }))
                            }
                            placeholder="Code (e.g. A)"
                            className="w-28 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-center font-mono text-sm font-bold text-[#F4A629] uppercase"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateRegistrationCodeLetters([
                                { registrationId: reg.id, codeLetter: val },
                              ])
                            }
                            className="rounded-lg bg-[#F4A629] text-[#111015] px-3 py-1.5 text-xs font-bold cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* VIEW MODE 2: EVENTS SHEET VIEW */}
      {!shuffleDrawOn && viewMode === 'sheets' && !activeEvent && (
        <div className={cn(cardSurface, 'space-y-5')}>
          {/* Category Selection Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-[#F4A629]" />
                <span>Category Selection:</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {([
                  { id: 'all', label: 'All Categories' },
                  { id: 'junior', label: 'Junior' },
                  { id: 'senior', label: 'Senior' },
                  { id: 'general', label: 'General' },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCatFilter(tab.id)}
                    className={cn(
                      'px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition',
                      catFilter === tab.id
                        ? 'bg-[#F4A629] text-[#111015]'
                        : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <span className="text-xs font-bold text-[#F4A629]">
              {filteredEvents.length} Programs Found
            </span>
          </div>

          {/* Search & Dropdowns */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search program by name or code..."
                className="w-full rounded-xl border border-white/15 bg-white/[0.04] pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#F4A629]"
              />
            </div>
            <div className="md:col-span-3">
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
            <div className="md:col-span-3">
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

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Select an event to view registered participants, add/edit code letters, and send to Judge Dashboard.</span>
            <span>{filteredEvents.length} Programs Found</span>
          </div>

          {/* 3-Column Program Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredEvents.map((ev) => {
              const evRegs = registrations.filter((r) => r.eventId === ev.id && r.status !== 'rejected')
              const assignedCount = evRegs.filter((r) => Boolean(r.codeLetter?.trim())).length
              return (
                <div
                  key={ev.id}
                  onClick={() => openSheet(ev.id)}
                  className="rounded-2xl border border-white/10 bg-[#081026] hover:border-[#F4A629]/50 p-4 space-y-3 cursor-pointer transition flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-heading text-sm font-extrabold text-white leading-snug">
                        {ev.title}
                      </h3>
                      <span className="rounded-md bg-[#F4A629]/15 border border-[#F4A629]/35 px-2 py-0.5 text-[10px] font-bold uppercase text-[#F4A629] shrink-0">
                        {ev.participationType}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="rounded bg-white/10 px-2 py-0.5 text-slate-300 capitalize">
                        {ev.ageCategories.join(', ')}
                      </span>
                      <span className="rounded bg-white/10 px-2 py-0.5 text-slate-300">
                        {ev.stageType === 'stage' ? 'Stage' : 'Non-Stage'}
                      </span>
                      <span className="rounded bg-[#1D9FD8]/15 px-2 py-0.5 text-[#38BDF8] font-mono">
                        {evRegs.length} entries • {assignedCount} coded
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-xs">
                    <span className="text-slate-400">Click to assign code letters</span>
                    <span className="font-bold text-[#F4A629]">Open Sheet →</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* VIEW MODE 2B: OPEN SHEET FOR SELECTED EVENT */}
      {!shuffleDrawOn && viewMode === 'sheets' && activeEvent && (
        <div className={cn(cardSurface, 'space-y-5')}>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedEventId(null)}
                className="rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-2 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Programs</span>
              </button>
              <div>
                <span className="font-mono text-xs text-[#38BDF8]">{activeEvent.code}</span>
                <h2 className="font-heading text-lg font-extrabold text-white">
                  {activeEvent.title}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleShuffleAssign}
                className="rounded-xl bg-violet-500/20 border border-violet-400/40 text-violet-200 hover:bg-violet-500/30 px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Shuffle &amp; Auto-Assign (A, B, C...)</span>
              </button>
              <button
                type="button"
                onClick={handleClearSheet}
                className="rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-300 px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
              <button
                type="button"
                onClick={handleSaveSheet}
                className="rounded-xl bg-[#F4A629] hover:brightness-110 text-[#111015] px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save &amp; Send to Judge</span>
              </button>
            </div>
          </div>

          {activeRegistrations.length === 0 ? (
            <p className="text-sm text-slate-400 py-10 text-center">
              No college entries registered for {activeEvent.title} yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2.5 pr-4">#</th>
                    <th className="py-2.5 pr-4">Participant(s) / Team</th>
                    <th className="py-2.5 pr-4">Chest No</th>
                    <th className="py-2.5 pr-4">College</th>
                    <th className="py-2.5 pr-4">Secret Code Letter</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {activeRegistrations.map((reg, idx) => {
                    const col = colleges.find((c) => c.id === reg.collegeId)
                    const memberList = reg.participantIds
                      .map((pid) => participants.find((p) => p.id === pid))
                      .filter(Boolean)
                    const codeVal = draftCodes[reg.id] ?? reg.codeLetter ?? ''
                    const chestColumn = chestColumnFor(reg, participants)
                    return (
                      <tr key={reg.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 pr-4 font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-3 pr-4 font-bold text-white">
                          {memberList.map((m) => m?.fullName).join(', ') || reg.teamName || 'Team'}
                        </td>
                        <td className="py-3 pr-4 font-mono text-[#38BDF8]">
                          {chestColumn.missing ? (
                            <span className="font-sans text-[10px] font-semibold text-slate-500">
                              {chestColumn.text}
                            </span>
                          ) : (
                            chestColumn.text
                          )}
                        </td>
                        <td className="py-3 pr-4 text-slate-300">{col?.shortName || reg.collegeId}</td>
                        <td className="py-3 pr-4">
                          <input
                            type="text"
                            value={codeVal}
                            onChange={(e) =>
                              setDraftCodes((prev) => ({
                                ...prev,
                                [reg.id]: e.target.value.toUpperCase(),
                              }))
                            }
                            placeholder="Blank"
                            className="w-24 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-center font-mono text-sm font-extrabold text-[#F4A629] uppercase focus:outline-none focus:border-[#F4A629]"
                          />
                        </td>
                        <td className="py-3 text-right">
                          {codeVal.trim() ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#1D9FD8]/20 text-[#38BDF8] px-2.5 py-0.5 text-[10px] font-bold">
                              <CheckCircle2 className="w-3 h-3" /> Assigned
                            </span>
                          ) : (
                            <span className="rounded-full bg-white/10 text-slate-400 px-2.5 py-0.5 text-[10px]">
                              Blank (Hidden)
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
