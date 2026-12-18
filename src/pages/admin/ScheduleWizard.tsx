import React, { useState } from 'react'
import { AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronUp, Clock, MapPin, Plus, Trash2, Users } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useFestStore } from '@/store/useFestStore'
import {
  UNIT_MINUTES,
  clockOf,
  detectProgramConflicts,
  gatewayDay,
  minutesOf,
  slotLabel,
  slotMeta,
  venueOptions,
} from '@/lib/scheduleEngine'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'
import { cn } from '@/utils/cn'
import type { FestProgram, ProgramPlacement, SlotNumber } from '@/types'

const STEPS = [
  { n: 1 as const, label: 'Date', short: 'Date', hint: 'Day and slot' },
  { n: 2 as const, label: 'Times', short: 'Times', hint: 'Per program' },
  { n: 3 as const, label: 'Stages', short: 'Stages', hint: 'Count and assign' },
  { n: 4 as const, label: 'Custom', short: 'Custom', hint: 'Extra items' },
  { n: 5 as const, label: 'Confirm', short: 'Confirm', hint: 'Check and save' },
]

interface Pick {
  start: string
  minutes: number
  venueId: string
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
  const settings = useFestStore((s) => s.scheduleSettings)
  const updateProgram = useFestStore((s) => s.updateProgram)
  const addProgram = useFestStore((s) => s.addProgram)
  const setScheduleSettings = useFestStore((s) => s.setScheduleSettings)

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1)
  const [gateway, setGateway] = useState(initialGateway)
  const [date, setDate] = useState(gatewayDay(settings, initialGateway).isoDate)
  const [slot, setSlot] = useState<SlotNumber>(settings.slots[0]?.slot ?? 1)
  const [picks, setPicks] = useState<Record<string, Pick>>({})
  const [stageCount, setStageCount] = useState<number>(
    Math.max(1, venueOptions(settings, initialGateway).length),
  )
  const [customs, setCustoms] = useState<CustomRow[]>([])
  const [stageNames, setStageNames] = useState<Record<string, string>>({})
  const [order, setOrder] = useState<string[]>([])
  const [activeStage, setActiveStage] = useState('')
  const [college, setCollege] = useState('all')
  const [query, setQuery] = useState('')

  const gatewayVenues = venueOptions(settings, gateway)
  // The stages this block runs on: the venues he already has, plus any extra
  // stages he asks for here. New ones are created when the wizard is saved.
  const baseStages = [
    ...gatewayVenues,
    ...Array.from({ length: Math.max(0, stageCount - gatewayVenues.length) }, (_, index) => ({
      id: `new-stage-${gatewayVenues.length + index + 1}`,
      name: `Stage ${gatewayVenues.length + index + 1} — ${gatewayShort(gateway)}`,
      gateways: [gateway],
    })),
  ].slice(0, Math.max(1, stageCount))
  // He names the stages himself; a name he has not touched keeps the venue's own.
  const offered = baseStages.map((venue) => ({
    ...venue,
    name: stageNames[venue.id]?.trim() ? (stageNames[venue.id] as string) : venue.name,
  }))
  const gatewayPrograms = programs.filter((program) => program.gateway === gateway)
  const colleges = Array.from(new Set(gatewayPrograms.map((program) => program.collegeName))).sort()
  const visible = gatewayPrograms.filter((program) => {
    if (college !== 'all' && program.collegeName !== college) return false
    const needle = query.trim().toLowerCase()
    if (needle && !`${program.title} ${program.collegeName}`.toLowerCase().includes(needle)) return false
    return true
  })

  const chosen = gatewayPrograms.filter((program) => picks[program.id])
  const meta = slotMeta(settings, slot)
  const windowStart = meta ? minutesOf(meta.start) : 9 * 60
  const windowEnd = meta ? minutesOf(meta.end) : 12 * 60

  const defaultVenueId = offered[0]?.id ?? ''

  const nextFreeStart = (): string => {
    let cursor = windowStart
    for (const program of chosen) {
      const pick = picks[program.id]
      cursor = Math.max(cursor, minutesOf(pick.start) + pick.minutes)
    }
    return clockOf(Math.min(cursor, windowEnd))
  }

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
      const start = nextFreeStart()
      return {
        ...current,
        [program.id]: {
          start,
          minutes: program.durationMinutes ?? Math.max(15, (program.durationSlots || 1) * UNIT_MINUTES),
          venueId: program.placement?.venueId ?? defaultVenueId,
        },
      }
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

  const setPick = (programId: string, patch: Partial<Pick>) =>
    setPicks((current) => ({ ...current, [programId]: { ...current[programId], ...patch } }))

  const overrun = chosen.filter((program) => {
    const pick = picks[program.id]
    return minutesOf(pick.start) + pick.minutes > windowEnd
  })
  const beforeWindow = chosen.filter((program) => minutesOf(picks[program.id].start) < windowStart)

  // What the board would look like if this were saved, so the confirm step shows real clashes.
  const preview = gatewayPrograms.map((program) => {
    const pick = picks[program.id]
    if (!pick) return program
    const placement: ProgramPlacement = { slot, venueId: pick.venueId, startTime: pick.start }
    return {
      ...program,
      placement,
      durationMinutes: pick.minutes,
      durationSlots: Math.max(1, Math.ceil(pick.minutes / UNIT_MINUTES)),
      pinnedSlot: slot,
      isLocked: true,
    }
  })
  const venueName = (id: string) =>
    settings.venues.find((venue) => venue.id === id)?.name ??
    offered.find((venue) => venue.id === id)?.name ??
    id
  const filledCustoms = customs.filter((row) => row.title.trim().length > 0)
  const blockRows: BlockRow[] = order
    .map((id) => {
      const program = chosen.find((each) => each.id === id)
      if (program) {
        const pick = picks[id]
        return {
          id,
          title: program.title,
          subtitle: `${program.collegeName} · ${program.categoryGroup} · ${program.type}`,
          start: pick.start,
          minutes: pick.minutes,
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
    placement: { slot, venueId: row.venueId, startTime: row.start },
    pinnedSlot: slot,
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
    setStageNames({})
    setActiveStage('')
    setCollege('all')
    setQuery('')
  }

  const save = () => {
    // Extra stages he asked for become real venues for this gateway.
    const created = offered.filter((venue) => venue.id.startsWith('new-stage-'))
    const idMap = new Map<string, string>()
    for (const venue of offered) {
      if (!venue.id.startsWith('new-stage-')) {
        idMap.set(venue.id, venue.id)
        continue
      }
      idMap.set(
        venue.id,
        `venue-${gatewayShort(gateway).replace(/\s+/g, '').toLowerCase()}-${venue.id.split('-').pop()}-${Date.now()}`,
      )
    }
    const renamedVenues = settings.venues.map((venue) => {
      const typed = stageNames[venue.id]?.trim()
      return typed && typed !== venue.name ? { ...venue, name: typed } : venue
    })
    const namedVenuesChanged = renamedVenues.some((venue, index) => venue !== settings.venues[index])
    if (created.length > 0 || namedVenuesChanged) {
      setScheduleSettings({
        ...settings,
        venues: [
          ...renamedVenues,
          ...created.map((venue) => ({
            id: idMap.get(venue.id) ?? venue.id,
            name: venue.name,
            gateways: [gateway],
          })),
        ],
      })
    }
    const resolve = (id: string) => idMap.get(id) ?? id

    for (const program of chosen) {
      const pick = picks[program.id]
      updateProgram(program.id, {
        durationMinutes: pick.minutes,
        durationSlots: Math.max(1, Math.ceil(pick.minutes / UNIT_MINUTES)),
        placement: { slot, venueId: resolve(pick.venueId), startTime: pick.start },
        pinnedSlot: slot,
        isLocked: true,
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
        placement: { slot, venueId: resolve(row.venueId), startTime: row.start },
        pinnedSlot: slot,
        isLocked: true,
        sequence: order.indexOf(row.id) + 1,
        status: 'Draft',
      })
    }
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
            {stepTitle(1, 'Date and slot', 'Pick the day, then the slot the block runs in. Times and venues are set per program in the next two steps.')}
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
              <p className="text-[11px] font-bold uppercase tracking-wide opacity-70">Slot</p>
              <div className="flex flex-wrap gap-2">
                {settings.slots.map((each) => (
                  <button
                    key={each.slot}
                    type="button"
                    onClick={() => setSlot(each.slot)}
                    className={cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer',
                      slot === each.slot
                        ? 'bg-[#38BDF8] text-[#090D1F]'
                        : light
                          ? 'border border-[#0D0D0D]/15'
                          : 'border border-white/15',
                    )}
                  >
                    {each.label} · {each.start} – {each.end}
                  </button>
                ))}
              </div>
            </div>
            <div className={cn(softCard, 'flex flex-wrap items-center gap-3 p-3 text-xs')}>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Clock className="h-3.5 w-3.5" /> {slotLabel(settings, slot)}
              </span>
              <span className="opacity-70">
                {meta ? `${meta.start} – ${meta.end}` : ''} · {chosen.length} program
                {chosen.length === 1 ? '' : 's'} picked so far
              </span>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className={cn(panel, 'space-y-3')}>
            {stepTitle(2, 'Per-program time', 'Tick the programs that run in this block, then set each one\'s own start time and length.')}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={college}
                onChange={(event) => setCollege(event.target.value)}
                aria-label="College filter"
                className={field}
              >
                <option value="all">All colleges ({colleges.length})</option>
                {colleges.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search program"
                aria-label="Search program"
                className={cn(field, 'min-w-[140px] flex-1')}
              />
              <span className="text-xs opacity-70">{chosen.length} picked</span>
            </div>
            <div className="max-h-[330px] space-y-2 overflow-y-auto pr-1">
              {visible.map((program) => {
                const pick = picks[program.id]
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
                    {pick && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <label className="text-[10px] font-bold uppercase tracking-wide opacity-60" htmlFor={`start-${program.id}`}>
                          Start
                        </label>
                        <input
                          id={`start-${program.id}`}
                          type="time"
                          value={pick.start}
                          onChange={(event) => setPick(program.id, { start: event.target.value })}
                          className={field}
                        />
                        <label className="text-[10px] font-bold uppercase tracking-wide opacity-60" htmlFor={`mins-${program.id}`}>
                          Minutes
                        </label>
                        <input
                          id={`mins-${program.id}`}
                          type="number"
                          min={5}
                          step={5}
                          value={pick.minutes}
                          onChange={(event) =>
                            setPick(program.id, { minutes: Math.max(5, Number(event.target.value) || 5) })
                          }
                          className={cn(field, 'w-20')}
                        />
                        <span className="text-[11px] opacity-60">
                          ends {clockOf(minutesOf(pick.start) + pick.minutes)}
                        </span>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
            {(overrun.length > 0 || beforeWindow.length > 0) && (
              <p className="rounded-xl border border-[#F4A629]/50 bg-[#F4A629]/10 p-3 text-xs text-[#F4A629]">
                {overrun.length > 0
                  ? `${overrun.length} program${overrun.length === 1 ? '' : 's'} run past the end of this slot.`
                  : ''}{' '}
                {beforeWindow.length > 0
                  ? `${beforeWindow.length} start before the slot opens.`
                  : ''}{' '}
                They are still saved where you put them.
              </p>
            )}
          </div>
        )}

        {step === 3 && (
          <div className={cn(panel, 'space-y-4')}>
            {stepTitle(3, 'Stages', 'Set how many stages run in this block, then put each program on one.')}
            <div className={cn(softCard, 'flex flex-wrap items-center gap-3 p-3')}>
              <label
                htmlFor="stage-count"
                className="text-[11px] font-bold uppercase tracking-wide opacity-70"
              >
                Stages in this slot
              </label>
              <input
                id="stage-count"
                type="number"
                min={1}
                max={12}
                value={stageCount}
                onChange={(event) =>
                  setStageCount(Math.max(1, Math.min(12, Number(event.target.value) || 1)))
                }
                className={cn(field, 'w-20')}
              />
              <span className="text-[11px] opacity-60">
                {offered.length} stage{offered.length === 1 ? '' : 's'} in this block
              </span>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide opacity-70">Stage names</p>
              {offered.map((venue) => (
                <div key={venue.id} className="flex flex-wrap items-center gap-2">
                  <input
                    value={stageNames[venue.id] ?? venue.name}
                    onChange={(event) =>
                      setStageNames((current) => ({ ...current, [venue.id]: event.target.value }))
                    }
                    aria-label={`Stage name ${venue.name}`}
                    className={cn(field, 'min-w-[180px] flex-1')}
                  />
                  {venue.id.startsWith('new-stage-') && (
                    <span className="text-[10px] font-bold uppercase tracking-wide text-[#F4A629]">
                      New stage
                    </span>
                  )}
                </div>
              ))}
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
                          {program.collegeName} · {pick.start} –{' '}
                          {clockOf(minutesOf(pick.start) + pick.minutes)} · {pick.minutes} min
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
            {stepTitle(4, 'Custom programs and run order', 'Set the order the block runs in, and add anything that is not in the college list: an inauguration, a guest item, a break.')}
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
                <p className="text-[10px] font-bold uppercase tracking-wide opacity-60">Slot window</p>
                <p className="text-sm font-semibold">
                  {slotLabel(settings, slot)} · {meta ? `${meta.start} – ${meta.end}` : ''}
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

            <p className="flex items-center gap-1.5 text-[11px] opacity-60">
              <CheckCircle2 className="h-3.5 w-3.5" /> Saved as pinned and locked: Auto-Schedule Day keeps them
              exactly here.
            </p>
          </div>
        )}
      </div>
    </Modal>
  )
}
