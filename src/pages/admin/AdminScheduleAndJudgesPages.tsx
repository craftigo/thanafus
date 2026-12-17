import React, { useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AlertTriangle, CalendarClock, GripVertical, Lock, Mail, Pencil, Phone, Plus, Shield, Trash2, User } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import type { ScheduleSlot } from '@/types'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'

const GATEWAYS = ['Gateway 1 · Azhiyur', 'Gateway 2 · Athinhal', 'Gateway 3 · Alakkode']


const SortableSlotRow: React.FC<{
  slot: ScheduleSlot
  light: boolean
}> = ({ slot, light }) => {
  const events = useFestStore((s) => s.events)
  const venues = useFestStore((s) => s.venues)
  const updateScheduleSlot = useFestStore((s) => s.updateScheduleSlot)

  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: slot.id })
  const style = { transform: CSS.Transform.toString(transform), transition }

  const ev = events.find((e) => e.id === slot.eventId)

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-4',
        light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#0B1430] border-[#38BDF8]/18'
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <button type="button" {...attributes} {...listeners} className="p-1.5 opacity-60 hover:opacity-100 cursor-grab" aria-label="Drag schedule slot">
          <GripVertical className="w-4 h-4" />
        </button>
        <div>
          <p className="font-heading font-semibold text-sm">{ev?.title}</p>
          <p className="text-xs opacity-65">{ev?.code} • {slot.startTime}–{slot.endTime}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select
          value={slot.day}
          onChange={(e) => updateScheduleSlot(slot.id, { day: Number(e.target.value) as 1 | 2 | 3 | 4 })}
          aria-label="Slot day"
          className="rounded-lg border border-current/20 bg-transparent px-2.5 py-1.5"
        >
          {[1, 2, 3, 4].map((d) => <option key={d} value={d} className="text-black">Day {d}</option>)}
        </select>
        <select
          value={slot.venueId}
          onChange={(e) => updateScheduleSlot(slot.id, { venueId: e.target.value })}
          aria-label="Slot venue"
          className="rounded-lg border border-current/20 bg-transparent px-2.5 py-1.5"
        >
          {venues.map((v) => <option key={v.id} value={v.id} className="text-black">{v.name}</option>)}
        </select>
        <input
          type="time"
          value={slot.startTime}
          onChange={(e) => updateScheduleSlot(slot.id, { startTime: e.target.value })}
          aria-label="Start time"
          className="rounded-lg border border-current/20 bg-transparent px-2 py-1"
        />
        <StatusBadge label={slot.status} variant={slot.status === 'ongoing' ? 'terracotta' : 'gold'} />
      </div>
    </div>
  )
}

