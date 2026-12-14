import React, { useMemo } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { motion } from 'motion/react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, Building2, CheckCircle2, ClipboardList, Lock, Trophy, Unlock, Users } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import type { College } from '@/types'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'

export const AdminDashboardPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const colleges = useFestStore((s) => s.colleges)
  const participants = useFestStore((s) => s.participants)
  const events = useFestStore((s) => s.events)
  const registrations = useFestStore((s) => s.registrations)
  const auditLogs = useFestStore((s) => s.auditLogs)
  const getScheduleConflicts = useFestStore((s) => s.getScheduleConflicts)
  const conflicts = getScheduleConflicts()

  const pendingRegs = registrations.filter((r) => r.status === 'pending').length
  const publishedEvents = events.filter((e) => e.resultsPublished).length

  const chartData = useMemo(
    () => colleges.slice(0, 6).map((c) => ({ name: c.shortName, points: c.totalPoints })),
    [colleges]
  )

  const cardClass = cn(
    'rounded-2xl border p-5 transition-all',
    light ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#0B1430]/90 border-white/10 backdrop-blur-xl shadow-lg'
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#38BDF8]">THANAFUS 7.0 Control Center</p>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold mt-1">Festival Operations Overview</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/registrations" className="rounded-xl bg-gradient-to-r from-[#E85432] to-[#F5A623] text-[#090D1F] px-4 py-2 text-xs font-extrabold shadow">
            Review Pending ({pendingRegs})
          </Link>
          <Link to="/admin/results" className="rounded-xl border border-[#1D9FD8]/40 text-[#38BDF8] hover:bg-[#1D9FD8]/10 px-4 py-2 text-xs font-bold">
            Publish Results
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Affiliated Colleges', val: colleges.length, sub: 'Active Campuses', icon: Building2, color: '#38BDF8' },
          { label: 'Registered Artists', val: participants.length, sub: 'Active Roster', icon: Users, color: '#F5A623' },
          { label: 'Pending Approvals', val: pendingRegs, sub: 'Awaiting Review', icon: ClipboardList, color: '#E85432' },
          { label: 'Published Results', val: `${publishedEvents}/${events.length}`, sub: 'Events Declared', icon: Trophy, color: '#34D399' },
        ].map((kpi, idx) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: idx * 0.06 }}
            whileHover={{ y: -4, scale: 1.015 }}
            className={cardClass}
          >
            <div className="flex items-center justify-between opacity-75 text-xs">
              <span>{kpi.label}</span>
              <kpi.icon className="w-4 h-4" style={{ color: kpi.color }} />
            </div>
            <p className="font-display text-3xl font-extrabold mt-2" style={{ color: kpi.color }}>{kpi.val}</p>
            <p className="text-xs opacity-60 mt-1">{kpi.sub}</p>
          </motion.div>
        ))}
      </div>

      {conflicts.length > 0 && (
        <div className="rounded-2xl border border-[#FF4D2E]/50 bg-[#FF4D2E]/15 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm">
            <AlertTriangle className="w-5 h-5 text-[#E5987B] shrink-0" />
            <span>{conflicts.length} schedule conflict(s) detected in local timetable.</span>
          </div>
          <Link to="/admin/schedule" className="text-xs font-semibold underline shrink-0">
            Resolve in Scheduler →
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={cn(cardClass, 'lg:col-span-7')}>
          <h2 className="font-heading text-lg font-semibold mb-4">Top 6 Colleges — Live Points</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(211,174,114,0.12)" />
                <XAxis dataKey="name" stroke="#8E8E86" fontSize={12} />
                <YAxis stroke="#8E8E86" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: '#0D0D0D', borderColor: '#D9FF3F', borderRadius: 10 }} />
                <Bar dataKey="points" fill="#D9FF3F" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={cn(cardClass, 'lg:col-span-5 space-y-3')}>
          <h2 className="font-heading text-lg font-semibold">Recent Audit Timeline</h2>
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {auditLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="rounded-xl border border-current/10 p-3 text-xs flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{log.action}</p>
                  <p className="opacity-70">{log.actor} • {log.target}</p>
                </div>
                <span className="opacity-55 shrink-0">{log.timestamp}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export const AdminCollegesPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const colleges = useFestStore((s) => s.colleges)
  const updateCollegeStatus = useFestStore((s) => s.updateCollegeStatus)
  const addCollege = useFestStore((s) => s.addCollege)
  const extendCollegeDeadline = useFestStore((s) => s.extendCollegeDeadline)
  const [showAdd, setShowAdd] = React.useState(false)
  const [name, setName] = React.useState('')
  const [shortName, setShortName] = React.useState('')
  const [city, setCity] = React.useState('')
  const [leaderName, setLeaderName] = React.useState('')

  const columns: DataTableColumn<College>[] = [
    { accessorKey: 'code', header: 'Code' },
    { accessorKey: 'name', header: 'College Name' },
    { accessorKey: 'city', header: 'City' },
    { accessorKey: 'leaderName', header: 'Leader' },
    { accessorKey: 'totalPoints', header: 'Points' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: (row) => (
        <StatusBadge
          label={row.status}
          variant={row.status === 'approved' ? 'green' : row.status === 'pending' ? 'gold' : 'danger'}
        />
      ),
    },
    {
      id: 'actions',
      header: 'Control',
      cell: (row) => (
        <div className="flex gap-1.5">
          {row.status !== 'approved' && (
            <button
              type="button"
              onClick={() => updateCollegeStatus(row.id, 'approved')}
              className="rounded-lg bg-emerald-500/20 text-emerald-400 px-2.5 py-1 text-xs cursor-pointer"
            >
              Approve
            </button>
          )}
          {row.status !== 'suspended' && (
            <button
              type="button"
              onClick={() => updateCollegeStatus(row.id, 'suspended')}
              className="rounded-lg bg-rose-500/20 text-rose-400 px-2.5 py-1 text-xs cursor-pointer"
            >
              Suspend
            </button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">College Management ({colleges.length} Campuses)</h1>
          <p className="text-xs opacity-70 mt-1">Add, approve, suspend, or extend deadlines for affiliated colleges.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] border-2 border-[#0D0D0D] px-4 py-2 text-xs font-mono font-bold uppercase cursor-pointer"
        >
          {showAdd ? 'Close Form' : '+ Add College'}
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            addCollege({ name, shortName: shortName || name.slice(0, 10), city: city || 'Kozhikode', district: 'Malabar', principal: 'Dr. Demo Principal', leaderName: leaderName || 'Demo Leader' })
            setName(''); setShortName(''); setCity(''); setLeaderName(''); setShowAdd(false)
          }}
          className={cn('rounded-xl border-2 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3', light ? 'bg-white border-[#0D0D0D]' : 'bg-[#161616] border-[#2E2E2B]')}
        >
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="College Full Name" className="sm:col-span-2 rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
          <input type="text" value={shortName} onChange={(e) => setShortName(e.target.value)} placeholder="Short Name" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
          <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
          <button type="submit" className="rounded-lg bg-[#2E4DFF] text-white px-4 py-2 text-xs font-bold cursor-pointer">Save College</button>
        </form>
      )}

      <div className="flex items-center gap-2 text-xs">
        <span className="opacity-70">Quick Deadline Extension:</span>
        <button type="button" onClick={() => extendCollegeDeadline(colleges[0].id, '2026-12-22')} className="rounded-lg border border-current/20 px-3 py-1 cursor-pointer">
          Extend {colleges[0]?.shortName} to Dec 22
        </button>
      </div>

      <DataTable data={colleges} columns={columns} searchPlaceholder="Search 50 colleges..." light={light} />
    </div>
  )
}

