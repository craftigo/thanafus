import React, { useState } from 'react'
import { AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronUp, Clock, Lock, MapPin, Plus, Trash2, Users } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useFestStore } from '@/store/useFestStore'
import {
  UNIT_MINUTES,
  clockOf,
  contestantsFor,
  contestantSource,
  detectProgramConflicts,
  minutesPerContestantOf,
  programMinutes,
  timesForPrograms,
  gatewayDay,
  minutesOf,
  withDayWindow,
  venueOptions,
} from '@/lib/scheduleEngine'
import { contestantCounts, entriesByProgram } from '@/utils/contestants'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'
import { cn } from '@/utils/cn'
import type { FestProgram, ProgramPlacement } from '@/types'

const STEPS = [
  { n: 1 as const, label: 'Date', short: 'Date', hint: 'Which day' },
  { n: 2 as const, label: 'Times', short: 'Times', hint: 'Per program' },
  { n: 3 as const, label: 'Stages', short: 'Stages', hint: 'Count and assign' },
  { n: 4 as const, label: 'Custom', short: 'Custom', hint: 'Extra items' },
  { n: 5 as const, label: 'Confirm', short: 'Confirm', hint: 'Check and save' },
]

interface Pick {
  /** One contestant's minutes; the program's length comes from this times the contestants. */
  perContestant: number
  venueId: string
  locked: boolean
}

interface BlockRow {
  id: string
  title: string
  subtitle: string
  start: string
  minutes: number
  venueId: string
  isCustom: boolean
}

interface CustomRow {
  id: string
  title: string
  start: string
  minutes: number
  venueId: string
}

interface ScheduleWizardProps {
  open: boolean
  onClose: () => void
  light: boolean
  initialGateway: string
}