export const AdminSchedulePage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const schedule = useFestStore((s) => s.schedule)
  const events = useFestStore((s) => s.events)
  const venues = useFestStore((s) => s.venues)
  const colleges = useFestStore((s) => s.colleges)
  const registrations = useFestStore((s) => s.registrations)
  const getScheduleConflicts = useFestStore((s) => s.getScheduleConflicts)
  const addScheduleSlot = useFestStore((s) => s.addScheduleSlot)
  const autoScheduleGateway = useFestStore((s) => s.autoScheduleGateway)
  const clearGatewaySchedule = useFestStore((s) => s.clearGatewaySchedule)

  const [activeGateway, setActiveGateway] = useState(GATEWAYS[0])
  const [slotOrder, setSlotOrder] = useState<string[]>([])
  const [orderByGateway, setOrderByGateway] = useState<Record<string, string[]>>({})
  const [showAdd, setShowAdd] = useState(false)
  const [newEventId, setNewEventId] = useState(events[0]?.id ?? '')
  const [newDay, setNewDay] = useState<1 | 2 | 3 | 4>(1)
  const [newVenueId, setNewVenueId] = useState(venues[0]?.id ?? '')
  const [newStart, setNewStart] = useState('09:00')
  const [newEnd, setNewEnd] = useState('09:30')

  // Each gateway's programs: every event with an entry from a college in it.
  const programsByGateway = useMemo(() => {
    const map: Record<string, string[]> = {}
    GATEWAYS.forEach((gw) => {
      const ids = registrations
        .filter((r) => r.status !== 'rejected')
        .filter((r) => {
          const col = colleges.find((c) => c.id === r.collegeId)
          return (r.gateway || col?.district || '') === gw
        })
        .map((r) => r.eventId)
      map[gw] = Array.from(new Set(ids)).sort((a, b) =>
        (events.find((e) => e.id === a)?.code ?? '').localeCompare(events.find((e) => e.id === b)?.code ?? ''),
      )
    })
    return map
  }, [colleges, events, registrations])

  const gatewayPrograms = programsByGateway[activeGateway] ?? []
  const savedOrder = orderByGateway[activeGateway] ?? []
  const order = [
    ...savedOrder.filter((id) => gatewayPrograms.includes(id)),
    ...gatewayPrograms.filter((id) => !savedOrder.includes(id)),
  ]

  const gatewaySlots = schedule.filter((s) => s.gateway === activeGateway)
  const orderedSlots = [
    ...slotOrder.map((id) => gatewaySlots.find((s) => s.id === id)).filter(Boolean),
    ...gatewaySlots.filter((s) => !slotOrder.includes(s.id)),
  ] as ScheduleSlot[]
  const gatewaySlotIds = new Set(gatewaySlots.map((s) => s.id))
  const conflicts = getScheduleConflicts().filter((c) => gatewaySlotIds.has(c.slotId))
  const unassignedSlots = schedule.filter((s) => !s.gateway)

  const moveProgram = (eventId: string, direction: -1 | 1) => {
    setOrderByGateway((prev) => {
      const current = [...(prev[activeGateway] ?? gatewayPrograms)]
      const from = current.indexOf(eventId)
      const to = from + direction
      if (from < 0 || to < 0 || to >= current.length) return prev
      const next = [...current]
      ;[next[from], next[to]] = [next[to], next[from]]
      return { ...prev, [activeGateway]: next }
    })
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const ids = orderedSlots.map((s) => s.id)
    const from = ids.indexOf(String(active.id))
    const to = ids.indexOf(String(over.id))
    if (from < 0 || to < 0) return
    setSlotOrder(arrayMove(ids, from, to))
  }

  const handleGenerate = () => {
    const result = autoScheduleGateway(activeGateway, order)
    if (result.unscheduled.length > 0) {
      setOrderByGateway((prev) => ({ ...prev }))
    }
  }

  const handleAddSlot = () => {
    const ev = events.find((e) => e.id === newEventId)
    if (!ev) return
    addScheduleSlot({
      eventId: ev.id,
      venueId: newVenueId || ev.venueId,
      day: newDay,
      startTime: newStart,
      endTime: newEnd,
      judgeIds: ev.assignedJudgeIds ?? [],
      status: 'scheduled',
      gateway: activeGateway,
    })
    setShowAdd(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Schedule &amp; Venue Drag-and-Drop</h1>
          <p className="text-xs opacity-70 mt-1">
            Schedule each gateway separately. Auto-scheduling keeps artists, judges and stages free of clashes, and
            follows the order you set below.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] text-[#090D1F] px-4 py-2 text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {showAdd ? 'Close form' : 'Add slot'}
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Gateways"
        className={cn(
          'flex w-full items-center gap-1 rounded-2xl border p-1 md:w-fit',
          light ? 'bg-[#F7F6F1] border-[#0D0D0D]/10' : 'bg-[#080F26] border-[#38BDF8]/15',
        )}
      >
        {GATEWAYS.map((gw) => {
          const selected = gw === activeGateway
          const scheduled = schedule.filter((s) => s.gateway === gw).length
          return (
            <button
              key={gw}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveGateway(gw)}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition-colors cursor-pointer md:flex-none md:px-4',
                selected
                  ? 'bg-[#38BDF8] text-[#090D1F]'
                  : light
                    ? 'text-[#0D0D0D]/70 hover:bg-[#0D0D0D]/5'
                    : 'text-[#F5F2EA]/70 hover:bg-white/5',
              )}
            >
              <span className="truncate">{gw.split('·')[0].trim()}</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                  selected ? 'bg-[#090D1F]/15' : 'border border-current/25',
                )}
              >
                {scheduled}
              </span>
            </button>
          )
        })}
      </div>

      {showAdd && (
        <div
          className={cn(
            'rounded-2xl border p-4 space-y-3',
            light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#0B1430] border-[#38BDF8]/18'
          )}
        >
          <p className="text-xs opacity-70">
            The slot is added to <span className="font-semibold">{activeGateway}</span>.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <label className="text-xs font-semibold block mb-1.5">Event</label>
              <select
                value={newEventId}
                onChange={(e) => setNewEventId(e.target.value)}
                className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id} className="text-black">
                    {ev.code} — {ev.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1.5">Day</label>
              <select
                value={newDay}
                onChange={(e) => setNewDay(Number(e.target.value) as 1 | 2 | 3 | 4)}
                className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              >
                {[1, 2, 3, 4].map((d) => (
                  <option key={d} value={d} className="text-black">Day {d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1.5">Venue</label>
              <select
                value={newVenueId}
                onChange={(e) => setNewVenueId(e.target.value)}
                className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id} className="text-black">{v.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-semibold block mb-1.5">Start</label>
                <input
                  type="time"
                  value={newStart}
                  onChange={(e) => setNewStart(e.target.value)}
                  className="w-full rounded-xl border border-current/20 bg-transparent px-2 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1.5">End</label>
                <input
                  type="time"
                  value={newEnd}
                  onChange={(e) => setNewEnd(e.target.value)}
                  className="w-full rounded-xl border border-current/20 bg-transparent px-2 py-2 text-sm"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleAddSlot}
              className="rounded-xl bg-[#38BDF8] text-[#090D1F] px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Add slot to {activeGateway.split('·')[0].trim()}
            </button>
          </div>
        </div>
      )}

      {gatewayPrograms.length === 0 ? (
        <div
          className={cn(
            'rounded-2xl border p-6 text-center space-y-3',
            light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#0B1430] border-[#38BDF8]/18'
          )}
        >
          <CalendarClock className="w-9 h-9 mx-auto opacity-60" />
          <p className="font-heading font-semibold">No programs for {activeGateway.split('·')[0].trim()} yet</p>
          <p className="text-xs opacity-70 max-w-xl mx-auto">
            A program shows up here once a college in this gateway registers an entry for it. Until then there is
            nothing to schedule for this gateway.
          </p>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="rounded-xl border border-current/25 px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            Add a slot manually
          </button>
        </div>
      ) : (
        <>
          <div
            className={cn(
              'rounded-2xl border p-4 space-y-3',
              light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#0B1430] border-[#38BDF8]/18'
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-heading text-sm font-bold">Customise the order</p>
                <p className="text-[11px] opacity-70 mt-0.5">
                  Move a program up or down to set what runs first. Auto-scheduling places them in this order and
                  never puts the same artist, judge or stage in two slots at once.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="rounded-xl bg-[#38BDF8] text-[#090D1F] px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {gatewaySlots.length > 0 ? 'Re-generate schedule' : 'Generate schedule'}
                </button>
                {gatewaySlots.length > 0 && (
                  <button
                    type="button"
                    onClick={() => clearGatewaySchedule(activeGateway)}
                    className="rounded-xl border border-current/25 px-3 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Clear this gateway
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              {order.map((eventId, idx) => {
                const ev = events.find((e) => e.id === eventId)
                const slot = gatewaySlots.find((s) => s.eventId === eventId)
                const artistCount = new Set(
                  registrations
                    .filter((r) => r.eventId === eventId && r.status !== 'rejected')
                    .filter((r) => {
                      const col = colleges.find((c) => c.id === r.collegeId)
                      return (r.gateway || col?.district || '') === activeGateway
                    })
                    .flatMap((r) => r.participantIds),
                ).size
                return (
                  <div
                    key={eventId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/15 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="w-6 shrink-0 text-center text-[11px] font-bold opacity-60">{idx + 1}</span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{ev?.title ?? eventId}</p>
                        <p className="text-[11px] opacity-65">
                          {ev?.code} • {artistCount} artist{artistCount === 1 ? '' : 's'}
                          {slot ? ` • Day ${slot.day} ${slot.startTime}–${slot.endTime}` : ' • not scheduled'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveProgram(eventId, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${ev?.title ?? eventId} up`}
                        className="rounded-lg border border-current/20 px-2 py-1 text-[11px] font-semibold disabled:opacity-30 cursor-pointer"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveProgram(eventId, 1)}
                        disabled={idx === order.length - 1}
                        aria-label={`Move ${ev?.title ?? eventId} down`}
                        className="rounded-lg border border-current/20 px-2 py-1 text-[11px] font-semibold disabled:opacity-30 cursor-pointer"
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {conflicts.length > 0 && (
            <div className="rounded-2xl border border-[#FF4D2E]/50 bg-[#FF4D2E]/15 p-4 space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#E5987B] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Conflict Alerts ({conflicts.length})
              </p>
              {conflicts.map((c, idx) => (
                <p key={idx} className="text-xs">{c.message}</p>
              ))}
            </div>
          )}

          {gatewaySlots.length === 0 ? (
            <div
              className={cn(
                'rounded-2xl border p-5 text-center space-y-2',
                light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#0B1430] border-[#38BDF8]/18'
              )}
            >
              <CalendarClock className="w-8 h-8 mx-auto opacity-60" />
              <p className="text-sm font-semibold">No slots for {activeGateway.split('·')[0].trim()} yet</p>
              <p className="text-xs opacity-70 max-w-lg mx-auto">
                {gatewayPrograms.length} program{gatewayPrograms.length === 1 ? '' : 's'} ready to schedule. Generate
                the schedule above, or add a single slot by hand.
              </p>
            </div>
          ) : (
            <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={orderedSlots.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-2.5">
                  {orderedSlots.map((slot) => (
                    <SortableSlotRow key={slot.id} slot={slot} light={light} />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </>
      )}

      {unassignedSlots.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide opacity-60">
            Slots not assigned to a gateway ({unassignedSlots.length})
          </p>
          {unassignedSlots.map((slot) => (
            <SortableSlotRow key={slot.id} slot={slot} light={light} />
          ))}
        </div>
      )}
    </div>
  )
}

export const AdminJudgesPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const judges = useFestStore((s) => s.judges)
  const addJudge = useFestStore((s) => s.addJudge)
  const updateJudge = useFestStore((s) => s.updateJudge)
  const deleteJudge = useFestStore((s) => s.deleteJudge)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const handleCreateJudge = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !email.trim()) {
      setFormError('Please enter Judge name and Email/Username.')
      return
    }
    if (!editingId && password.trim().length < 6) {
      setFormError('Password must be at least 6 characters.')
      return
    }
    if (editingId && password.trim() && password.trim().length < 6) {
      setFormError('Password must be at least 6 characters.')
      return
    }
    setFormError(null)
    if (editingId) {
      updateJudge(editingId, {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        ...(password.trim() ? { password: password.trim() } : {}),
      })
      setEditingId(null)
    } else {
      addJudge({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password: password.trim(),
      })
    }
    setName('')
    setEmail('')
    setPhone('')
    setPassword('')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Shield className="w-6 h-6 text-[#F4A629]" />
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#F4A629]">
            Manage Judges
          </h1>
        </div>
        <Link
          to="/admin"
          className="text-xs font-semibold text-slate-300 hover:text-white transition"
        >
          Back to Dashboard
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: + Add New Judge */}
        <div
          className={cn(
            'lg:col-span-4 rounded-2xl border p-5 sm:p-6 space-y-4',
            light ? 'bg-white border-slate-200' : 'bg-[#0B1430]/95 border-white/10'
          )}
        >
          <h2 className="font-heading text-base font-bold flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#F4A629]" />
            <span>{editingId ? 'Edit Judge' : 'Add New Judge'}</span>
          </h2>

          <form onSubmit={handleCreateJudge} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold opacity-85 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 opacity-70" />
                <span>Name</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Judge's name"
                className="w-full rounded-xl border border-current/15 bg-white/[0.04] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#F4A629]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold opacity-85 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 opacity-70" />
                <span>Email (Username)</span>
              </label>
              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="judge@example.com"
                className="w-full rounded-xl border border-current/15 bg-white/[0.04] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#F4A629]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold opacity-85 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 opacity-70" />
                <span>Phone Number</span>
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-current/15 bg-white/[0.04] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#F4A629]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold opacity-85 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 opacity-70" />
                <span>Password</span>
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-current/15 bg-white/[0.04] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#F4A629]"
              />
              <p className="text-[11px] opacity-60">Password must be at least 6 characters</p>
            </div>

            {formError && (
              <p className="text-xs text-[#FF6B4A] bg-[#E45231]/10 border border-[#E45231]/30 rounded-xl px-3 py-2">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#F4A629] hover:brightness-110 text-[#091229] font-extrabold text-xs py-3 flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Plus className="w-4 h-4" />
              <span>{editingId ? 'Save Judge' : 'Create Judge'}</span>
            </button>
          </form>
        </div>

        {/* Right: Judge List (N) */}
        <div
          className={cn(
            'lg:col-span-8 rounded-2xl border p-5 sm:p-6 space-y-4 overflow-x-auto',
            light ? 'bg-white border-slate-200' : 'bg-[#0B1430]/95 border-white/10'
          )}
        >
          <h2 className="font-heading text-base font-bold">Judge List ({judges.length})</h2>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-current/10 text-slate-400">
                <th className="py-2.5 pr-4 font-semibold">Name</th>
                <th className="py-2.5 pr-4 font-semibold">Email / Username</th>
                <th className="py-2.5 pr-4 font-semibold">Phone</th>
                <th className="py-2.5 pr-4 font-semibold">Created</th>
                <th className="py-2.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/10">
              {judges.map((j) => (
                <tr key={j.id} className="hover:bg-white/[0.02]">
                  <td className="py-3.5 pr-4 font-bold">
                    <div className="flex items-center gap-2">
                      <Shield className="w-3.5 h-3.5 text-[#F4A629] shrink-0" />
                      <span>{j.name}</span>
                    </div>
                  </td>
                  <td className="py-3.5 pr-4 text-slate-300">
                    {j.email || j.affiliation}
                  </td>
                  <td className="py-3.5 pr-4 text-slate-300">
                    {j.phone || '—'}
                  </td>
                  <td className="py-3.5 pr-4 text-slate-400">
                    {j.createdAt || 'Official Panel'}
                  </td>
                  <td className="py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(j.id)
                          setName(j.name)
                          setEmail(j.email || '')
                          setPhone(j.phone || '')
                          setPassword(j.password || '')
                        }}
                        className="rounded-lg border border-[#1D9FD8]/30 bg-[#1D9FD8]/10 hover:bg-[#1D9FD8]/20 p-1.5 text-[#38BDF8] cursor-pointer transition"
                        aria-label={`Edit ${j.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteJudge(j.id)}
                        className="rounded-lg border border-[#E45231]/30 bg-[#E45231]/10 hover:bg-[#E45231]/20 p-1.5 text-[#FF6B4A] cursor-pointer transition"
                        aria-label={`Delete ${j.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
