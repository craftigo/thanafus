import React, { useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AlertTriangle, CalendarClock, CheckCircle2, FileDown, GripVertical, Lock, Mail, Pencil, Phone, Plus, Shield, Trash2, User } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { adminSetJudgeCredential, adminSetJudgePassword } from '@/lib/supabaseAuth'
import type { ScheduleSlot } from '@/types'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Modal } from '@/components/ui/Modal'
import { buildSchedulePdf, downloadBlob, type PdfLine } from '@/utils/schedulePdf'
import { cn } from '@/utils/cn'

const GATEWAYS = ['Gateway 1 · Azhiyur', 'Gateway 2 · Athinhal', 'Gateway 3 · Alakkode']
const CATEGORY_ORDER = ['Senior', 'Junior', 'General'] as const

const toMins = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}
const fmtMins = (mins: number) =>
  `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`
/** How long a slot runs: its own duration when set, else its start/end span. */
const slotDuration = (slot: ScheduleSlot, fallback = 20) => {
  const own = slot.durationMinutes ?? toMins(slot.endTime) - toMins(slot.startTime)
  return own > 0 ? own : fallback
}
const formatDate = (date?: string) => {
  if (!date) return ''
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) return date
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${d} ${months[m - 1]} ${y}`
}


const SortableSlotRow: React.FC<{
  slot: ScheduleSlot
  light: boolean
  onEdit?: (slot: ScheduleSlot) => void
}> = ({ slot, light, onEdit }) => {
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
        light ? 'bg-white border-[#231F20]/12' : 'bg-[#17161B] border-[#389AC4]/18'
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <button type="button" {...attributes} {...listeners} className="p-1.5 opacity-60 hover:opacity-100 cursor-grab" aria-label="Drag schedule slot">
          <GripVertical className="w-4 h-4" />
        </button>
        <div>
          <p className="font-heading font-semibold text-sm">{ev?.title}</p>
          <p className="text-xs opacity-65">
            {ev?.code} • {slot.startTime}–{slot.endTime} • {slotDuration(slot, ev?.durationMinutes ?? 20)} min
            {slot.date ? ` • ${formatDate(slot.date)}` : ''}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select
          value={slot.day}
          onChange={(e) =>
            updateScheduleSlot(slot.id, { day: Number(e.target.value) as 1 | 2 | 3 | 4, lockedDate: true })
          }
          aria-label="Slot day"
          className="rounded-lg border border-current/20 bg-transparent px-2.5 py-1.5"
        >
          {[1, 2, 3, 4].map((d) => <option key={d} value={d} className="text-[#231F20]">Day {d}</option>)}
        </select>
        <select
          value={slot.venueId}
          onChange={(e) => updateScheduleSlot(slot.id, { venueId: e.target.value })}
          aria-label="Slot venue"
          className="rounded-lg border border-current/20 bg-transparent px-2.5 py-1.5"
        >
          {venues.map((v) => <option key={v.id} value={v.id} className="text-[#231F20]">{v.name}</option>)}
        </select>
        <input
          type="time"
          value={slot.startTime}
          onChange={(e) =>
            updateScheduleSlot(slot.id, {
              startTime: e.target.value,
              endTime: fmtMins(toMins(e.target.value) + slotDuration(slot, ev?.durationMinutes ?? 20)),
              lockedTime: true,
            })
          }
          aria-label="Start time"
          className="rounded-lg border border-current/20 bg-transparent px-2 py-1"
        />
        {slot.lockedDate && (
          <span
            className="inline-flex items-center gap-1 rounded-full border border-[#F5A21F]/50 bg-[#F5A21F]/15 px-2 py-0.5 text-[10px] font-bold text-[#2B388E]"
            title="Date locked: re-generating keeps this slot on its day"
          >
            <Lock className="w-3 h-3" /> Date locked
          </span>
        )}
        {slot.lockedTime && (
          <span
            className="inline-flex items-center gap-1 rounded-full border border-[#389AC4]/50 bg-[#389AC4]/15 px-2 py-0.5 text-[10px] font-bold text-[#2B388E]"
            title="Time locked: re-generating never moves this slot"
          >
            <Lock className="w-3 h-3" /> Time locked
          </span>
        )}
        <StatusBadge label={slot.status} variant={slot.status === 'ongoing' ? 'terracotta' : 'gold'} />
        {onEdit && (
          <button
            type="button"
            onClick={() => onEdit(slot)}
            aria-label={`Edit slot for ${ev?.title ?? slot.eventId}`}
            className="inline-flex items-center gap-1 rounded-lg bg-[#389AC4]/20 text-[#2B388E] px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" /> Edit
          </button>
        )}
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
  const judges = useFestStore((s) => s.judges)
  const addScheduleSlot = useFestStore((s) => s.addScheduleSlot)
  const autoScheduleGateway = useFestStore((s) => s.autoScheduleGateway)
  const clearGatewaySchedule = useFestStore((s) => s.clearGatewaySchedule)
  const updateScheduleSlot = useFestStore((s) => s.updateScheduleSlot)
  const deleteScheduleSlot = useFestStore((s) => s.deleteScheduleSlot)

  // 'all' shows every gateway's schedule together; the three gateway tabs each
  // work on their own schedule.
  const [activeTab, setActiveTab] = useState<string>('all')
  const isAll = activeTab === 'all'
  const [slotOrder, setSlotOrder] = useState<string[]>([])
  const [orderByGateway, setOrderByGateway] = useState<Record<string, string[]>>({})
  const [showAdd, setShowAdd] = useState(false)
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null)
  const [editDay, setEditDay] = useState<1 | 2 | 3 | 4>(1)
  const [editVenueId, setEditVenueId] = useState('')
  const [editStart, setEditStart] = useState('09:00')
  const [editDuration, setEditDuration] = useState(30)
  const [editDate, setEditDate] = useState('')
  const [editLockDate, setEditLockDate] = useState(false)
  const [editLockTime, setEditLockTime] = useState(false)
  const [editStatus, setEditStatus] = useState<ScheduleSlot['status']>('scheduled')
  const [editJudgeIds, setEditJudgeIds] = useState<string[]>([])
  const [newEventId, setNewEventId] = useState(events[0]?.id ?? '')
  const [newDay, setNewDay] = useState<1 | 2 | 3 | 4>(1)
  const [newVenueId, setNewVenueId] = useState(venues[0]?.id ?? '')
  const [newStart, setNewStart] = useState('09:00')
  const [newDuration, setNewDuration] = useState(30)
  const [newDate, setNewDate] = useState('')
  const [lastResult, setLastResult] = useState<
    Record<
      string,
      {
        created: number
        kept: number
        unscheduled: string[]
        avoided: { eventTitle: string; artists: string[]; placedAt: string }[]
      }
    >
  >({})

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

  const gatewayPrograms = isAll ? [] : programsByGateway[activeTab] ?? []
  const savedOrder = orderByGateway[activeTab] ?? []
  const order = [
    ...savedOrder.filter((id) => gatewayPrograms.includes(id)),
    ...gatewayPrograms.filter((id) => !savedOrder.includes(id)),
  ]

  const gatewaySlots = isAll ? [] : schedule.filter((s) => s.gateway === activeTab)
  const orderedSlots = [
    ...slotOrder.map((id) => gatewaySlots.find((s) => s.id === id)).filter(Boolean),
    ...gatewaySlots.filter((s) => !slotOrder.includes(s.id)),
  ] as ScheduleSlot[]
  const gatewaySlotIds = new Set(gatewaySlots.map((s) => s.id))
  const conflicts = getScheduleConflicts().filter((c) => (isAll ? true : gatewaySlotIds.has(c.slotId)))
  const unassignedSlots = schedule.filter((s) => !s.gateway)

  const categoryOfEvent = (eventId: string): 'Senior' | 'Junior' | 'General' => {
    const cats = events.find((e) => e.id === eventId)?.ageCategories ?? []
    const hasSenior = cats.includes('senior')
    const hasJunior = cats.includes('junior')
    if (hasSenior && !hasJunior) return 'Senior'
    if (hasJunior && !hasSenior) return 'Junior'
    return 'General'
  }

  const sortByTime = (list: ScheduleSlot[]) =>
    [...list].sort((a, b) => a.day - b.day || a.startTime.localeCompare(b.startTime))

  const moveProgram = (eventId: string, direction: -1 | 1) => {
    setOrderByGateway((prev) => {
      const current = [...(prev[activeTab] ?? gatewayPrograms)]
      const from = current.indexOf(eventId)
      const to = from + direction
      if (from < 0 || to < 0 || to >= current.length) return prev
      const next = [...current]
      ;[next[from], next[to]] = [next[to], next[from]]
      return { ...prev, [activeTab]: next }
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
    if (isAll) return
    const result = autoScheduleGateway(activeTab, order)
    setLastResult((prev) => ({ ...prev, [activeTab]: result }))
  }

  const openSlotEditor = (slot: ScheduleSlot) => {
    setEditingSlotId(slot.id)
    setEditDay(slot.day)
    setEditVenueId(slot.venueId)
    setEditStart(slot.startTime)
    setEditDuration(slotDuration(slot, events.find((e) => e.id === slot.eventId)?.durationMinutes ?? 20))
    setEditDate(slot.date ?? '')
    setEditLockDate(Boolean(slot.lockedDate))
    setEditLockTime(Boolean(slot.lockedTime))
    setEditStatus(slot.status)
    setEditJudgeIds(slot.judgeIds ?? [])
  }

  const closeSlotEditor = () => setEditingSlotId(null)

  const saveSlotEditor = () => {
    if (!editingSlotId) return
    const duration = Math.max(Number(editDuration) || 0, 5)
    updateScheduleSlot(editingSlotId, {
      day: editDay,
      venueId: editVenueId,
      date: editDate || undefined,
      startTime: editStart,
      endTime: fmtMins(toMins(editStart) + duration),
      durationMinutes: duration,
      lockedDate: editLockDate,
      lockedTime: editLockTime,
      status: editStatus,
      judgeIds: editJudgeIds,
    })
    closeSlotEditor()
  }

  const handleAddSlot = () => {
    const ev = events.find((e) => e.id === newEventId)
    if (!ev) return
    const duration = Math.max(Number(newDuration) || 0, 5)
    addScheduleSlot({
      eventId: ev.id,
      venueId: newVenueId || ev.venueId,
      day: newDay,
      date: newDate || undefined,
      startTime: newStart,
      endTime: fmtMins(toMins(newStart) + duration),
      durationMinutes: duration,
      // A slot added by hand is the admin's own work: keep it through re-generates.
      lockedDate: true,
      lockedTime: true,
      judgeIds: ev.assignedJudgeIds ?? [],
      status: 'scheduled',
      gateway: isAll ? GATEWAYS[0] : activeTab,
    })
    setShowAdd(false)
  }

  const slotPdfLines = (slot: ScheduleSlot) => {
    const ev = events.find((e) => e.id === slot.eventId)
    const venue = venues.find((v) => v.id === slot.venueId)
    const artistCount = new Set(
      registrations.filter((r) => r.eventId === slot.eventId && r.status !== 'rejected').flatMap((r) => r.participantIds),
    ).size
    const dateLabel = slot.date ? ` · ${formatDate(slot.date)}` : ''
    const lockLabel = slot.lockedTime ? ' · time locked' : slot.lockedDate ? ' · date locked' : ''
    return [
      `${slot.startTime}-${slot.endTime}  ${ev?.code ?? ''} ${ev?.title ?? slot.eventId}`,
      `    ${venue?.name ?? slot.venueId} · ${slotDuration(slot, ev?.durationMinutes ?? 20)} min · ${artistCount} artist${
        artistCount === 1 ? '' : 's'
      } · ${slot.status}${dateLabel}${lockLabel}`,
    ]
  }

  const exportPdf = () => {
    const lines: PdfLine[] = [
      { text: 'THANAFUS 7.0 — Inter-College Art Fest 2026-27', size: 15, bold: true },
      {
        text: isAll ? 'Full schedule — all gateways' : `Schedule — ${activeTab}`,
        size: 12,
        bold: true,
        gap: 4,
      },
      { text: `Generated ${new Date().toLocaleString()}`, size: 9, gap: 2 },
    ]

    if (isAll) {
      if (schedule.length === 0) {
        lines.push({ text: 'No slots scheduled yet.', size: 11, gap: 16 })
      }
      CATEGORY_ORDER.forEach((category) => {
        const inCategory = schedule.filter((s) => categoryOfEvent(s.eventId) === category)
        if (inCategory.length === 0) return
        lines.push({ text: category.toUpperCase(), size: 13, bold: true, gap: 18 })
        GATEWAYS.forEach((gw) => {
          const inGateway = sortByTime(inCategory.filter((s) => s.gateway === gw))
          if (inGateway.length === 0) return
          lines.push({ text: gw, size: 11, bold: true, gap: 8 })
          let currentDay = 0
          inGateway.forEach((slot) => {
            if (slot.day !== currentDay) {
              currentDay = slot.day
              lines.push({ text: `Day ${slot.day}`, size: 10, bold: true, gap: 6 })
            }
            slotPdfLines(slot).forEach((text) => lines.push({ text }))
          })
        })
        const loose = sortByTime(inCategory.filter((s) => !s.gateway))
        if (loose.length > 0) {
          lines.push({ text: 'Not assigned to a gateway', size: 11, bold: true, gap: 8 })
          loose.forEach((slot) => slotPdfLines(slot).forEach((text) => lines.push({ text })))
        }
      })
    } else {
      const days = Array.from(new Set(gatewaySlots.map((s) => s.day))).sort((a, b) => a - b)
      if (days.length === 0) {
        lines.push({ text: 'No slots scheduled for this gateway yet.', size: 11, gap: 16 })
      }
      days.forEach((day) => {
        lines.push({ text: `Day ${day}`, size: 12, bold: true, gap: 16 })
        gatewaySlots
          .filter((s) => s.day === day)
          .sort((a, b) => a.startTime.localeCompare(b.startTime))
          .forEach((slot) => slotPdfLines(slot).forEach((text) => lines.push({ text })))
      })
    }

    const blob = buildSchedulePdf(lines)
    const slug = isAll ? 'all-gateways' : activeTab.split('·')[0].trim().replace(/\s+/g, '-').toLowerCase()
    downloadBlob(blob, `thanafus-schedule-${slug}.pdf`)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Schedule &amp; Venue Drag-and-Drop</h1>
          <p className="text-xs opacity-70 mt-1">
            Schedule each gateway separately, or open All to see every gateway together. Auto-scheduling keeps
            artists, judges and stages free of clashes, and follows the order you set. Set a slot by hand and lock
            its date or time: re-generating keeps it and works the rest of the day around it.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportPdf}
            className="inline-flex items-center gap-2 rounded-xl border border-current/25 px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-4 h-4" /> {isAll ? 'Export all (PDF)' : 'Export PDF'}
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#389AC4] text-[#231F20] px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> {showAdd ? 'Close form' : 'Add slot'}
          </button>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Gateways"
        className={cn(
          'flex w-full items-center gap-1 rounded-2xl border p-1 md:w-fit',
          light ? 'bg-[#FFFFFF] border-[#231F20]/10' : 'bg-[#080F26] border-[#389AC4]/15',
        )}
      >
        {[{ key: 'all', label: 'All', count: schedule.length }, ...GATEWAYS.map((gw) => ({
          key: gw,
          label: gw.split('·')[0].trim(),
          count: schedule.filter((s) => s.gateway === gw).length,
        }))].map((tab) => {
          const selected = tab.key === activeTab
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition-colors cursor-pointer md:flex-none md:px-4',
                selected
                  ? 'bg-[#389AC4] text-[#231F20]'
                  : light
                    ? 'text-[#231F20]/70 hover:bg-[#231F20]/5'
                    : 'text-[#F5F2EA]/70 hover:bg-white/5',
              )}
            >
              <span className="truncate">{tab.label}</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                  selected ? 'bg-[#231F20]/15' : 'border border-current/25',
                )}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>

      {showAdd && (
        <div
          className={cn(
            'rounded-2xl border p-4 space-y-3',
            light ? 'bg-white border-[#231F20]/12' : 'bg-[#17161B] border-[#389AC4]/18'
          )}
        >
          <p className="text-xs opacity-70">
            The slot is added to <span className="font-semibold">{isAll ? GATEWAYS[0] : activeTab}</span>.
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
                  <option key={ev.id} value={ev.id} className="text-[#231F20]">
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
                  <option key={d} value={d} className="text-[#231F20]">Day {d}</option>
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
                  <option key={v.id} value={v.id} className="text-[#231F20]">{v.name}</option>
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
                <label className="text-xs font-semibold block mb-1.5">Runs (min)</label>
                <input
                  type="number"
                  min={5}
                  step={5}
                  value={newDuration}
                  onChange={(e) => setNewDuration(Number(e.target.value))}
                  className="w-full rounded-xl border border-current/20 bg-transparent px-2 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1.5">Date (optional)</label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleAddSlot}
              className="rounded-xl bg-[#389AC4] text-[#231F20] px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Add slot
            </button>
          </div>
        </div>
      )}

      {isAll ? (
        <>
          {conflicts.length > 0 && (
            <div className="rounded-2xl border border-[#EF4E26]/50 bg-[#EF4E26]/15 p-4 space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#C13C1B] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Conflict Alerts ({conflicts.length})
              </p>
              {conflicts.map((c, idx) => (
                <p key={idx} className="text-xs">{c.message}</p>
              ))}
            </div>
          )}

          {schedule.length === 0 ? (
            <div
              className={cn(
                'rounded-2xl border p-6 text-center space-y-3',
                light ? 'bg-white border-[#231F20]/12' : 'bg-[#17161B] border-[#389AC4]/18'
              )}
            >
              <CalendarClock className="w-9 h-9 mx-auto opacity-60" />
              <p className="font-heading font-semibold">No slots scheduled yet</p>
              <p className="text-xs opacity-70 max-w-xl mx-auto">
                Open a gateway tab to set the running order and generate its schedule. Everything scheduled in any
                gateway then shows up here, together.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {CATEGORY_ORDER.map((category) => {
                const inCategory = schedule.filter((s) => categoryOfEvent(s.eventId) === category)
                if (inCategory.length === 0) return null
                return (
                  <div key={category} className="space-y-3">
                    <div className="flex items-center gap-2">
                      <h2 className="font-heading text-sm font-bold uppercase tracking-wide">{category}</h2>
                      <span className="rounded-full border border-current/20 px-2 py-0.5 text-[11px] font-semibold">
                        {inCategory.length}
                      </span>
                    </div>
                    {GATEWAYS.map((gw) => {
                      const inGateway = sortByTime(inCategory.filter((s) => s.gateway === gw))
                      if (inGateway.length === 0) return null
                      return (
                        <div key={gw} className="space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wide opacity-60">{gw}</p>
                          {inGateway.map((slot) => (
                            <SortableSlotRow key={slot.id} slot={slot} light={light} onEdit={openSlotEditor} />
                          ))}
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          )}
        </>
      ) : gatewayPrograms.length === 0 ? (
        <div
          className={cn(
            'rounded-2xl border p-6 text-center space-y-3',
            light ? 'bg-white border-[#231F20]/12' : 'bg-[#17161B] border-[#389AC4]/18'
          )}
        >
          <CalendarClock className="w-9 h-9 mx-auto opacity-60" />
          <p className="font-heading font-semibold">No programs for {activeTab.split('·')[0].trim()} yet</p>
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
              light ? 'bg-white border-[#231F20]/12' : 'bg-[#17161B] border-[#389AC4]/18'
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
                  className="rounded-xl bg-[#389AC4] text-[#231F20] px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {gatewaySlots.length > 0 ? 'Re-generate schedule' : 'Generate schedule'}
                </button>
                {gatewaySlots.length > 0 && (
                  <button
                    type="button"
                    onClick={() => clearGatewaySchedule(activeTab)}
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
                      return (r.gateway || col?.district || '') === activeTab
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
            <div className="rounded-2xl border border-[#EF4E26]/50 bg-[#EF4E26]/15 p-4 space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#C13C1B] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Conflict Alerts ({conflicts.length})
              </p>
              {conflicts.map((c, idx) => (
                <p key={idx} className="text-xs">{c.message}</p>
              ))}
            </div>
          )}

          {(lastResult[activeTab]?.kept ?? 0) > 0 && (
            <div className="rounded-2xl border border-[#F5A21F]/40 bg-[#F5A21F]/10 p-4 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#2B388E] flex items-center gap-2">
                <Lock className="w-4 h-4" /> {lastResult[activeTab].kept} locked slot
                {lastResult[activeTab].kept === 1 ? '' : 's'} kept
              </p>
              <p className="text-xs">
                Those slots stayed exactly where you put them; the rest of the day was scheduled around them.
              </p>
            </div>
          )}

          {(lastResult[activeTab]?.avoided.length ?? 0) > 0 && (
            <div className="rounded-2xl border border-[#2B388E]/40 bg-[#2B388E]/10 p-4 space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#2B388E] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Student clashes avoided ({lastResult[activeTab].avoided.length})
              </p>
              {lastResult[activeTab].avoided.map((item, idx) => (
                <p key={idx} className="text-xs">
                  <span className="font-semibold">{item.eventTitle}</span> was moved to {item.placedAt} so{' '}
                  {item.artists.join(', ')} {item.artists.length === 1 ? 'is' : 'are'} not in two places at once.
                </p>
              ))}
            </div>
          )}

          {gatewaySlots.length === 0 ? (
            <div
              className={cn(
                'rounded-2xl border p-5 text-center space-y-2',
                light ? 'bg-white border-[#231F20]/12' : 'bg-[#17161B] border-[#389AC4]/18'
              )}
            >
              <CalendarClock className="w-8 h-8 mx-auto opacity-60" />
              <p className="text-sm font-semibold">No slots for {activeTab.split('·')[0].trim()} yet</p>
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
                    <SortableSlotRow key={slot.id} slot={slot} light={light} onEdit={openSlotEditor} />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </>
      )}

      <Modal
        open={Boolean(editingSlotId)}
        onClose={closeSlotEditor}
        title="Edit scheduled slot"
        subtitle={isAll ? 'All gateways' : activeTab}
        light={light}
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold block mb-1.5">Day</label>
              <select
                value={editDay}
                onChange={(e) => setEditDay(Number(e.target.value) as 1 | 2 | 3 | 4)}
                className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              >
                {[1, 2, 3, 4].map((d) => (
                  <option key={d} value={d} className="text-[#231F20]">Day {d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1.5">Venue</label>
              <select
                value={editVenueId}
                onChange={(e) => setEditVenueId(e.target.value)}
                className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id} className="text-[#231F20]">{v.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1.5">Date (optional)</label>
              <input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                aria-label="Slot date"
                className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1.5">Runs (minutes)</label>
              <input
                type="number"
                min={5}
                step={5}
                value={editDuration}
                onChange={(e) => setEditDuration(Number(e.target.value))}
                aria-label="Slot duration in minutes"
                className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1.5">Start time</label>
              <input
                type="time"
                value={editStart}
                onChange={(e) => setEditStart(e.target.value)}
                className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1.5">End time</label>
              <p className="rounded-xl border border-current/10 bg-current/5 px-3 py-2 text-sm">
                {fmtMins(toMins(editStart) + Math.max(Number(editDuration) || 0, 5))}
                <span className="text-[11px] opacity-60"> (start + {Math.max(Number(editDuration) || 0, 5)} min)</span>
              </p>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1.5">Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as ScheduleSlot['status'])}
                className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              >
                {(['scheduled', 'ongoing', 'completed', 'delayed'] as const).map((st) => (
                  <option key={st} value={st} className="text-[#231F20]">{st}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1.5">Fix this slot against re-generating</label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEditLockDate((v) => !v)}
                aria-pressed={editLockDate}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer',
                  editLockDate ? 'border-[#F5A21F] bg-[#F5A21F]/20 text-[#2B388E]' : 'border-current/20',
                )}
              >
                <Lock className="w-3.5 h-3.5" /> Lock date (Day {editDay})
              </button>
              <button
                type="button"
                onClick={() => setEditLockTime((v) => !v)}
                aria-pressed={editLockTime}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer',
                  editLockTime ? 'border-[#389AC4] bg-[#389AC4]/20 text-[#2B388E]' : 'border-current/20',
                )}
              >
                <Lock className="w-3.5 h-3.5" /> Lock time ({editStart})
              </button>
            </div>
            <p className="text-[11px] opacity-65 mt-1.5">
              A locked slot is never moved by Generate or Re-generate: the auto-scheduler keeps it and builds the rest
              of the day around it.
            </p>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1.5">Judges on this slot</label>
            <div className="flex flex-wrap gap-2">
              {judges.map((jg) => {
                const on = editJudgeIds.includes(jg.id)
                return (
                  <button
                    key={jg.id}
                    type="button"
                    onClick={() =>
                      setEditJudgeIds((prev) => (on ? prev.filter((id) => id !== jg.id) : [...prev, jg.id]))
                    }
                    className={cn(
                      'rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer',
                      on ? 'border-[#389AC4] bg-[#389AC4]/20 text-[#2B388E]' : 'border-current/20',
                    )}
                  >
                    {jg.name}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                if (editingSlotId) deleteScheduleSlot(editingSlotId)
                closeSlotEditor()
              }}
              className="rounded-xl bg-[#EF4E26]/20 text-[#C13C1B] px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Remove slot
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeSlotEditor}
                className="rounded-xl border border-current/20 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveSlotEditor}
                className="rounded-xl bg-[#389AC4] text-[#231F20] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Save slot
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {unassignedSlots.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide opacity-60">
            Slots not assigned to a gateway ({unassignedSlots.length})
          </p>
          {unassignedSlots.map((slot) => (
            <SortableSlotRow key={slot.id} slot={slot} light={light} onEdit={openSlotEditor} />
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
  const showToast = useFestStore((s) => s.showToast)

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
      })
      // Judge passwords live in the database, not in the store.
      if (password.trim()) {
        void adminSetJudgePassword(editingId, password.trim())
      }
      setEditingId(null)
    } else {
      const created = addJudge({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password: password.trim(),
      })
      // A judge signs in with the database credential, not the local list, so the
      // account is only real once these two calls succeed.
      void (async () => {
        const stored = await adminSetJudgeCredential(created.id, created.email ?? '', password.trim())
        const authSet = await adminSetJudgePassword(created.id, password.trim())
        if (!stored || !authSet) {
          showToast(
            'Judge added, but the database has no login user for this judge yet. Create one in Supabase Auth, then set the password again.',
          )
        } else {
          showToast('Judge can sign in with that email and password')
        }
      })()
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
          <Shield className="w-6 h-6 text-[#2B388E]" />
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#2B388E]">
            Manage Judges
          </h1>
        </div>
        <Link
          to="/admin"
          className="text-xs font-semibold text-[#4A4A52] hover:text-white transition"
        >
          Back to Dashboard
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: + Add New Judge */}
        <div
          className={cn(
            'lg:col-span-4 rounded-2xl border p-5 sm:p-6 space-y-4',
            light ? 'bg-white border-[#DCDEE7]' : 'bg-[#17161B]/95 border-white/10'
          )}
        >
          <h2 className="font-heading text-base font-bold flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#2B388E]" />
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
                className="w-full rounded-xl border border-current/15 bg-white/[0.04] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#F5A21F]"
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
                className="w-full rounded-xl border border-current/15 bg-white/[0.04] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#F5A21F]"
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
                className="w-full rounded-xl border border-current/15 bg-white/[0.04] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#F5A21F]"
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
                className="w-full rounded-xl border border-current/15 bg-white/[0.04] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#F5A21F]"
              />
              <p className="text-[11px] opacity-60">Password must be at least 6 characters</p>
            </div>

            {formError && (
              <p className="text-xs text-[#C13C1B] bg-[#EF4E26]/10 border border-[#EF4E26]/30 rounded-xl px-3 py-2">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#F5A21F] hover:brightness-110 text-[#231F20] font-extrabold text-xs py-3 flex items-center justify-center gap-2 cursor-pointer transition"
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
            light ? 'bg-white border-[#DCDEE7]' : 'bg-[#17161B]/95 border-white/10'
          )}
        >
          <h2 className="font-heading text-base font-bold">Judge List ({judges.length})</h2>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-current/10 text-[#5C5B63]">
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
                      <Shield className="w-3.5 h-3.5 text-[#2B388E] shrink-0" />
                      <span>{j.name}</span>
                    </div>
                  </td>
                  <td className="py-3.5 pr-4 text-[#4A4A52]">
                    {j.email || j.affiliation}
                  </td>
                  <td className="py-3.5 pr-4 text-[#4A4A52]">
                    {j.phone || '—'}
                  </td>
                  <td className="py-3.5 pr-4 text-[#5C5B63]">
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
                        className="rounded-lg border border-[#2B388E]/30 bg-[#2B388E]/10 hover:bg-[#2B388E]/20 p-1.5 text-[#2B388E] cursor-pointer transition"
                        aria-label={`Edit ${j.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteJudge(j.id)}
                        className="rounded-lg border border-[#EF4E26]/30 bg-[#EF4E26]/10 hover:bg-[#EF4E26]/20 p-1.5 text-[#C13C1B] cursor-pointer transition"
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
