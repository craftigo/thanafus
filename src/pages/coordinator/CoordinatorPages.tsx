import React, { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight, CheckCircle2, QrCode, Users } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'

export const CoordinatorDashboardPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const tasks = useFestStore((s) => s.tasks)
  const committees = useFestStore((s) => s.committees)
  const participants = useFestStore((s) => s.participants)

  const checkedInCount = participants.filter((p) => p.checkedIn).length
  const card = cn('rounded-3xl p-5', light ? 'tf-card-light' : 'tf-card-dark')
  const mutedText = light ? 'text-[#6B6A73]' : 'text-[#5C5B63]'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Operations</h1>
        <p className={cn('text-xs mt-0.5', mutedText)}>THANAFUS 7.0 • Ground operations &amp; stage duties</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Active Tasks', val: tasks.length, to: '/coordinator/tasks' },
          { label: 'Checked-In Artists', val: `${checkedInCount}/${participants.length}`, to: '/coordinator/checkin' },
          { label: 'Committees', val: committees.length, to: '/coordinator/stages' },
        ].map((kpi, idx) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            whileHover={{ y: -2 }}
            className={card}
          >
            <div className="flex items-center justify-between">
              <span className={cn('text-xs font-medium', mutedText)}>{kpi.label}</span>
              <Link
                to={kpi.to}
                className={cn(
                  'w-7 h-7 rounded-lg border flex items-center justify-center transition',
                  light ? 'border-[#DCDEE7] text-[#6B6A73] hover:bg-[#F2F4F9]' : 'border-white/[0.08] text-[#5C5B63] hover:bg-white/[0.06]'
                )}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <p className="font-display text-3xl font-semibold tabular-nums mt-3">{kpi.val}</p>
          </motion.div>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {committees.map((c) => (
          <div key={c.id} className={card}>
            <Users className="w-4 h-4 text-[#2B388E] mb-2" />
            <p className="font-heading font-semibold text-sm">{c.name}</p>
            <p className={cn('text-xs mt-1', mutedText)}>{c.leadName} • {c.shift}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export const CoordinatorKanbanPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const tasks = useFestStore((s) => s.tasks)
  const moveTask = useFestStore((s) => s.moveTask)
  const addTask = useFestStore((s) => s.addTask)
  const [newTitle, setNewTitle] = useState('')

  const columns: Array<{ id: 'todo' | 'in_progress' | 'done'; label: string }> = [
    { id: 'todo', label: 'To Do' },
    { id: 'in_progress', label: 'In Progress' },
    { id: 'done', label: 'Done' },
  ]

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    addTask({ title: newTitle, committeeId: 'com-1', assignee: 'Stage Volunteer', priority: 'medium', status: 'todo', deadline: 'Today 18:00' })
    setNewTitle('')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-bold">Kanban Task Board</h1>
        <form onSubmit={handleAdd} className="flex gap-2">
          <input type="text" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="New task..." className="rounded-xl border border-current/20 bg-transparent px-3 py-1.5 text-xs" />
          <button type="submit" className="rounded-xl bg-[#389AC4] text-[#231F20] px-3 py-1.5 text-xs font-semibold cursor-pointer">Add</button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {columns.map((col) => (
          <div key={col.id} className={cn('rounded-2xl border p-4 space-y-3', light ? 'bg-white border-[#231F20]/12' : 'bg-[#17161B] border-[#389AC4]/18')}>
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-sm uppercase tracking-wider text-[#2B388E]">{col.label}</h2>
              <span className="text-xs opacity-65">{tasks.filter((t) => t.status === col.id).length}</span>
            </div>
            <div className="space-y-2.5">
              {tasks
                .filter((t) => t.status === col.id)
                .map((t) => (
                  <div key={t.id} className="rounded-xl border border-current/15 p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <StatusBadge label={t.priority} variant={t.priority === 'urgent' ? 'danger' : 'gold'} />
                      <span className="opacity-60">{t.deadline}</span>
                    </div>
                    <p className="font-semibold text-sm">{t.title}</p>
                    <p className="opacity-70">{t.assignee}</p>
                    <div className="flex gap-1.5 pt-1">
                      {col.id !== 'todo' && (
                        <button type="button" onClick={() => moveTask(t.id, 'todo')} className="rounded border border-current/20 px-2 py-0.5 text-[11px] cursor-pointer">To Do</button>
                      )}
                      {col.id !== 'in_progress' && (
                        <button type="button" onClick={() => moveTask(t.id, 'in_progress')} className="rounded border border-current/20 px-2 py-0.5 text-[11px] cursor-pointer">In Progress</button>
                      )}
                      {col.id !== 'done' && (
                        <button type="button" onClick={() => moveTask(t.id, 'done')} className="rounded border border-current/20 px-2 py-0.5 text-[11px] cursor-pointer">Done</button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export const CoordinatorCheckInPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const participants = useFestStore((s) => s.participants)
  const toggleCheckIn = useFestStore((s) => s.toggleCheckIn)
  const [chestInput, setChestInput] = useState('TH-130')
  const [lastScanned, setLastScanned] = useState<string | null>(null)

  const handleSimulateScan = (e: React.FormEvent) => {
    e.preventDefault()
    const res = toggleCheckIn(chestInput)
    setLastScanned(res ? `${res.fullName} (${res.chestNumber}) — ${res.checkedIn ? 'CHECKED IN' : 'CLEARED'}` : 'Chest number not found in demo dataset')
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <StatusBadge label="Simulated QR Mode — Local Demo Data" variant="gold" />
        <h1 className="font-heading text-2xl font-bold mt-2">Participant QR Check-In Scanner</h1>
      </div>
      <form onSubmit={handleSimulateScan} className={cn('rounded-2xl border p-6 space-y-4', light ? 'bg-white border-[#231F20]/12' : 'bg-[#17161B] border-[#389AC4]/18')}>
        <div className="rounded-2xl border border-dashed border-[#389AC4]/40 p-8 text-center space-y-2">
          <QrCode className="w-10 h-10 text-[#2B388E] mx-auto" />
          <p className="text-sm font-medium">Simulated Camera Viewfinder</p>
          <p className="text-xs opacity-65">Enter a demo chest number (TH-101 to TH-160) to simulate scanning.</p>
        </div>
        <div className="flex gap-2">
          <input type="text" value={chestInput} onChange={(e) => setChestInput(e.target.value)} className="flex-1 rounded-xl border border-current/20 bg-transparent px-4 py-2.5 text-sm font-mono" />
          <button type="submit" className="rounded-xl bg-[#389AC4] text-[#231F20] px-5 py-2.5 text-xs font-semibold cursor-pointer">Simulate Scan</button>
        </div>
        {lastScanned && (
          <div className="rounded-xl bg-[#2B388E]/15 border border-[#2B388E]/30 p-3 text-xs flex items-center gap-2 text-[#2B388E]">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {lastScanned}
          </div>
        )}
      </form>
      <div className="space-y-2">
        <h2 className="font-heading font-semibold text-sm">Recent Roster Check-In Status</h2>
        {participants.slice(0, 6).map((p) => (
          <div key={p.id} className={cn('rounded-xl border p-3 flex items-center justify-between text-xs', light ? 'bg-white border-[#231F20]/12' : 'bg-[#17161B] border-[#389AC4]/18')}>
            <span><strong>{p.chestNumber}</strong> — {p.fullName}</span>
            <StatusBadge label={p.checkedIn ? 'Checked In' : 'Pending'} variant={p.checkedIn ? 'green' : 'muted'} />
          </div>
        ))}
      </div>
    </div>
  )
}

export const CoordinatorStagesPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const schedule = useFestStore((s) => s.schedule)
  const events = useFestStore((s) => s.events)
  const venues = useFestStore((s) => s.venues)
  const incidents = useFestStore((s) => s.incidents)
  const updateStageCall = useFestStore((s) => s.updateStageCall)
  const addIncident = useFestStore((s) => s.addIncident)
  const resolveIncident = useFestStore((s) => s.resolveIncident)

  const [callSlotId, setCallSlotId] = useState(schedule[0]?.id ?? 'sch-1')
  const [callMsg, setCallMsg] = useState('')
  const [incTitle, setIncTitle] = useState('')
  const [incVenue, setIncVenue] = useState(venues[0]?.name ?? 'Main Stage')

  return (
    <div className="space-y-8">
      <h1 className="font-heading text-2xl font-bold">Stage Duty Roster, Calls &amp; Incident Reporting</h1>

      <div className={cn('rounded-2xl border p-5 space-y-3', light ? 'bg-white border-[#231F20]' : 'bg-[#17161B] border-[#2E2E2B]')}>
        <h2 className="font-heading font-semibold text-sm">Broadcast Live Stage Call</h2>
        <div className="flex flex-wrap gap-2">
          <select value={callSlotId} onChange={(e) => setCallSlotId(e.target.value)} className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs">
            {schedule.slice(0, 8).map((s) => {
              const ev = events.find((e) => e.id === s.eventId)
              return <option key={s.id} value={s.id} className="text-[#231F20]">{ev?.code} — {ev?.title}</option>
            })}
          </select>
          <input type="text" value={callMsg} onChange={(e) => setCallMsg(e.target.value)} placeholder="e.g. Final Call: Teams Q11-Q14 report to Green Room..." className="flex-1 min-w-[200px] rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs" />
          <button
            type="button"
            onClick={() => {
              if (!callMsg.trim()) return
              updateStageCall(callSlotId, callMsg)
              setCallMsg('')
            }}
            className="rounded-xl bg-[#389AC4] text-[#231F20] px-4 py-2 text-xs font-bold cursor-pointer"
          >
            Update Stage Call
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {schedule.slice(0, 6).map((s) => {
          const ev = events.find((e) => e.id === s.eventId)
          const ven = venues.find((v) => v.id === s.venueId)
          return (
            <div key={s.id} className={cn('rounded-2xl border p-4 flex justify-between items-center', light ? 'bg-white border-[#231F20]' : 'bg-[#17161B] border-[#2E2E2B]')}>
              <div>
                <p className="font-semibold text-sm">{ev?.title}</p>
                <p className="text-xs opacity-70">Day {s.day} • {s.startTime}–{s.endTime} • {ven?.name}</p>
                {s.stageCallMessage && <p className="text-xs text-[#C13C1B] mt-1">Call: {s.stageCallMessage}</p>}
              </div>
              <StatusBadge label={s.status} variant={s.status === 'ongoing' ? 'terracotta' : 'gold'} />
            </div>
          )
        })}
      </div>

      <div className={cn('rounded-2xl border p-5 space-y-4', light ? 'bg-white border-[#231F20]' : 'bg-[#17161B] border-[#2E2E2B]')}>
        <h2 className="font-heading font-semibold text-sm">Stage Incident Reporting</h2>
        <div className="flex flex-wrap gap-2">
          <select value={incVenue} onChange={(e) => setIncVenue(e.target.value)} className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs">
            {venues.map((v) => <option key={v.id} value={v.name} className="text-[#231F20]">{v.name}</option>)}
          </select>
          <input type="text" value={incTitle} onChange={(e) => setIncTitle(e.target.value)} placeholder="Describe issue or equipment need..." className="flex-1 min-w-[200px] rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs" />
          <button
            type="button"
            onClick={() => {
              if (!incTitle.trim()) return
              addIncident({ venueName: incVenue, title: incTitle, severity: 'medium', reportedBy: 'Coordinator (Demo)' })
              setIncTitle('')
            }}
            className="rounded-xl bg-[#EF4E26] text-white px-4 py-2 text-xs font-bold cursor-pointer"
          >
            Log Incident
          </button>
        </div>
        <div className="space-y-2">
          {incidents.map((inc) => (
            <div key={inc.id} className="rounded-xl border border-current/15 p-3 flex items-center justify-between text-xs">
              <div>
                <p className="font-semibold">{inc.title}</p>
                <p className="opacity-70">{inc.venueName} • {inc.reportedBy} • {inc.timestamp}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge label={inc.status} variant={inc.status === 'resolved' ? 'green' : 'terracotta'} />
                {inc.status === 'open' && (
                  <button type="button" onClick={() => resolveIncident(inc.id)} className="rounded-lg border border-current/20 px-2.5 py-1 cursor-pointer">
                    Resolve
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