export const AdminEventsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const events = useFestStore((s) => s.events)

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-bold">Event &amp; Item Configuration</h1>
        <p className="text-xs opacity-70 mt-1">Stage/off-stage types, participation limits, scoring criteria, and file requirements.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {events.map((ev) => (
          <div
            key={ev.id}
            className={cn(
              'rounded-2xl border p-5 space-y-3',
              light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/18'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[#D9FF3F]">{ev.code} • {ev.category}</span>
              <StatusBadge label={ev.resultsPublished ? 'Published' : ev.status.replace('_', ' ')} variant={ev.resultsPublished ? 'green' : 'gold'} />
            </div>
            <h3 className="font-heading text-lg font-bold">{ev.title}</h3>
            <p className="text-xs opacity-75">
              {ev.participationType} ({ev.minMembers}–{ev.maxMembers} members) • Max {ev.maxEntriesPerCollege}/college • {ev.durationMinutes} mins
            </p>
            <div className="text-xs opacity-70">
              Points: 1st ({ev.pointsConfig.first}) • 2nd ({ev.pointsConfig.second}) • 3rd ({ev.pointsConfig.third}) • Grade A (+{ev.pointsConfig.gradeA})
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export const AdminRegistrationsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const registrations = useFestStore((s) => s.registrations)
  const events = useFestStore((s) => s.events)
  const colleges = useFestStore((s) => s.colleges)
  const registrationOpen = useFestStore((s) => s.registrationOpen)
  const toggleRegistrationOpen = useFestStore((s) => s.toggleRegistrationOpen)
  const reviewRegistration = useFestStore((s) => s.reviewRegistration)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">Registration Control</h1>
          <p className="text-xs opacity-70 mt-1">Open/close registration window and approve or reject college entries.</p>
        </div>
        <button
          type="button"
          onClick={toggleRegistrationOpen}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer',
            registrationOpen ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
          )}
        >
          {registrationOpen ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          {registrationOpen ? 'Registration Window: OPEN' : 'Registration Window: CLOSED'}
        </button>
      </div>

      <div className="space-y-3">
        {registrations.map((reg) => {
          const ev = events.find((e) => e.id === reg.eventId)
          const col = colleges.find((c) => c.id === reg.collegeId)
          return (
            <div
              key={reg.id}
              className={cn(
                'rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4',
                light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/18'
              )}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#D9FF3F]">Code {reg.codeLetter}</span>
                  <StatusBadge label={reg.status} variant={reg.status === 'approved' ? 'green' : reg.status === 'rejected' ? 'danger' : 'gold'} />
                </div>
                <p className="font-heading font-semibold text-base mt-1">{ev?.title}</p>
                <p className="text-xs opacity-70">{col?.name} • {reg.participantIds.length} participant(s) • Docs: {reg.uploadedFiles.join(', ') || 'None'}</p>
              </div>
              <div className="flex items-center gap-2">
                {reg.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => reviewRegistration(reg.id, 'approved')}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 text-emerald-400 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                )}
                {reg.status !== 'rejected' && (
                  <button
                    type="button"
                    onClick={() => reviewRegistration(reg.id, 'rejected', 'Review document clarity')}
                    className="rounded-xl bg-rose-500/20 text-rose-400 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Reject
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
