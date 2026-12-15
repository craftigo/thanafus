import React, { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AlertTriangle, GripVertical } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import type { ScheduleSlot } from '@/types'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'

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
  const getScheduleConflicts = useFestStore((s) => s.getScheduleConflicts)
  const [orderedIds, setOrderedIds] = useState(() => schedule.map((s) => s.id))

  const conflicts = getScheduleConflicts()
  const orderedSlots = orderedIds
    .map((id) => schedule.find((s) => s.id === id))
    .filter(Boolean) as ScheduleSlot[]

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    setOrderedIds((items) => {
      const oldIdx = items.indexOf(String(active.id))
      const newIdx = items.indexOf(String(over.id))
      return arrayMove(items, oldIdx, newIdx)
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Schedule &amp; Venue Drag-and-Drop</h1>
        <p className="text-xs opacity-70 mt-1">Reorder slots or change day/venue/time to test local stage &amp; judge conflict detection.</p>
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

      <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={orderedIds} strategy={verticalListSortingStrategy}>
          <div className="space-y-2.5">
            {orderedSlots.map((slot) => (
              <SortableSlotRow key={slot.id} slot={slot} light={light} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  )
}

export const AdminJudgesPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const judges = useFestStore((s) => s.judges)
  const colleges = useFestStore((s) => s.colleges)

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-bold">Judge Directory &amp; Conflict-of-Interest</h1>
        <p className="text-xs opacity-70 mt-1">Monitor panel availability, assigned events, and institutional conflict flags.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {judges.map((j) => {
          const coiCol = colleges.find((c) => c.id === j.conflictCollegeId)
          return (
            <div
              key={j.id}
              className={cn(
                'rounded-2xl border p-5 space-y-2',
                light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#0B1430] border-[#38BDF8]/18'
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-[#38BDF8]">{j.specialty.replace('_', ' ')}</span>
                <StatusBadge label={j.available ? 'Available' : 'Unavailable'} variant={j.available ? 'green' : 'muted'} />
              </div>
              <h3 className="font-heading text-lg font-bold">{j.name}</h3>
              <p className="text-xs opacity-75">{j.affiliation}</p>
              <p className="text-xs opacity-70">{j.bio}</p>
              {coiCol && (
                <p className="text-xs text-[#E5987B] pt-1">
                  COI Restriction: Cannot judge {coiCol.shortName}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