export const ScheduleWizard: React.FC<ScheduleWizardProps> = ({
  open,
  onClose,
  light,
  initialGateway,
}) => {
  const programs = useFestStore((s) => s.programs)
  const registrations = useFestStore((s) => s.registrations)
  const colleges = useFestStore((s) => s.colleges)
  const settings = useFestStore((s) => s.scheduleSettings)
  const entriesOpen = useFestStore((s) => s.registrationOpen)
  const updateProgram = useFestStore((s) => s.updateProgram)
  const addProgram = useFestStore((s) => s.addProgram)
  const setScheduleSettings = useFestStore((s) => s.setScheduleSettings)
  const autoSchedulePrograms = useFestStore((s) => s.autoSchedulePrograms)

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1)
  const [gateway, setGateway] = useState(initialGateway)
  const [date, setDate] = useState(gatewayDay(settings, initialGateway).isoDate)
  // The window this day runs in. Step 1 edits the same value Settings shows.
  const [dayStart, setDayStart] = useState(
    gatewayDay(settings, initialGateway).dayStart ?? settings.dayStart,
  )
  const [dayEnd, setDayEnd] = useState(gatewayDay(settings, initialGateway).dayEnd ?? settings.dayEnd)
  const [picks, setPicks] = useState<Record<string, Pick>>({})
  const [stages, setStages] = useState<Array<{ id: string; name: string }>>(() =>
    venueOptions(settings, initialGateway).map((venue) => ({ id: venue.id, name: venue.name })),
  )
  const [removedStages, setRemovedStages] = useState<Array<{ id: string; name: string }>>([])
  const [customs, setCustoms] = useState<CustomRow[]>([])
  const [order, setOrder] = useState<string[]>([])
  const [activeStage, setActiveStage] = useState('')
  const [autoAfter, setAutoAfter] = useState(true)
  const [query, setQuery] = useState('')

  // The stages this block runs on: the venues he already has, plus any extra
  // stages he asks for here. New ones are created when the wizard is saved.
  // The stages this block runs on, exactly as he set them up in step 3.
  const offered = stages.map((stage) => ({
    id: stage.id,
    name: stage.name.trim() || 'Untitled stage',
    gateways: [gateway],
  }))
  // Lengths come from who actually registered, so the counts travel with the programs.
  const counts = contestantCounts(programs, registrations, colleges)
  const entries = entriesByProgram(programs, registrations, colleges)
  const gatewayPrograms = programs
    .filter((program) => program.gateway === gateway)
    .map((program) => ({
      ...program,
      registeredContestants: counts.get(program.id),
      // Real entries decide who cannot be in two places at once.
      registeredParticipants: entries.get(program.id) ?? program.registeredParticipants,
    }))
  // Step 2 lists the day's programs themselves, not the colleges: search narrows it.
  const visible = gatewayPrograms.filter((program) => {
    const needle = query.trim().toLowerCase()
    if (needle && !`${program.title} ${program.collegeName}`.toLowerCase().includes(needle)) return false
    return true
  })

  const chosen = gatewayPrograms.filter((program) => picks[program.id])
  const windowStart = minutesOf(dayStart)

  const defaultVenueId = offered[0]?.id ?? ''

  /** Where a custom row starts: the day window opens there until the block fills it. */
  const nextFreeStart = (): string => clockOf(windowStart)

  const toggle = (program: FestProgram) => {
    setOrder((current) =>
      current.includes(program.id) ? current.filter((id) => id !== program.id) : [...current, program.id],
    )
    setPicks((current) => {
      if (current[program.id]) {
        const next = { ...current }
        delete next[program.id]
        return next
      }
      return {
        ...current,
        [program.id]: {
          perContestant: minutesPerContestantOf(program),
          venueId: program.placement?.venueId ?? defaultVenueId,
          locked: true,
        },
      }
    })
  }

  const addStage = () =>
    setStages((current) => [
      ...current,
      {
        id: `new-stage-${Date.now()}`,
        name: `Stage ${current.length + 1}`,
      },
    ])

  const renameStage = (id: string, name: string) =>
    setStages((current) => current.map((stage) => (stage.id === id ? { ...stage, name } : stage)))

  /** Programs already sitting on a stage, so a removal can be explained and nothing is lost. */
  const programsOnStage = (venueId: string) =>
    programs.filter((program) => program.placement?.venueId === venueId).length +
    chosen.filter((program) => picks[program.id]?.venueId === venueId).length

  const removeStage = (id: string) => {
    const stage = stages.find((each) => each.id === id)
    if (!stage || stages.length <= 1) return
    setStages((current) => current.filter((each) => each.id !== id))
    if (!id.startsWith('new-stage-')) {
      setRemovedStages((current) =>
        current.some((each) => each.id === id) ? current : [...current, { id, name: stage.name }],
      )
    }
    // Anything he had put on that stage falls back to the first stage, never out of the block.
    const fallback = stages.find((each) => each.id !== id)?.id ?? ''
    setPicks((current) => {
      const next: Record<string, Pick> = {}
      for (const [programId, pick] of Object.entries(current)) {
        next[programId] = pick.venueId === id ? { ...pick, venueId: fallback } : pick
      }
      return next
    })
    setCustoms((current) =>
      current.map((row) => (row.venueId === id ? { ...row, venueId: fallback } : row)),
    )
  }

  const setStageCount = (count: number) => {
    const wanted = Math.max(1, Math.min(12, count))
    setStages((current) => {
      if (wanted === current.length) return current
      if (wanted > current.length) {
        const extra = Array.from({ length: wanted - current.length }, (_, index) => ({
          id: `new-stage-${Date.now()}-${index}`,
          name: `Stage ${current.length + index + 1}`,
        }))
        return [...current, ...extra]
      }
      const removed = current.slice(wanted)
      for (const stage of removed) {
        if (!stage.id.startsWith('new-stage-')) {
          setRemovedStages((existing) =>
            existing.some((each) => each.id === stage.id)
              ? existing
              : [...existing, { id: stage.id, name: stage.name }],
          )
        }
      }
      return current.slice(0, wanted)
    })
  }

  const addCustom = () => {
    const id = `custom-${Date.now()}-${customs.length}`
    setCustoms((current) => [
      ...current,
      { id, title: '', start: nextFreeStart(), minutes: 30, venueId: offered[0]?.id ?? '' },
    ])
    setOrder((current) => [...current, id])
  }

  const moveOrder = (id: string, direction: -1 | 1) =>
    setOrder((current) => {
      const index = current.indexOf(id)
      const target = index + direction
      if (index < 0 || target < 0 || target >= current.length) return current
      const next = [...current]
      const swap = next[target]
      next[target] = next[index]
      next[index] = swap
      return next
    })

  const setCustom = (id: string, patch: Partial<CustomRow>) =>
    setCustoms((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)))

  const removeCustom = (id: string) => {
    setCustoms((current) => current.filter((row) => row.id !== id))
    setOrder((current) => current.filter((each) => each !== id))
  }

  /**
   * The minutes box keeps what he is typing locally and commits the number as he
   * goes. A store echo (another tab, a remote snapshot) can therefore never wipe
   * the field while he is in it: the box shows his text, the total follows it.
   */
  const [minuteDrafts, setMinuteDrafts] = useState<Record<string, string>>({})
  const minutesShown = (program: FestProgram): number => {
    const draft = minuteDrafts[program.id]
    if (draft !== undefined) return Math.max(1, Number(draft) || 1)
    const picked = picks[program.id]
    return picked ? picked.perContestant : minutesPerContestantOf(program)
  }
  const commitMinutes = (program: FestProgram, raw: string) => {
    setMinuteDrafts((current) => ({ ...current, [program.id]: raw }))
    const value = Math.max(1, Number(raw) || 1)
    if (picks[program.id]) setPerContestant(program.id, value)
    else updateProgram(program.id, { minutesPerContestant: value })
  }
  const settleMinutes = (program: FestProgram) => {
    const draft = minuteDrafts[program.id]
    if (draft !== undefined) {
      commitMinutes(program, draft)
      setMinuteDrafts((current) => {
        const next = { ...current }
        delete next[program.id]
        return next
      })
    }
  }

  const setPerContestant = (programId: string, value: number) =>
    setPicks((current) =>
      current[programId]
        ? {
            ...current,
            [programId]: { ...current[programId], perContestant: Math.max(1, value || 1) },
          }
        : current,
    )

  const setPick = (programId: string, patch: Partial<Pick>) =>
    setPicks((current) => ({ ...current, [programId]: { ...current[programId], ...patch } }))


  // What the board would look like if this were saved, so the confirm step shows real clashes.
  const preview = gatewayPrograms.map((program) => {
    const pick = picks[program.id]
    if (!pick) return program
    const placement: ProgramPlacement = { venueId: pick.venueId }
    return {
      ...program,
      placement,
      minutesPerContestant: pick.perContestant,
      pinnedSlot: null,
      isLocked: true,
    }
  })
  const venueName = (id: string) =>
    settings.venues.find((venue) => venue.id === id)?.name ??
    offered.find((venue) => venue.id === id)?.name ??
    id
  const filledCustoms = customs.filter((row) => row.title.trim().length > 0)
  // Times the scheduler would give the block, for the order and confirm steps.
  const previewTimes = timesForPrograms(
    [
      ...preview,
      ...customs.map((row) => ({
        id: row.id,
        title: row.title || 'Custom',
        gateway,
        categoryGroup: 'General' as const,
        type: 'Custom' as const,
        collegeName: 'Fest desk',
        registeredParticipants: [],
        durationSlots: Math.max(1, Math.ceil(row.minutes / UNIT_MINUTES)),
        durationMinutes: row.minutes,
        placement: { venueId: row.venueId, startTime: row.start },
        pinnedSlot: null,
        isLocked: true,
        status: 'Draft' as const,
      })),
    ].filter((program) => program.placement),
    settings,
  )
  const blockRows: BlockRow[] = order
    .map((id) => {
      const program = chosen.find((each) => each.id === id)
      if (program) {
        const pick = picks[id]
        const time = previewTimes.get(id)
        return {
          id,
          title: program.title,
          subtitle: `${program.collegeName} · ${program.categoryGroup} · ${program.type}`,
          start: time?.start ?? dayStart,
          minutes: programMinutes(
            { ...program, minutesPerContestant: pick.perContestant },
            settings,
          ),
          venueId: pick.venueId,
          isCustom: false,
        }
      }
      const row = customs.find((each) => each.id === id && each.title.trim().length > 0)
      if (row) {
        return {
          id,
          title: row.title,
          subtitle: 'Custom program, not a college entry',
          start: row.start,
          minutes: row.minutes,
          venueId: row.venueId,
          isCustom: true,
        }
      }
      return null
    })
    .filter((row): row is BlockRow => row !== null)
  const customPreview: FestProgram[] = filledCustoms.map((row) => ({
    id: row.id,
    title: row.title,
    gateway,
    categoryGroup: 'General',
    type: 'Custom',
    collegeName: 'Fest desk',
    registeredParticipants: [],
    durationSlots: Math.max(1, Math.ceil(row.minutes / UNIT_MINUTES)),
    durationMinutes: row.minutes,
    placement: { venueId: row.venueId, startTime: row.start },
    pinnedSlot: null,
    isLocked: true,
    status: 'Draft',
  }))
  const previewConflicts = detectProgramConflicts([...preview, ...customPreview], settings, venueName)
  const chosenClashes = [
    ...chosen.flatMap((program) =>
      (previewConflicts.get(program.id) ?? []).filter((conflict) => conflict.severity === 'clash'),
    ),
    ...customPreview.flatMap((row) =>
      (previewConflicts.get(row.id) ?? []).filter((conflict) => conflict.severity === 'clash'),
    ),
  ]

  const reset = () => {
    setStep(1)
    setPicks({})
    setCustoms([])
    setOrder([])
    setActiveStage('')
    setQuery('')
  }

  const save = () => {
    // New stages become real venues for this gateway, renames are written back,
    // and a removed stage takes its venue away with it.
    const created = stages.filter((stage) => stage.id.startsWith('new-stage-'))
    const idMap = new Map<string, string>()
    for (const stage of stages) {
      idMap.set(
        stage.id,
        stage.id.startsWith('new-stage-')
          ? `venue-${gatewayShort(gateway).replace(/\s+/g, '').toLowerCase()}-${Date.now()}-${stage.id.split('-').pop()}`
          : stage.id,
      )
    }
    const removedIds = new Set(removedStages.map((stage) => stage.id))
    const keptVenues = settings.venues
      .filter((venue) => !removedIds.has(venue.id))
      .map((venue) => {
        const stage = stages.find((each) => each.id === venue.id)
        const typed = stage?.name.trim()
        return typed && typed !== venue.name ? { ...venue, name: typed } : venue
      })
    const venuesChanged =
      created.length > 0 ||
      removedIds.size > 0 ||
      keptVenues.some((venue, index) => venue !== settings.venues[index])
    const windowChanged =
      dayStart !== (settings.gatewayDates[gateway]?.dayStart ?? settings.dayStart) ||
      dayEnd !== (settings.gatewayDates[gateway]?.dayEnd ?? settings.dayEnd)
    if (windowChanged) {
      setScheduleSettings(withDayWindow(settings, gateway, dayStart, dayEnd))
    }
    if (venuesChanged) {
      setScheduleSettings({
        ...settings,
        venues: [
          ...keptVenues,
          ...created.map((stage) => ({
            id: idMap.get(stage.id) ?? stage.id,
            name: stage.name.trim() || 'Untitled stage',
            gateways: [gateway],
          })),
        ],
      })
    }
    const resolve = (id: string) => idMap.get(id) ?? id

    // Programs sitting on a stage he removed go back to the unplaced queue, not away.
    if (removedIds.size > 0) {
      for (const program of programs) {
        if (program.placement && removedIds.has(program.placement.venueId)) {
          updateProgram(program.id, { placement: null, isLocked: false })
        }
      }
    }

    for (const program of chosen) {
      const pick = picks[program.id]
      const length = programMinutes(
        { ...program, minutesPerContestant: pick.perContestant },
        settings,
      )
      updateProgram(program.id, {
        minutesPerContestant: pick.perContestant,
        durationMinutes: length,
        durationSlots: Math.max(1, Math.ceil(length / UNIT_MINUTES)),
        // No start time: the scheduler gives it its place in the stage's running order.
        placement: { venueId: resolve(pick.venueId) },
        pinnedSlot: null,
        isLocked: pick.locked,
        sequence: order.indexOf(program.id) + 1,
      })
    }
    for (const row of filledCustoms) {
      addProgram({
        id: `prog-custom-${Date.now()}-${row.id}`,
        title: row.title.trim(),
        gateway,
        categoryGroup: 'General',
        type: 'Custom',
        collegeName: 'Fest desk',
        registeredParticipants: [],
        durationMinutes: row.minutes,
        durationSlots: Math.max(1, Math.ceil(row.minutes / UNIT_MINUTES)),
        placement: { venueId: resolve(row.venueId), startTime: row.start },
        pinnedSlot: null,
        isLocked: true,
        sequence: order.indexOf(row.id) + 1,
        status: 'Draft',
      })
    }
    if (autoAfter) autoSchedulePrograms(gateway)
    reset()
    onClose()
  }

  const panel = cn(
    'rounded-2xl border p-4 sm:p-5',
    light ? 'bg-white border-[#0D0D0D]/10' : 'bg-[#0B1430] border-white/[0.08]',
  )
  const softCard = cn(
    'rounded-xl border',
    light ? 'bg-[#F7F6F1] border-[#0D0D0D]/10' : 'bg-[#070D1F] border-white/[0.08]',
  )
  const field = cn(
    'rounded-lg border px-3 py-2 text-sm',
    light ? 'border-[#0D0D0D]/15 bg-white' : 'border-white/15 bg-[#070D1F]',
  )
  const stepTitle = (n: number, title: string, help: string) => (
    <div className="space-y-1">
      <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#F4A629]">Step {n} of 5</p>
      <h2 className="font-heading text-lg font-extrabold sm:text-xl">{title}</h2>
      <p className="text-xs leading-relaxed opacity-70">{help}</p>
    </div>
  )
  const dateOptions = GATEWAYS.map((each) => ({ gateway: each, ...gatewayDay(settings, each) }))

  return (
    <Modal
      open={open}
      onClose={() => {
        reset()
        onClose()
      }}
      title="Manual scheduling"
      subtitle="Each program gets its own time and its own stage"
      light={light}
      maxWidth="max-w-3xl"
      sheetOnMobile
      footer={
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (step === 1) {
                reset()
                onClose()
                return
              }
              setStep((current) => Math.max(1, current - 1) as 1 | 2 | 3 | 4 | 5)
            }}
            className={cn(
              'rounded-xl border px-4 py-2.5 text-sm font-bold cursor-pointer',
              light ? 'border-[#0D0D0D]/15' : 'border-white/15',
            )}
          >
            {step === 1 ? 'Cancel' : 'Back'}
          </button>
          {step < 5 ? (
            <button
              type="button"
              disabled={step === 2 && chosen.length === 0}
              onClick={() => setStep((current) => Math.min(5, current + 1) as 1 | 2 | 3 | 4 | 5)}
              className="rounded-xl bg-[#F4A629] px-5 py-2.5 text-sm font-extrabold text-[#0D0D0D] cursor-pointer disabled:opacity-40"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={save}
              className="rounded-xl bg-[#F4A629] px-5 py-2.5 text-sm font-extrabold text-[#0D0D0D] cursor-pointer"
            >
              OK · Save {chosen.length} program{chosen.length === 1 ? '' : 's'}
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-2" aria-label="Manual scheduling steps">
          {STEPS.map((each) => {
            const done = step > each.n
            const current = step === each.n
            return (
              <li
                key={each.n}
                aria-current={current ? 'step' : undefined}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl border p-2.5 transition',
                  current
                    ? 'border-[#F4A629]/60 bg-[#F4A629]/10'
                    : done
                      ? 'border-emerald-500/30 bg-emerald-500/10'
                      : light
                        ? 'border-[#0D0D0D]/10 bg-white'
                        : 'border-white/10 bg-white/[0.02]',
                )}
              >
                <span
                  className={cn(
                    'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black',
                    done
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : current
                        ? 'bg-[#F4A629] text-[#0D0D0D]'
                        : light
                          ? 'bg-[#0D0D0D]/10 text-[#0D0D0D]/60'
                          : 'bg-white/10 text-[#F5F2EA]/70',
                  )}
                >
                  {done ? <Check className="h-4 w-4" /> : each.n}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[11px] font-bold">
                    <span className="sm:hidden">{each.short}</span>
                    <span className="hidden sm:inline">{each.label}</span>
                  </span>
                  <span className="hidden truncate text-[10px] opacity-60 sm:block">{each.hint}</span>
                </span>
              </li>
            )
          })}
        </ol>

        {step === 1 && (
          <div className={cn(panel, 'space-y-4')}>
            {stepTitle(1, 'Date', 'Pick the day this block runs on. Times and stages are set per program in the next steps.')}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide opacity-70">Date</p>
              <div className="flex flex-wrap gap-2">
                {dateOptions.map((each) => (
                  <button
                    key={each.gateway}
                    type="button"
                    onClick={() => {
                      setGateway(each.gateway)
                      setDate(each.isoDate)
                      setDayStart(each.dayStart ?? settings.dayStart)
                      setDayEnd(each.dayEnd ?? settings.dayEnd)
                    }}
                    className={cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer',
                      gateway === each.gateway
                        ? 'bg-[#F4A629] text-[#0D0D0D]'
                        : light
                          ? 'border border-[#0D0D0D]/15'
                          : 'border border-white/15',
                    )}
                  >
                    {gatewayShort(each.gateway)} · {each.dateLabel}
                  </button>
                ))}
                <input
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  aria-label="Program date"
                  className={field}
                />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide opacity-70">Day window</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="time"
                  value={dayStart}
                  onChange={(event) => setDayStart(event.target.value)}
                  aria-label="Day starts at"
                  className={field}
                />
                <span className="text-xs opacity-60">to</span>
                <input
                  type="time"
                  value={dayEnd}
                  onChange={(event) => setDayEnd(event.target.value)}
                  aria-label="Day ends at"
                  className={field}
                />
                <span className="text-[11px] opacity-60">
                  {Math.max(0, minutesOf(dayEnd) - minutesOf(dayStart))} minutes to fill
                </span>
              </div>
              <p className="text-[11px] opacity-60">
                This is {gatewayShort(gateway)}'s own window: auto-schedule fills it, and it is the
                same number Settings shows for this day.
              </p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className={cn(panel, 'space-y-3')}>
            {stepTitle(2, 'Per-program time', "Tick the programs that run on this day. A program's length is its minutes per contestant times its contestants, and the scheduler sets its start time.")}
            <p className="text-[11px] opacity-70">
              Contestants come from the entries colleges send in, so the count is provisional until
              entries close. A program with no entries yet shows the day's fallback number.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search program or college"
                aria-label="Search program"
                className={cn(field, 'w-full min-w-0 sm:flex-1')}
              />
              <span className="shrink-0 text-xs opacity-70">
                {visible.length} program{visible.length === 1 ? '' : 's'} · {chosen.length} picked
              </span>
            </div>
            <div className="max-h-[330px] space-y-2 overflow-y-auto pr-1">
              {visible.map((program) => {
                const pick = picks[program.id]
                const source = contestantSource(program, entriesOpen)
                return (
                  <div
                    key={program.id}
                    className={cn(
                      'rounded-xl border p-3 transition',
                      pick
                        ? 'border-[#F4A629] bg-[#F4A629]/10'
                        : light
                          ? 'border-[#0D0D0D]/10 bg-white'
                          : 'border-white/10 bg-[#070D1F]',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggle(program)}
                      className="flex w-full items-start justify-between gap-3 text-left cursor-pointer"
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{program.title}</span>
                        <span className="block text-[11px] opacity-65">
                          {program.collegeName} · {program.categoryGroup} · {program.type}
                        </span>
                      </span>
                      <span
                        className={cn(
                          'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border',
                          pick ? 'border-[#F4A629] bg-[#F4A629] text-[#0D0D0D]' : 'border-current/30',
                        )}
                      >
                        {pick && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                    <div
                      className={cn(
                        'mt-2 flex flex-wrap items-center gap-x-2 gap-y-2 rounded-xl border px-2.5 py-2',
                        light ? 'border-[#0D0D0D]/12 bg-[#F2F1EA]' : 'border-white/10 bg-white/[0.03]',
                      )}
                    >
                      <input
                        id={`mins-${program.id}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        step={1}
                        aria-label={`Minutes each for ${program.title}`}
                        value={minuteDrafts[program.id] ?? String(minutesShown(program))}
                        onFocus={(event) => event.currentTarget.select()}
                        onChange={(event) => commitMinutes(program, event.target.value)}
                        onBlur={() => settleMinutes(program)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') event.currentTarget.blur()
                        }}
                        className={cn(field, 'w-16 text-center')}
                      />
                      <span className="text-[11px] opacity-70">min each</span>
                      <span className="text-[11px] opacity-40">×</span>
                      <span
                        id={`contestants-${program.id}`}
                        aria-label={`Contestants for ${program.title}: ${contestantsFor(program, settings)}, from the entries`}
                        className={cn(
                          'w-16 select-none rounded-lg px-2 py-2 text-center text-sm font-bold tabular-nums',
                          light ? 'bg-[#0D0D0D]/6 text-[#0D0D0D]' : 'bg-white/[0.07] text-white',
                        )}
                      >
                        {contestantsFor(program, settings)}
                      </span>
                      <span className="text-[11px] opacity-70">contestants</span>
                      <span className="text-[11px] opacity-40">=</span>
                      <span className="text-sm font-extrabold">
                        {programMinutes(
                          { ...program, minutesPerContestant: minutesShown(program) },
                          settings,
                        )}{' '}
                        min
                      </span>
                      <span
                        className={cn(
                          'ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                          source === 'final'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : source === 'provisional'
                              ? 'bg-amber-500/15 text-amber-400'
                              : light
                                ? 'bg-[#0D0D0D]/8 text-[#0D0D0D]/50'
                                : 'bg-white/8 text-white/45',
                        )}
                      >
                        {source === 'final'
                          ? 'final'
                          : source === 'provisional'
                            ? 'provisional'
                            : 'day default'}
                      </span>
                    </div>
                  </div>
                )
              })}
              {visible.length === 0 && (
                <p className="rounded-xl border border-[#F4A629]/50 bg-[#F4A629]/10 p-3 text-xs text-[#F4A629]">
                  No programs for {gatewayShort(gateway)} on this day. Add them from the board, or
                  switch the day in step 1.
                </p>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className={cn(panel, 'space-y-4')}>
            {stepTitle(3, 'Stages', 'Set the stages this day runs on, then put each program on one.')}
            <div className={cn(softCard, 'flex flex-wrap items-center gap-3 p-3')}>
              <label
                htmlFor="stage-count"
                className="text-[11px] font-bold uppercase tracking-wide opacity-70"
              >
                Stages for the day
              </label>
              <input
                id="stage-count"
                type="number"
                min={1}
                max={12}
                value={stages.length}
                onChange={(event) => setStageCount(Number(event.target.value) || 1)}
                className={cn(field, 'w-20')}
              />
              <span className="text-[11px] opacity-60">
                {offered.length} stage{offered.length === 1 ? '' : 's'} on this day
              </span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wide opacity-70">Stages</p>
                <button
                  type="button"
                  onClick={addStage}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer',
                    light ? 'border-[#0D0D0D]/15' : 'border-white/15',
                  )}
                >
                  <Plus className="h-3 w-3" /> Add stage
                </button>
              </div>
              {stages.map((stage) => (
                <div key={stage.id} className="flex flex-wrap items-center gap-2">
                  <input
                    value={stage.name}
                    onChange={(event) => renameStage(stage.id, event.target.value)}
                    aria-label={`Stage name ${stage.name}`}
                    className={cn(field, 'min-w-[160px] flex-1')}
                  />
                  {stage.id.startsWith('new-stage-') && (
                    <span className="text-[10px] font-bold uppercase tracking-wide text-[#F4A629]">
                      New
                    </span>
                  )}
                  <span className="text-[10px] opacity-50">{programsOnStage(stage.id)} on it</span>
                  <button
                    type="button"
                    onClick={() => removeStage(stage.id)}
                    disabled={stages.length <= 1}
                    aria-label={`Remove stage ${stage.name}`}
                    className="rounded-lg border border-[#FF4D2E]/40 p-1.5 text-[#FF4D2E] cursor-pointer disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {removedStages.length > 0 && (
                <p className="rounded-xl border border-[#F4A629]/50 bg-[#F4A629]/10 p-3 text-[11px] text-[#F4A629]">
                  Removing {removedStages.map((stage) => stage.name).join(', ')} on save. Any program
                  sitting on a removed stage goes back to the unplaced queue, so nothing is lost.
                </p>
              )}
            </div>
            <div className="space-y-2">
              {chosen.map((program) => {
                const pick = picks[program.id]
                return (
                  <div key={program.id} className={cn(softCard, 'space-y-2 p-3')}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{program.title}</p>
                        <p className="text-[11px] opacity-65">
                          {program.collegeName} ·{' '}
                          {programMinutes(
                            { ...program, minutesPerContestant: pick.perContestant },
                            settings,
                          )}{' '}
                          min
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] opacity-60">
                        <Users className="h-3 w-3" /> {program.registeredParticipants.length}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {offered.map((venue) => (
                        <button
                          key={venue.id}
                          type="button"
                          onClick={() => setPick(program.id, { venueId: venue.id })}
                          className={cn(
                            'rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer',
                            pick.venueId === venue.id
                              ? 'bg-[#38BDF8] text-[#090D1F]'
                              : light
                                ? 'border border-[#0D0D0D]/15'
                                : 'border border-white/15',
                          )}
                        >
                          {venue.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
              {chosen.length === 0 && (
                <p className="text-xs opacity-60">No programs picked yet. Go back to step 2 to choose them.</p>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className={cn(panel, 'space-y-3')}>
            {stepTitle(4, 'Custom programs and run order', 'Set the order the day runs in, and add anything that is not in the college list: an inauguration, a guest item, a break.')}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide opacity-60">Run order</p>
              {blockRows.length === 0 && (
                <p className="text-xs opacity-60">Nothing to order yet. Pick programs in step 2 first.</p>
              )}
              {blockRows.map((row, index) => (
                <div
                  key={row.id}
                  className={cn(softCard, 'flex flex-wrap items-center justify-between gap-2 p-2.5')}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#F4A629] text-[11px] font-black text-[#0D0D0D]">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{row.title}</p>
                      <p className="text-[11px] opacity-60">
                        {row.start} – {clockOf(minutesOf(row.start) + row.minutes)} ·{' '}
                        {venueName(row.venueId)}
                        {row.isCustom ? ' · Custom' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {!row.isCustom && (
                      <button
                        type="button"
                        onClick={() => setPick(row.id, { locked: !picks[row.id]?.locked })}
                        aria-label={`${picks[row.id]?.locked ? 'Unlock' : 'Lock'} ${row.title}`}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold cursor-pointer',
                          picks[row.id]?.locked
                            ? 'border-[#F4A629] bg-[#F4A629]/15 text-[#F4A629]'
                            : light
                              ? 'border-[#0D0D0D]/15'
                              : 'border-white/15',
                        )}
                      >
                        <Lock className="h-3 w-3" />
                        {picks[row.id]?.locked ? 'Locked' : 'Lock'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => moveOrder(row.id, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${row.title} earlier`}
                      className={cn(
                        'rounded-lg border p-1.5 cursor-pointer disabled:opacity-30',
                        light ? 'border-[#0D0D0D]/15' : 'border-white/15',
                      )}
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveOrder(row.id, 1)}
                      disabled={index === blockRows.length - 1}
                      aria-label={`Move ${row.title} later`}
                      className={cn(
                        'rounded-lg border p-1.5 cursor-pointer disabled:opacity-30',
                        light ? 'border-[#0D0D0D]/15' : 'border-white/15',
                      )}
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              {customs.map((row, index) => (
                <div key={row.id} className={cn(softCard, 'space-y-2 p-3')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={row.title}
                      onChange={(event) => setCustom(row.id, { title: event.target.value })}
                      placeholder={index === 0 ? 'Inauguration' : 'Custom program name'}
                      aria-label={`Custom program ${index + 1}`}
                      className={cn(field, 'min-w-[160px] flex-1')}
                    />
                    <button
                      type="button"
                      onClick={() => removeCustom(row.id)}
                      aria-label={`Remove custom program ${index + 1}`}
                      className="rounded-lg border border-[#FF4D2E]/40 p-2 text-[#FF4D2E] cursor-pointer hover:border-[#FF4D2E]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-[10px] font-bold uppercase tracking-wide opacity-60" htmlFor={`custom-start-${row.id}`}>
                      Start
                    </label>
                    <input
                      id={`custom-start-${row.id}`}
                      type="time"
                      value={row.start}
                      onChange={(event) => setCustom(row.id, { start: event.target.value })}
                      className={field}
                    />
                    <label className="text-[10px] font-bold uppercase tracking-wide opacity-60" htmlFor={`custom-mins-${row.id}`}>
                      Minutes
                    </label>
                    <input
                      id={`custom-mins-${row.id}`}
                      type="number"
                      min={5}
                      step={5}
                      value={row.minutes}
                      onChange={(event) =>
                        setCustom(row.id, { minutes: Math.max(5, Number(event.target.value) || 5) })
                      }
                      className={cn(field, 'w-20')}
                    />
                    <span className="text-[11px] opacity-60">
                      ends {clockOf(minutesOf(row.start) + row.minutes)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {offered.map((venue) => (
                      <button
                        key={venue.id}
                        type="button"
                        onClick={() => setCustom(row.id, { venueId: venue.id })}
                        className={cn(
                          'rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer',
                          row.venueId === venue.id
                            ? 'bg-[#38BDF8] text-[#090D1F]'
                            : light
                              ? 'border border-[#0D0D0D]/15'
                              : 'border border-white/15',
                        )}
                      >
                        {venue.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={addCustom}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer',
                  light ? 'border-[#0D0D0D]/15' : 'border-white/15',
                )}
              >
                <Plus className="h-3.5 w-3.5" /> Add custom program
              </button>
              {customs.length === 0 && (
                <p className="text-xs opacity-60">
                  Nothing extra yet. Leave this empty if the block only runs college programs.
                </p>
              )}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className={cn(panel, 'space-y-3')}>
            {stepTitle(5, 'Confirm', 'This is what gets saved and locked. Auto-Generate then fills the rest of the day around it.')}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className={cn(softCard, 'p-3')}>
                <p className="text-[10px] font-bold uppercase tracking-wide opacity-60">Date</p>
                <p className="text-sm font-semibold">
                  {date || 'No date'} · {gatewayShort(gateway)}
                </p>
              </div>
              <div className={cn(softCard, 'p-3')}>
                <p className="text-[10px] font-bold uppercase tracking-wide opacity-60">Day window</p>
                <p className="text-sm font-semibold">
                  {dayStart} – {dayEnd} · {offered.length} stage
                  {offered.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            {chosenClashes.length > 0 && (
              <div className="space-y-1 rounded-xl border border-[#FF4D2E]/50 bg-[#FF4D2E]/10 p-3 text-xs text-[#FF4D2E]">
                {Array.from(new Set(chosenClashes.map((conflict) => conflict.message))).map((message) => (
                  <p key={message} className="flex items-start gap-1.5">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {message}
                  </p>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide opacity-60">By stage</p>
              <div className="flex flex-wrap gap-2">
                {offered.map((venue) => {
                  const count = blockRows.filter((row) => row.venueId === venue.id).length
                  const active = (activeStage || offered[0]?.id) === venue.id
                  return (
                    <button
                      key={venue.id}
                      type="button"
                      onClick={() => setActiveStage(venue.id)}
                      className={cn(
                        'rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer',
                        active
                          ? 'bg-[#38BDF8] text-[#090D1F]'
                          : light
                            ? 'border border-[#0D0D0D]/15'
                            : 'border border-white/15',
                      )}
                    >
                      {venue.name} ({count})
                    </button>
                  )
                })}
              </div>
              <div className="space-y-2">
                {blockRows.filter((row) => row.venueId === (activeStage || offered[0]?.id)).length === 0 && (
                  <p className="text-xs opacity-60">No program on this stage in this block.</p>
                )}
                {blockRows
                  .filter((row) => row.venueId === (activeStage || offered[0]?.id))
                  .sort((a, b) => minutesOf(a.start) - minutesOf(b.start))
                  .map((row) => (
                    <div
                      key={row.id}
                      className={cn(softCard, 'flex flex-wrap items-center justify-between gap-2 p-3')}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{row.title}</p>
                        <p className="text-[11px] opacity-65">{row.subtitle}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 opacity-80">
                          <Clock className="h-3 w-3" /> {row.start} –{' '}
                          {clockOf(minutesOf(row.start) + row.minutes)} ({row.minutes} min)
                        </span>
                        {row.isCustom && <StatusBadge label="Custom" variant="gold" />}
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {customPreview.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wide opacity-60">Custom programs</p>
                {customPreview.map((row) => (
                  <div
                    key={row.id}
                    className={cn(softCard, 'flex flex-wrap items-center justify-between gap-2 p-3')}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{row.title}</p>
                      <p className="text-[11px] opacity-65">Added for this block, not a college entry</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 opacity-80">
                        <Clock className="h-3 w-3" /> {row.placement?.startTime} –{' '}
                        {clockOf(minutesOf(row.placement?.startTime ?? '00:00') + (row.durationMinutes ?? 30))} (
                        {row.durationMinutes} min)
                      </span>
                      <span className="inline-flex items-center gap-1 opacity-80">
                        <MapPin className="h-3 w-3" /> {venueName(row.placement?.venueId ?? '')}
                      </span>
                      <StatusBadge label="Custom" variant="gold" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <label className={cn(softCard, 'flex items-start gap-2 p-3 text-xs cursor-pointer')}>
              <input
                type="checkbox"
                checked={autoAfter}
                onChange={(event) => setAutoAfter(event.target.checked)}
                className="mt-0.5"
              />
              <span>
                <span className="block font-semibold">Auto-schedule the remaining programs</span>
                <span className="block opacity-65">
                  After saving, fill the rest of {gatewayShort(gateway)} around what you set here: locked
                  programs stay put, and the rest follow the times, stages and run order above.
                </span>
              </span>
            </label>

            <p className="flex items-center gap-1.5 text-[11px] opacity-60">
              <CheckCircle2 className="h-3.5 w-3.5" /> Programs marked Locked keep their place when
              auto-schedule runs.
            </p>
          </div>
        )}
      </div>
    </Modal>
  )
}
