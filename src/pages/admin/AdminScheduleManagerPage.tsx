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
  Trash2,
  Unlock,
  Users,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { Modal } from '@/components/ui/Modal'
import { StatusBadge } from '@/components/ui/StatusBadge'
import {
  SCHEDULE_SLOTS,
  SLOT_CAPACITY,
  cellLoad,
  detectProgramConflicts,
  gatewayDay,
  runningOrder,
  slotLabel,
  venuesForGateway,
  type UnscheduledProgram,
} from '@/lib/scheduleEngine'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'
import { cn } from '@/utils/cn'
import type { FestProgram, ProgramCategoryGroup, ProgramType, SlotNumber } from '@/types'

const CATEGORY_GROUPS: ProgramCategoryGroup[] = ['Juniors', 'Seniors', 'General']
const PROGRAM_TYPES: ProgramType[] = ['Gateway', 'Individual', 'Group', 'Custom']

export const AdminScheduleManagerPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()

  const programs = useFestStore((s) => s.programs)
  const venues = useFestStore((s) => s.venues)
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

  const day = gatewayDay(gateway)
  const gatewayVenues = useMemo(() => venuesForGateway(venues, gateway), [venues, gateway])
  const gatewayPrograms = useMemo(
    () => programs.filter((program) => program.gateway === gateway),
    [programs, gateway],
  )

  const venueName = (venueId: string) => venues.find((venue) => venue.id === venueId)?.name ?? venueId
  const conflicts = useMemo(
    () => detectProgramConflicts(gatewayPrograms, venueName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gatewayPrograms, venues],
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
    setPlaceVenue(program.placement?.venueId ?? gatewayVenues[0]?.id ?? venues[0]?.id ?? '')
    setPlaceLock(program.isLocked || program.pinnedSlot !== null)
  }

  const savePlacement = () => {
    if (!placing || !placeVenue) return
    moveProgram(placing.id, { slot: placeSlot, venueId: placeVenue }, placeLock)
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
          {program.durationSlots > 1 ? ` · ${program.durationSlots} slots` : ''}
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
          const meta = gatewayDay(each)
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
        {SCHEDULE_SLOTS.map((meta) => {
          const inSlot = gatewayPrograms.filter(
            (program) => program.placement?.slot === meta.slot && matchesFilters(program),
          )
          return (
            <div key={meta.slot} className={cn('rounded-2xl border p-4 space-y-3', panel)}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-heading text-base font-bold">{meta.label}</h2>
                <span className={cn('text-[11px]', muted)}>{meta.window}</span>
              </div>
              {gatewayVenues.map((venue) => {
                const times = runningOrder(
                  inSlot.filter((program) => program.placement?.venueId === venue.id),
                  meta.slot,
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
                          load > SLOT_CAPACITY ? 'text-[#FF4D2E]' : muted,
                        )}
                      >
                        {cards.length} · {load}/{SLOT_CAPACITY}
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
        subtitle={placing ? `${placing.collegeName} · ${slotLabel(placeSlot)}` : undefined}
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
              {SCHEDULE_SLOTS.map((meta) => (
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
                  {meta.label} · {meta.window}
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
