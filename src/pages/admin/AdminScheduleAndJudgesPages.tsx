import React, { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AlertTriangle, GripVertical, Lock, Mail, Pencil, Phone, Plus, Shield, Trash2, User } from 'lucide-react'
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
