import React, { useState } from 'react'
import { AlertTriangle, Check, CheckCircle2, Clock, MapPin, Users } from 'lucide-react'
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
  { n: 1 as const, label: 'Date and slot', short: 'Date', hint: 'Day and window' },
  { n: 2 as const, label: 'Program times', short: 'Times', hint: 'Pick and time each' },
  { n: 3 as const, label: 'Stage assignment', short: 'Stage', hint: 'Venue per program' },
  { n: 4 as const, label: 'Confirm', short: 'Confirm', hint: 'Check and save' },
]

interface Pick {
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

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [gateway, setGateway] = useState(initialGateway)
  const [date, setDate] = useState(gatewayDay(settings, initialGateway).isoDate)
  const [slot, setSlot] = useState<SlotNumber>(settings.slots[0]?.slot ?? 1)
  const [picks, setPicks] = useState<Record<string, Pick>>({})
  const [college, setCollege] = useState('all')
  const [query, setQuery] = useState('')

  const gatewayVenues = venueOptions(settings, gateway)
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

  const defaultVenueId = gatewayVenues[0]?.id ?? ''

  const nextFreeStart = (): string => {
    let cursor = windowStart
    for (const program of chosen) {
      const pick = picks[program.id]
      cursor = Math.max(cursor, minutesOf(pick.start) + pick.minutes)
    }
    return clockOf(Math.min(cursor, windowEnd))
  }

  const toggle = (program: FestProgram) => {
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
  const venueName = (id: string) => settings.venues.find((venue) => venue.id === id)?.name ?? id
  const previewConflicts = detectProgramConflicts(preview, settings, venueName)
  const chosenClashes = chosen.flatMap((program) =>
    (previewConflicts.get(program.id) ?? []).filter((conflict) => conflict.severity === 'clash'),
  )

  const reset = () => {
    setStep(1)
    setPicks({})
    setCollege('all')
    setQuery('')
  }

  const save = () => {
    for (const program of chosen) {
      const pick = picks[program.id]
      updateProgram(program.id, {
        durationMinutes: pick.minutes,
        durationSlots: Math.max(1, Math.ceil(pick.minutes / UNIT_MINUTES)),
        placement: { slot, venueId: pick.venueId, startTime: pick.start },
        pinnedSlot: slot,
        isLocked: true,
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
      <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#F4A629]">Step {n} of 4</p>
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
              setStep((current) => (current === 4 ? 3 : current === 3 ? 2 : 1))
            }}
            className={cn(
              'rounded-xl border px-4 py-2.5 text-sm font-bold cursor-pointer',
              light ? 'border-[#0D0D0D]/15' : 'border-white/15',
            )}
          >
            {step === 1 ? 'Cancel' : 'Back'}
          </button>
          {step < 4 ? (
            <button
              type="button"
              disabled={step === 2 && chosen.length === 0}
              onClick={() => setStep((current) => (current + 1) as 2 | 3 | 4)}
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
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" aria-label="Manual scheduling steps">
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
          <div className={cn(panel, 'space-y-3')}>
            {stepTitle(3, 'Stage assignment', 'Choose the stage or venue each program runs on.')}
            <div className="space-y-2">
              {chosen.map((program) => {
                const pick = picks[program.id]
                return (
                  <div key={program.id} className={cn(softCard, 'space-y-2 p-3')}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{program.title}</p>
                        <p className="text-[11px] opacity-65">
                          {program.collegeName} · {pick.start} – {clockOf(minutesOf(pick.start) + pick.minutes)} ·{' '}
                          {pick.minutes} min
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] opacity-60">
                        <Users className="h-3 w-3" /> {program.registeredParticipants.length}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {gatewayVenues.map((venue) => (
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
            </div>
          </div>
        )}

        {step === 4 && (
          <div className={cn(panel, 'space-y-3')}>
            {stepTitle(4, 'Confirm', 'This is what gets saved and locked. Auto-Generate then fills the rest of the day around it.')}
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
              {chosen.map((program, index) => {
                const pick = picks[program.id]
                return (
                  <div
                    key={program.id}
                    className={cn(softCard, 'flex flex-wrap items-center justify-between gap-2 p-3')}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">
                        #{index + 1} · {program.title}
                      </p>
                      <p className="text-[11px] opacity-65">
                        {program.collegeName} · {program.categoryGroup} · {program.type}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 opacity-80">
                        <Clock className="h-3 w-3" /> {pick.start} –{' '}
                        {clockOf(minutesOf(pick.start) + pick.minutes)} ({pick.minutes} min)
                      </span>
                      <span className="inline-flex items-center gap-1 opacity-80">
                        <MapPin className="h-3 w-3" /> {venueName(pick.venueId)}
                      </span>
                      {program.type === 'Custom' && <StatusBadge label="Custom" variant="gold" />}
                    </div>
                  </div>
                )
              })}
            </div>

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
