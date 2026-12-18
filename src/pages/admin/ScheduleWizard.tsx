import React, { useMemo, useState } from 'react'
import { Check, CheckCircle2, Clock, MapPin, Users } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useFestStore } from '@/store/useFestStore'
import {
  UNIT_MINUTES,
  clockOf,
  gatewayDay,
  minutesOf,
  slotCapacity,
  slotLabel,
  venueOptions,
} from '@/lib/scheduleEngine'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'
import { cn } from '@/utils/cn'
import type { FestProgram, SlotNumber } from '@/types'

const STEPS = [
  { n: 1 as const, label: 'Date and time', short: 'Time', hint: 'Date, window, length' },
  { n: 2 as const, label: 'Programs', short: 'Programs', hint: 'Pick what runs here' },
  { n: 3 as const, label: 'Confirm', short: 'Confirm', hint: 'Check and save' },
]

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
  const moveProgram = useFestStore((s) => s.moveProgram)
  const updateProgram = useFestStore((s) => s.updateProgram)

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [gateway, setGateway] = useState(initialGateway)
  const [date, setDate] = useState(gatewayDay(settings, initialGateway).isoDate)
  const [start, setStart] = useState(settings.slots[0]?.start ?? '09:00')
  const [end, setEnd] = useState(settings.slots[0]?.end ?? '12:00')
  const [minutes, setMinutes] = useState(30)
  const [venueId, setVenueId] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [college, setCollege] = useState('all')
  const [query, setQuery] = useState('')

  const gatewayVenues = venueOptions(settings, gateway)
  const chosenVenueId = venueId || gatewayVenues[0]?.id || ''
  const venueName = gatewayVenues.find((venue) => venue.id === chosenVenueId)?.name ?? 'No venue'

  // The slot is whichever one of the settings' windows holds the start time.
  const slot: SlotNumber = useMemo(() => {
    const at = minutesOf(start)
    const holding = settings.slots.find(
      (each) => at >= minutesOf(each.start) && at < minutesOf(each.end),
    )
    if (holding) return holding.slot
    const nearest = [...settings.slots].sort(
      (a, b) => Math.abs(minutesOf(a.start) - at) - Math.abs(minutesOf(b.start) - at),
    )[0]
    return nearest?.slot ?? 1
  }, [settings, start])

  const units = Math.max(1, Math.ceil(minutes / UNIT_MINUTES))
  const windowMinutes = Math.max(0, minutesOf(end) - minutesOf(start))
  const capacity = slotCapacity(settings, slot)

  const gatewayPrograms = programs.filter((program) => program.gateway === gateway)
  const colleges = Array.from(new Set(gatewayPrograms.map((program) => program.collegeName))).sort()
  const visible = gatewayPrograms.filter((program) => {
    if (college !== 'all' && program.collegeName !== college) return false
    const needle = query.trim().toLowerCase()
    if (needle && !`${program.title} ${program.collegeName}`.toLowerCase().includes(needle)) return false
    return true
  })

  const chosen = gatewayPrograms.filter((program) => selected.includes(program.id))
  const minutesNeeded = chosen.length * units * UNIT_MINUTES
  const overBy = minutesNeeded - windowMinutes
  const overCapacity = chosen.length * units > capacity
  const clashes = chosen.filter((program) => {
    const other = gatewayPrograms.find(
      (each) =>
        each.id !== program.id &&
        each.placement?.slot === slot &&
        each.collegeName === program.collegeName,
    )
    return Boolean(other)
  })

  const toggle = (programId: string) =>
    setSelected((current) =>
      current.includes(programId)
        ? current.filter((id) => id !== programId)
        : [...current, programId],
    )

  const reset = () => {
    setStep(1)
    setSelected([])
    setCollege('all')
    setQuery('')
  }

  const save = () => {
    for (const program of chosen) {
      if (program.durationSlots !== units) updateProgram(program.id, { durationSlots: units })
      moveProgram(program.id, { slot, venueId: chosenVenueId }, true)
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
      <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#F4A629]">Step {n} of 3</p>
      <h2 className="font-heading text-lg font-extrabold sm:text-xl">{title}</h2>
      <p className="text-xs leading-relaxed opacity-70">{help}</p>
    </div>
  )

  const dateOptions = GATEWAYS.map((each) => ({ gateway: each, ...gatewayDay(settings, each) }))
  const timeFor = (index: number) => {
    const cursor = minutesOf(start) + index * units * UNIT_MINUTES
    return `${clockOf(cursor)} – ${clockOf(cursor + units * UNIT_MINUTES)}`
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        reset()
        onClose()
      }}
      title="Manual scheduling"
      subtitle="Place programs into a date, a window and a venue in three steps"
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
              setStep((current) => (current === 3 ? 2 : 1))
            }}
            className={cn(
              'rounded-xl border px-4 py-2.5 text-sm font-bold cursor-pointer',
              light ? 'border-[#0D0D0D]/15' : 'border-white/15',
            )}
          >
            {step === 1 ? 'Cancel' : 'Back'}
          </button>
          {step < 3 ? (
            <button
              type="button"
              disabled={step === 2 && chosen.length === 0}
              onClick={() => setStep((current) => (current === 1 ? 2 : 3))}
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
        <ol className="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Manual scheduling steps">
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
            {stepTitle(1, 'Date and time', 'Pick the day, then the window the programs run in, and how long each program takes.')}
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

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wide opacity-70" htmlFor="wizard-start">
                  From
                </label>
                <input
                  id="wizard-start"
                  type="time"
                  value={start}
                  onChange={(event) => setStart(event.target.value)}
                  className={cn(field, 'w-full')}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wide opacity-70" htmlFor="wizard-end">
                  To
                </label>
                <input
                  id="wizard-end"
                  type="time"
                  value={end}
                  onChange={(event) => setEnd(event.target.value)}
                  className={cn(field, 'w-full')}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wide opacity-70" htmlFor="wizard-minutes">
                  Each program takes
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="wizard-minutes"
                    type="number"
                    min={5}
                    step={5}
                    value={minutes}
                    onChange={(event) => setMinutes(Math.max(5, Number(event.target.value) || 5))}
                    className={cn(field, 'w-full')}
                  />
                  <span className="text-xs opacity-70">min</span>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wide opacity-70">Venue</p>
              <div className="flex flex-wrap gap-2">
                {gatewayVenues.map((venue) => (
                  <button
                    key={venue.id}
                    type="button"
                    onClick={() => setVenueId(venue.id)}
                    className={cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer',
                      chosenVenueId === venue.id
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

            <div className={cn(softCard, 'flex flex-wrap items-center gap-3 p-3 text-xs')}>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Clock className="h-3.5 w-3.5" /> {slotLabel(settings, slot)}
              </span>
              <span className="opacity-70">
                {start} – {end} · {windowMinutes} min window · fits {Math.floor(windowMinutes / (units * UNIT_MINUTES))}{' '}
                program{Math.floor(windowMinutes / (units * UNIT_MINUTES)) === 1 ? '' : 's'} at {minutes} min
              </span>
              <span className="opacity-70">Slot capacity {capacity} units</span>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className={cn(panel, 'space-y-3')}>
            {stepTitle(2, 'Program selection', 'Tick the programs that run in this window. Filter by college to place one college\'s program on its own.')}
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
                className={cn(field, 'min-w-[160px] flex-1')}
              />
              <span className="text-xs opacity-70">{chosen.length} picked</span>
            </div>
            <div className="max-h-[320px] space-y-2 overflow-y-auto pr-1">
              {visible.length === 0 && <p className="text-xs opacity-60">No programs match that filter.</p>}
              {visible.map((program: FestProgram) => {
                const picked = selected.includes(program.id)
                return (
                  <button
                    key={program.id}
                    type="button"
                    onClick={() => toggle(program.id)}
                    className={cn(
                      'flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left cursor-pointer transition',
                      picked
                        ? 'border-[#F4A629] bg-[#F4A629]/10'
                        : light
                          ? 'border-[#0D0D0D]/10 bg-white'
                          : 'border-white/10 bg-[#070D1F]',
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{program.title}</span>
                      <span className="block text-[11px] opacity-65">
                        {program.collegeName} · {program.categoryGroup} · {program.type}
                      </span>
                      {program.placement && (
                        <span className="mt-1 inline-block text-[10px] opacity-60">
                          now in {slotLabel(settings, program.placement.slot)}
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border',
                        picked ? 'border-[#F4A629] bg-[#F4A629] text-[#0D0D0D]' : 'border-current/30',
                      )}
                    >
                      {picked && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className={cn(panel, 'space-y-3')}>
            {stepTitle(3, 'Confirm', 'This is what gets saved and locked in place. Auto-Generate then fills the rest of the day around it.')}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className={cn(softCard, 'p-3')}>
                <p className="text-[10px] font-bold uppercase tracking-wide opacity-60">Date</p>
                <p className="text-sm font-semibold">{date || 'No date'} · {gatewayShort(gateway)}</p>
              </div>
              <div className={cn(softCard, 'p-3')}>
                <p className="text-[10px] font-bold uppercase tracking-wide opacity-60">Slot window</p>
                <p className="text-sm font-semibold">
                  {slotLabel(settings, slot)} · {start} – {end}
                </p>
              </div>
              <div className={cn(softCard, 'p-3')}>
                <p className="text-[10px] font-bold uppercase tracking-wide opacity-60">Venue</p>
                <p className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <MapPin className="h-3.5 w-3.5" /> {venueName}
                </p>
              </div>
              <div className={cn(softCard, 'p-3')}>
                <p className="text-[10px] font-bold uppercase tracking-wide opacity-60">Each program</p>
                <p className="text-sm font-semibold">
                  {minutes} min · {chosen.length} program{chosen.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            {(overBy > 0 || overCapacity) && (
              <p className="rounded-xl border border-[#FF4D2E]/50 bg-[#FF4D2E]/10 p-3 text-xs text-[#FF4D2E]">
                {overBy > 0
                  ? `${minutesNeeded} min of programs in a ${windowMinutes} min window, over by ${overBy} min.`
                  : `${chosen.length * units} units of programs in a ${capacity} unit slot.`}{' '}
                They will still be saved where you put them.
              </p>
            )}
            {clashes.length > 0 && (
              <p className="rounded-xl border border-[#F4A629]/50 bg-[#F4A629]/10 p-3 text-xs text-[#F4A629]">
                {clashes.length} of these already have another program of the same college in{' '}
                {slotLabel(settings, slot)}: {clashes.map((program) => program.collegeName).join(', ')}.
              </p>
            )}

            <div className="space-y-2">
              {chosen.map((program, index) => (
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
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] opacity-70">{timeFor(index)}</span>
                    {program.type === 'Custom' && <StatusBadge label="Custom" variant="gold" />}
                    <span className="inline-flex items-center gap-1 text-[10px] opacity-60">
                      <Users className="h-3 w-3" /> {program.registeredParticipants.length}
                    </span>
                  </div>
                </div>
              ))}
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
