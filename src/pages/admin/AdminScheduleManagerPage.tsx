import React, { useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Plus,
  Search,
  Settings,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { Modal } from '@/components/ui/Modal'
import { ScheduleWizard } from './ScheduleWizard'
import { StatusBadge } from '@/components/ui/StatusBadge'
import {
  UNIT_MINUTES,
  cellLoad,
  dateLabelOf,
  minutesOf,
  detectProgramConflicts,
  gatewayDay,
  cellTimes,
  slotCapacity,
  slotLabel,
  slotWindow,
  venueOptions,
  type ScheduleSettings,
  type SlotSetting,
  type UnscheduledProgram,
  type VenueSetting,
} from '@/lib/scheduleEngine'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'
import { cn } from '@/utils/cn'
import type { FestProgram, ProgramCategoryGroup, ProgramType, SlotNumber } from '@/types'

const CATEGORY_GROUPS: ProgramCategoryGroup[] = ['Juniors', 'Seniors', 'General']
const PROGRAM_TYPES: ProgramType[] = ['Gateway', 'Individual', 'Group', 'Custom']

export const AdminScheduleManagerPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()

  const programs = useFestStore((s) => s.programs)
  const settings = useFestStore((s) => s.scheduleSettings)
  const setScheduleSettings = useFestStore((s) => s.setScheduleSettings)
  const autoSchedulePrograms = useFestStore((s) => s.autoSchedulePrograms)
  const moveProgram = useFestStore((s) => s.moveProgram)
  const unpinProgram = useFestStore((s) => s.unpinProgram)
  const updateProgram = useFestStore((s) => s.updateProgram)
  const deleteProgram = useFestStore((s) => s.deleteProgram)
  const addProgram = useFestStore((s) => s.addProgram)
  const setGatewayProgramStatus = useFestStore((s) => s.setGatewayProgramStatus)

  const [gateway, setGateway] = useState<string>(GATEWAYS[0])
  const [collegeFilter, setCollegeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProgramCategoryGroup>('all')
  const [search, setSearch] = useState('')

  const [placing, setPlacing] = useState<FestProgram | null>(null)
  const [placeSlot, setPlaceSlot] = useState<SlotNumber>(1)
  const [placeVenue, setPlaceVenue] = useState('')
  const [placeLock, setPlaceLock] = useState(true)

  const [addingOpen, setAddingOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCollege, setNewCollege] = useState('')
  const [newGroup, setNewGroup] = useState<ProgramCategoryGroup>('General')
  const [newType, setNewType] = useState<ProgramType>('Custom')
  const [newDuration, setNewDuration] = useState(1)

  const [publishOpen, setPublishOpen] = useState(false)
  const [lastRun, setLastRun] = useState<UnscheduledProgram[]>([])
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [draft, setDraft] = useState<ScheduleSettings>(settings)

  const openSettings = () => {
    setDraft({
      gatewayDates: { ...settings.gatewayDates },
      slots: settings.slots.map((slot) => ({ ...slot })),
      venues: settings.venues.map((venue) => ({ ...venue })),
    })
    setSettingsOpen(true)
  }

  const setDraftDate = (each: string, isoDate: string) =>
    setDraft((current) => ({
      ...current,
      gatewayDates: {
        ...current.gatewayDates,
        [each]: { isoDate, dateLabel: isoDate ? dateLabelOf(isoDate) : 'Day' },
      },
    }))

  const setDraftSlot = (slot: number, patch: Partial<SlotSetting>) =>
    setDraft((current) => ({
      ...current,
      slots: current.slots.map((each) => (each.slot === slot ? { ...each, ...patch } : each)),
    }))

  const setDraftVenue = (venueId: string, patch: Partial<VenueSetting>) =>
    setDraft((current) => ({
      ...current,
      venues: current.venues.map((venue) => (venue.id === venueId ? { ...venue, ...patch } : venue)),
    }))

  const addDraftVenue = () =>
    setDraft((current) => ({
      ...current,
      venues: [
        ...current.venues,
        { id: `venue-${Date.now()}`, name: 'New stage', gateways: [] },
      ],
    }))

  const removeDraftVenue = (venueId: string) =>
    setDraft((current) => ({
      ...current,
      venues: current.venues.filter((venue) => venue.id !== venueId),
    }))

  const saveSettings = () => {
    const kept = new Set(draft.venues.map((venue) => venue.id))
    for (const program of programs) {
      if (program.placement && !kept.has(program.placement.venueId)) {
        updateProgram(program.id, { placement: null, isLocked: false })
      }
    }
    setScheduleSettings(draft)
    setSettingsOpen(false)
  }

  const day = gatewayDay(settings, gateway)
  const gatewayVenues = useMemo(() => venueOptions(settings, gateway), [settings, gateway])
  const gatewayPrograms = useMemo(
    () => programs.filter((program) => program.gateway === gateway),
    [programs, gateway],
  )

  const venueName = (venueId: string) =>
    settings.venues.find((venue) => venue.id === venueId)?.name ?? venueId
  const conflicts = useMemo(
    () => detectProgramConflicts(gatewayPrograms, settings, venueName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gatewayPrograms, settings],
  )

  const collegeNames = useMemo(
    () => Array.from(new Set(gatewayPrograms.map((program) => program.collegeName))).sort(),
    [gatewayPrograms],
  )

  const matchesFilters = (program: FestProgram) => {
    if (collegeFilter !== 'all' && program.collegeName !== collegeFilter) return false
    if (categoryFilter !== 'all' && program.categoryGroup !== categoryFilter) return false
    const needle = search.trim().toLowerCase()
    if (needle) {
      const haystack = `${program.title} ${program.collegeName} ${program.type}`.toLowerCase()
      if (!haystack.includes(needle)) return false
    }
    return true
  }

  const placed = gatewayPrograms.filter((program) => program.placement !== null)
  const pinned = gatewayPrograms.filter((program) => program.pinnedSlot !== null)
  const autoScheduled = placed.filter((program) => !program.isLocked)
  const clashCount = Array.from(conflicts.values())
    .flat()
    .filter((conflict) => conflict.severity === 'clash').length
  const published = gatewayPrograms.filter((program) => program.status === 'Published')
  const unplaced = gatewayPrograms.filter((program) => program.placement === null)

  const panel = light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#0B1430] border-[#38BDF8]/18'
  const muted = light ? 'text-[#5B5B54]' : 'text-[#8E8E86]'
  const field = light
    ? 'rounded-lg border border-[#0D0D0D]/15 bg-white px-3 py-2 text-sm'
    : 'rounded-lg border border-[#38BDF8]/25 bg-[#070D1F] px-3 py-2 text-sm'

  const openPlaceModal = (program: FestProgram) => {
    setPlacing(program)
    setPlaceSlot(program.placement?.slot ?? program.pinnedSlot ?? 1)
    setPlaceVenue(program.placement?.venueId ?? gatewayVenues[0]?.id ?? '')
    setPlaceLock(program.isLocked || program.pinnedSlot !== null)
  }

  const savePlacement = () => {
    if (!placing || !placeVenue) return
    moveProgram(
      placing.id,
      { slot: placeSlot, venueId: placeVenue, startTime: placing.placement?.startTime },
      placeLock,
    )
    setPlacing(null)
  }

  const runAutoSchedule = () => {
    const result = autoSchedulePrograms(gateway)
    setLastRun(result.unscheduled)
  }

  const openAdd = () => {
    setNewTitle('')
    setNewCollege(collegeNames[0] ?? '')
    setNewGroup('General')
    setNewType('Custom')
    setNewDuration(1)
    setAddingOpen(true)
  }

  const saveNewProgram = () => {
    const title = newTitle.trim()
    if (!title) return
    addProgram({
      id: `prog-custom-${Date.now()}`,
      title,
      gateway,
      categoryGroup: newGroup,
      type: newType,
      collegeName: newCollege.trim() || 'All colleges',
      registeredParticipants: [],
      durationSlots: newDuration,
      placement: null,
      pinnedSlot: null,
      isLocked: false,
      status: 'Draft',
    })
    setAddingOpen(false)
  }

  const renderCard = (
    program: FestProgram,
    time?: { start: string; end: string; position: number },
  ) => {
    const programConflicts = conflicts.get(program.id) ?? []
    const clash = programConflicts.find((conflict) => conflict.severity === 'clash')
    const warning = programConflicts.find((conflict) => conflict.severity === 'warning')
    return (
      <div
        key={program.id}
        className={cn(
          'rounded-xl border p-3 space-y-1.5',
          light ? 'bg-[#FBFAF6] border-[#0D0D0D]/12' : 'bg-[#070D1F] border-[#38BDF8]/15',
          clash && 'border-[#FF4D2E]/60',
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {time && (
              <p className={cn('text-[10px] font-mono uppercase tracking-wide', muted)}>
                #{time.position} · {time.start}–{time.end}
              </p>
            )}
            <p className="text-sm font-semibold leading-snug">{program.title}</p>
          </div>
          {program.status === 'Published' ? (
            <StatusBadge label="Published" variant="green" />
          ) : (
            <StatusBadge label="Draft" variant="muted" />
          )}
        </div>
        <p className={cn('text-[11px]', muted)}>
          {program.collegeName} · {program.categoryGroup} · {program.type}
          {' · '}
          {program.durationMinutes ?? program.durationSlots * 30} min
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {program.type === 'Custom' && <StatusBadge label="Custom" variant="gold" />}
          {program.pinnedSlot !== null && <StatusBadge label="Pinned" variant="terracotta" />}
          {program.isLocked && <StatusBadge label="Locked" variant="gold" />}
          {clash && (
            <span
              className="inline-flex items-center gap-1 rounded-md border border-[#FF4D2E] bg-[#FF4D2E]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FF4D2E]"
              title={programConflicts.map((conflict) => conflict.message).join(' · ')}
            >
              <AlertTriangle className="h-3 w-3" /> Clash
            </span>
          )}
          {!clash && warning && (
            <span
              className="inline-flex items-center gap-1 rounded-md border border-[#F4A629] bg-[#F4A629]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#F4A629]"
              title={programConflicts.map((conflict) => conflict.message).join(' · ')}
            >
              <AlertTriangle className="h-3 w-3" /> Check
            </span>
          )}
          {program.registeredParticipants.length > 0 && (
            <span className={cn('inline-flex items-center gap-1 text-[10px]', muted)}>
              <Users className="h-3 w-3" /> {program.registeredParticipants.length}
            </span>
          )}
        </div>
        {clash && <p className="text-[11px] text-[#FF4D2E]">{clash.message}</p>}
        {!clash && warning && <p className="text-[11px] text-[#F4A629]">{warning.message}</p>}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => openPlaceModal(program)}
            className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2 py-1 text-[11px] font-semibold cursor-pointer hover:border-current/50"
          >
            <MapPin className="h-3 w-3" /> Pin / Move
          </button>
          {program.pinnedSlot !== null && (
            <button
              type="button"
              onClick={() => unpinProgram(program.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2 py-1 text-[11px] cursor-pointer hover:border-current/50"
            >
              <Unlock className="h-3 w-3" /> Unpin
            </button>
          )}
          {program.pinnedSlot === null && program.isLocked && (
            <button
              type="button"
              onClick={() => updateProgram(program.id, { isLocked: false })}
              className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2 py-1 text-[11px] cursor-pointer hover:border-current/50"
            >
              <Unlock className="h-3 w-3" /> Unlock
            </button>
          )}
          {program.pinnedSlot === null && !program.isLocked && program.placement && (
            <button
              type="button"
              onClick={() => updateProgram(program.id, { isLocked: true })}
              className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2 py-1 text-[11px] cursor-pointer hover:border-current/50"
            >
              <Lock className="h-3 w-3" /> Lock
            </button>
          )}
          <button
            type="button"
            onClick={() => deleteProgram(program.id)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#FF4D2E]/40 px-2 py-1 text-[11px] text-[#FF4D2E] cursor-pointer hover:border-[#FF4D2E]"
            aria-label={`Delete ${program.title}`}
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={cn('text-xs uppercase tracking-[0.25em]', light ? 'text-[#0D0D0D]/50' : 'text-[#38BDF8]')}>
            Gateway Scheduling
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold sm:text-3xl">Schedule Manager</h1>
          <p className={cn('mt-1 text-sm', muted)}>
            Pin the first-run items, auto-fill the rest of the day, then publish.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#F4A629] px-4 py-2 text-xs font-bold text-[#0D0D0D] cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Manual scheduling
          </button>
          <button
            type="button"
            onClick={openSettings}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer',
              light ? 'border-[#0D0D0D]/20' : 'border-[#38BDF8]/35',
            )}
          >
            <Settings className="h-4 w-4" /> Settings
          </button>
          <button
            type="button"
            onClick={runAutoSchedule}
            className="inline-flex items-center gap-2 rounded-full bg-[#38BDF8] px-4 py-2 text-xs font-bold text-[#090D1F] cursor-pointer"
          >
            <CalendarClock className="h-4 w-4" /> Auto-Schedule Day
          </button>
          <button
            type="button"
            onClick={() => setGatewayProgramStatus(gateway, 'Draft')}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer',
              light ? 'border-[#0D0D0D]/20' : 'border-[#38BDF8]/35',
            )}
          >
            <Clock className="h-4 w-4" /> Save Draft
          </button>
          <button
            type="button"
            onClick={() => setPublishOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#F4A629] px-4 py-2 text-xs font-bold text-[#0D0D0D] cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" /> Publish Schedule
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {GATEWAYS.map((each) => {
          const meta = gatewayDay(settings, each)
          const count = programs.filter((program) => program.gateway === each).length
          const active = each === gateway
          return (
            <button
              key={each}
              type="button"
              onClick={() => {
                setGateway(each)
                setCollegeFilter('all')
                setLastRun([])
              }}
              className={cn(
                'rounded-full px-4 py-2 text-xs font-semibold cursor-pointer',
                active
                  ? 'bg-[#38BDF8] text-[#090D1F]'
                  : light
                    ? 'border border-[#0D0D0D]/15 text-[#0D0D0D]/70'
                    : 'border border-[#38BDF8]/25 text-[#8E8E86]',
              )}
            >
              {gatewayShort(each)} · {meta.dateLabel} ({count})
            </button>
          )
        })}
        <Link
          to="/admin/schedule"
          className={cn('ml-auto inline-flex items-center gap-1 text-xs font-semibold', muted)}
        >
          Slot timetable <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className={cn('grid gap-3 rounded-2xl border p-4 sm:grid-cols-3 lg:grid-cols-6', panel)}>
        {[
          { label: 'Total', value: gatewayPrograms.length },
          { label: 'Pinned', value: pinned.length },
          { label: 'Auto-scheduled', value: autoScheduled.length },
          { label: 'Conflicts', value: clashCount },
          { label: 'Draft', value: gatewayPrograms.length - published.length },
          { label: 'Published', value: published.length },
        ].map((item) => (
          <div key={item.label}>
            <p className={cn('text-[10px] uppercase tracking-[0.18em]', muted)}>{item.label}</p>
            <p
              className={cn(
                'font-heading text-2xl font-bold',
                item.label === 'Conflicts' && item.value > 0 && 'text-[#FF4D2E]',
              )}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={collegeFilter}
          onChange={(event) => setCollegeFilter(event.target.value)}
          aria-label="Filter by college"
          className={field}
        >
          <option value="all">All colleges ({collegeNames.length})</option>
          {collegeNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value as 'all' | ProgramCategoryGroup)}
          aria-label="Filter by category"
          className={field}
        >
          <option value="all">All categories</option>
          {CATEGORY_GROUPS.map((group) => (
            <option key={group} value={group}>
              {group}
            </option>
          ))}
        </select>
        <div className="relative min-w-[180px] flex-1">
          <Search className={cn('absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2', muted)} />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search program or college"
            className={cn(field, 'w-full pl-9')}
          />
        </div>
        <button
          type="button"
          onClick={openAdd}
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer',
            light ? 'border-[#0D0D0D]/20' : 'border-[#38BDF8]/35',
          )}
        >
          <Plus className="h-4 w-4" /> Add program
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {settings.slots.map((meta) => {
          const inSlot = gatewayPrograms.filter(
            (program) => program.placement?.slot === meta.slot && matchesFilters(program),
          )
          return (
            <div key={meta.slot} className={cn('rounded-2xl border p-4 space-y-3', panel)}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-heading text-base font-bold">{meta.label}</h2>
                <span className={cn('text-[11px]', muted)}>
                  {meta.start} – {meta.end}
                </span>
              </div>
              {gatewayVenues.map((venue) => {
                const times = cellTimes(
                  inSlot.filter((program) => program.placement?.venueId === venue.id),
                  meta.slot,
                  settings,
                )
                const cards = inSlot
                  .filter((program) => program.placement?.venueId === venue.id)
                  .sort((a, b) => (times.get(a.id)?.position ?? 0) - (times.get(b.id)?.position ?? 0))
                const load = cellLoad(cards)
                return (
                  <div
                    key={venue.id}
                    className={cn(
                      'rounded-xl border p-3 space-y-2',
                      light ? 'border-[#0D0D0D]/10' : 'border-[#38BDF8]/12',
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <p className={cn('text-[11px] font-semibold uppercase tracking-wide', muted)}>
                        {venue.name}
                      </p>
                      <span
                        className={cn(
                          'text-[10px] font-mono',
                          load > slotCapacity(settings, meta.slot) ? 'text-[#FF4D2E]' : muted,
                        )}
                      >
                        {cards.length} · {load}/{slotCapacity(settings, meta.slot)}
                      </span>
                    </div>
                    {cards.length === 0 ? (
                      <p className={cn('text-[11px]', muted)}>Free</p>
                    ) : (
                      cards.map((program) => renderCard(program, times.get(program.id)))
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>

      <div className={cn('rounded-2xl border p-4 space-y-3', panel)}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold">Unscheduled / clash queue</h2>
          <span className={cn('text-[11px]', muted)}>{unplaced.length} not placed</span>
        </div>
        {unplaced.length === 0 && lastRun.length === 0 ? (
          <p className={cn('text-xs', muted)}>Every program in this gateway has a slot and a venue.</p>
        ) : (
          <div className="space-y-2">
            {unplaced.map((program) => {
              const reason =
                lastRun.find((entry) => entry.programId === program.id)?.reason ??
                'Not placed yet: pin it to a slot or run Auto-Schedule Day'
              return (
                <div
                  key={program.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F4A629]/40 bg-[#F4A629]/10 p-3"
                >
                  <div>
                    <p className="text-sm font-semibold">{program.title}</p>
                    <p className={cn('text-[11px]', muted)}>
                      {program.collegeName} · {program.categoryGroup} · {program.type}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#F4A629]">{reason}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openPlaceModal(program)}
                    className="rounded-lg border border-[#F4A629]/60 px-2.5 py-1 text-[11px] font-semibold text-[#F4A629] cursor-pointer"
                  >
                    Pin to a slot
                  </button>
                </div>
              )
            })}
            {unplaced.length === 0 &&
              lastRun.map((entry) => (
                <div key={entry.programId} className="rounded-xl border border-[#F4A629]/30 p-3">
                  <p className="text-sm font-semibold">{entry.title}</p>
                  <p className="text-[11px] text-[#F4A629]">{entry.reason}</p>
                </div>
              ))}
          </div>
        )}
      </div>

      <Modal
        open={placing !== null}
        onClose={() => setPlacing(null)}
        title={placing ? `Pin / move: ${placing.title}` : 'Pin / move'}
        subtitle={placing ? `${placing.collegeName} · ${slotLabel(settings, placeSlot)}` : undefined}
        light={light}
        sheetOnMobile
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPlacing(null)}
              className="rounded-lg border border-current/25 px-3 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={savePlacement}
              className="rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-bold text-[#090D1F] cursor-pointer"
            >
              Save placement
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide">Time slot</p>
            <div className="flex flex-wrap gap-2">
              {settings.slots.map((meta) => (
                <button
                  key={meta.slot}
                  type="button"
                  onClick={() => setPlaceSlot(meta.slot)}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer',
                    placeSlot === meta.slot
                      ? 'bg-[#38BDF8] text-[#090D1F]'
                      : 'border border-current/25',
                  )}
                >
                  {meta.label} · {slotWindow(settings, meta.slot)}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide">Venue</p>
            <div className="flex flex-wrap gap-2">
              {gatewayVenues.map((venue) => (
                <button
                  key={venue.id}
                  type="button"
                  onClick={() => setPlaceVenue(venue.id)}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer',
                    placeVenue === venue.id ? 'bg-[#38BDF8] text-[#090D1F]' : 'border border-current/25',
                  )}
                >
                  {venue.name}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={placeLock}
              onChange={(event) => setPlaceLock(event.target.checked)}
            />
            Lock this placement (keeps it here when the day is re-run)
          </label>
        </div>
      </Modal>

      <Modal
        open={addingOpen}
        onClose={() => setAddingOpen(false)}
        title="Add a program"
        subtitle={`${gatewayShort(gateway)} · ${day.dateLabel}`}
        light={light}
        sheetOnMobile
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddingOpen(false)}
              className="rounded-lg border border-current/25 px-3 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveNewProgram}
              className="rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-bold text-[#090D1F] cursor-pointer"
            >
              Add program
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide" htmlFor="program-title">
              Title
            </label>
            <input
              id="program-title"
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder="e.g. Qiraath (Junior) final round"
              className={cn(field, 'w-full')}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide" htmlFor="program-college">
              College
            </label>
            <input
              id="program-college"
              value={newCollege}
              onChange={(event) => setNewCollege(event.target.value)}
              placeholder="College name"
              className={cn(field, 'w-full')}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide" htmlFor="program-group">
                Category
              </label>
              <select
                id="program-group"
                value={newGroup}
                onChange={(event) => setNewGroup(event.target.value as ProgramCategoryGroup)}
                className={cn(field, 'w-full')}
              >
                {CATEGORY_GROUPS.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide" htmlFor="program-type">
                Type
              </label>
              <select
                id="program-type"
                value={newType}
                onChange={(event) => setNewType(event.target.value as ProgramType)}
                className={cn(field, 'w-full')}
              >
                {PROGRAM_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide" htmlFor="program-duration">
                Slots
              </label>
              <select
                id="program-duration"
                value={newDuration}
                onChange={(event) => setNewDuration(Number(event.target.value))}
                className={cn(field, 'w-full')}
              >
                {[1, 2, 3].map((count) => (
                  <option key={count} value={count}>
                    {count}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </Modal>

      {wizardOpen && (
        <ScheduleWizard
          open={wizardOpen}
          onClose={() => setWizardOpen(false)}
          light={light}
          initialGateway={gateway}
        />
      )}

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Schedule settings"
        subtitle="Gateway dates, slot times and the venues the timetable can use"
        light={light}
        maxWidth="max-w-3xl"
        sheetOnMobile
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="rounded-lg border border-current/25 px-3 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveSettings}
              className="rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-bold text-[#090D1F] cursor-pointer"
            >
              Save settings
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide">Gateway dates</p>
            {GATEWAYS.map((each) => (
              <div key={each} className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">{gatewayShort(each)}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={draft.gatewayDates[each]?.isoDate ?? ''}
                    onChange={(event) => setDraftDate(each, event.target.value)}
                    aria-label={`${gatewayShort(each)} date`}
                    className={field}
                  />
                  <span className={cn('w-16 text-[11px]', muted)}>
                    {draft.gatewayDates[each]?.dateLabel ?? 'Day'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide">Time slots</p>
            {draft.slots.map((each) => (
              <div key={each.slot} className="flex flex-wrap items-center gap-2">
                <input
                  value={each.label}
                  onChange={(event) => setDraftSlot(each.slot, { label: event.target.value })}
                  aria-label={`Slot ${each.slot} name`}
                  className={cn(field, 'w-44')}
                />
                <input
                  type="time"
                  value={each.start}
                  onChange={(event) => setDraftSlot(each.slot, { start: event.target.value })}
                  aria-label={`Slot ${each.slot} start`}
                  className={field}
                />
                <span className={cn('text-xs', muted)}>to</span>
                <input
                  type="time"
                  value={each.end}
                  onChange={(event) => setDraftSlot(each.slot, { end: event.target.value })}
                  aria-label={`Slot ${each.slot} end`}
                  className={field}
                />
                <span className={cn('text-[11px]', muted)}>
                  {Math.max(1, Math.floor((minutesOf(each.end) - minutesOf(each.start)) / UNIT_MINUTES))}{' '}
                  units
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide">Venues &amp; stages</p>
              <button
                type="button"
                onClick={addDraftVenue}
                className="inline-flex items-center gap-1 rounded-lg border border-current/25 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add venue
              </button>
            </div>
            {draft.venues.map((venue) => (
              <div key={venue.id} className="flex flex-wrap items-center gap-2">
                <input
                  value={venue.name}
                  onChange={(event) => setDraftVenue(venue.id, { name: event.target.value })}
                  aria-label={`Venue name ${venue.id}`}
                  className={cn(field, 'min-w-[180px] flex-1')}
                />
                <select
                  value={venue.gateways[0] ?? 'all'}
                  onChange={(event) =>
                    setDraftVenue(venue.id, {
                      gateways: event.target.value === 'all' ? [] : [event.target.value],
                    })
                  }
                  aria-label={`Venue gateway ${venue.id}`}
                  className={field}
                >
                  <option value="all">Shared by all gateways</option>
                  {GATEWAYS.map((each) => (
                    <option key={each} value={each}>
                      {gatewayShort(each)}
                    </option>
                  ))}
                </select>
                <span className={cn('text-[11px]', muted)}>
                  {programs.filter((program) => program.placement?.venueId === venue.id).length} placed
                </span>
                <button
                  type="button"
                  onClick={() => removeDraftVenue(venue.id)}
                  aria-label={`Remove ${venue.name}`}
                  className="rounded-lg border border-[#FF4D2E]/40 p-1.5 text-[#FF4D2E] cursor-pointer hover:border-[#FF4D2E]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <Modal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={`Publish ${gatewayShort(gateway)} schedule?`}
        subtitle={`${day.dateLabel} · ${placed.length} placed programs`}
        light={light}
        sheetOnMobile
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPublishOpen(false)}
              className="rounded-lg border border-current/25 px-3 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setGatewayProgramStatus(gateway, 'Published')
                setPublishOpen(false)
              }}
              className="rounded-lg bg-[#F4A629] px-4 py-2 text-xs font-bold text-[#0D0D0D] cursor-pointer"
            >
              Publish {placed.length} programs
            </button>
          </div>
        }
      >
        <div className="space-y-2 text-sm">
          <p>
            {placed.length} programs go live on the public schedule page. {unplaced.length} unplaced
            program{unplaced.length === 1 ? '' : 's'} stay off it.
          </p>
          {clashCount > 0 && (
            <p className="text-[#FF4D2E]">
              {clashCount} clash{clashCount === 1 ? '' : 'es'} are still on the board. You can publish
              anyway, or fix them first.
            </p>
          )}
        </div>
      </Modal>
    </div>
  )
}
