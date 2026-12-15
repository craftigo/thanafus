import React, { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Award, CheckCircle2, KeyRound, Plus, Search, ShieldCheck, Ticket, Users } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import type { DemoRole } from '@/types'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/utils/cn'

export const AdminUsersPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const users = useFestStore((s) => s.users)
  const addUser = useFestStore((s) => s.addUser)
  const toggleUserStatus = useFestStore((s) => s.toggleUserStatus)
  const showToast = useFestStore((s) => s.showToast)

  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | DemoRole>('all')
  const [openAdd, setOpenAdd] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<DemoRole>('college_leader')
  const [unit, setUnit] = useState('')

  const filtered = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false
    if (query.trim() && !u.name.toLowerCase().includes(query.toLowerCase()) && !u.email.toLowerCase().includes(query.toLowerCase())) {
      return false
    }
    return true
  })

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !email.trim()) return
    addUser({ name, email, role, collegeOrUnit: unit || 'Festival Unit', status: 'active' })
    setName('')
    setEmail('')
    setUnit('')
    setOpenAdd(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">User &amp; Role Management</h1>
          <p className="text-xs opacity-70 mt-1">Manage demo accounts, role assignments, account status, and password resets.</p>
        </div>
        <button
          type="button"
          onClick={() => setOpenAdd(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] text-[#090D1F] border-2 border-[#0D0D0D] px-4 py-2 text-xs font-mono font-bold uppercase cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Create User
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or email..."
            className="w-full rounded-xl border border-current/20 bg-transparent pl-9 pr-3 py-2 text-xs outline-none"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | DemoRole)}
          aria-label="Filter by role"
          className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs"
        >
          <option value="all" className="text-black">All Roles</option>
          <option value="super_admin" className="text-black">Super Admin</option>
          <option value="college_leader" className="text-black">College Leader</option>
          <option value="judge" className="text-black">Judge</option>
          <option value="media_team" className="text-black">Media Team</option>
          <option value="coordinator" className="text-black">Coordinator</option>
        </select>
      </div>

      <div className="space-y-3">
        {filtered.map((u) => (
          <div key={u.id} className={cn('rounded-xl border-2 p-4 flex flex-wrap items-center justify-between gap-4', light ? 'bg-white border-[#0D0D0D]' : 'bg-[#0B1430] border-[#2E2E2B]')}>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-heading font-bold text-sm">{u.name}</span>
                <StatusBadge label={u.role.replace('_', ' ')} variant="gold" />
                <StatusBadge label={u.status} variant={u.status === 'active' ? 'green' : 'danger'} />
              </div>
              <p className="text-xs opacity-70 mt-1">{u.email} • {u.collegeOrUnit} • Active {u.lastActive}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => showToast(`Simulated password reset link generated for ${u.email}`)}
                className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-3 py-1.5 text-xs cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" /> Reset Password
              </button>
              <button
                type="button"
                onClick={() => toggleUserStatus(u.id)}
                className="rounded-lg border border-current/20 px-3 py-1.5 text-xs cursor-pointer"
              >
                {u.status === 'active' ? 'Disable' : 'Enable'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Create Demo User" light={light}>
        <form onSubmit={handleCreate} className="space-y-3">
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Fictional Email" className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <select value={role} onChange={(e) => setRole(e.target.value as DemoRole)} className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm">
              <option value="college_leader" className="text-black">College Leader</option>
              <option value="judge" className="text-black">Judge</option>
              <option value="media_team" className="text-black">Media Team</option>
              <option value="coordinator" className="text-black">Coordinator</option>
              <option value="super_admin" className="text-black">Super Admin</option>
            </select>
            <input type="text" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="College / Unit" className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="w-full rounded-xl bg-[#38BDF8] text-[#090D1F] border-2 border-[#0D0D0D] py-2.5 text-xs font-mono font-bold uppercase cursor-pointer">
            Create Account
          </button>
        </form>
      </Modal>
    </div>
  )
}

export const AdminIntelligencePage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const events = useFestStore((s) => s.events)
  const scores = useFestStore((s) => s.scores)
  const participants = useFestStore((s) => s.participants)
  const colleges = useFestStore((s) => s.colleges)

  const [search, setSearch] = useState('')

  const categoryChart = useMemo(() => {
    const map: Record<string, { cat: string; total: number; published: number }> = {}
    events.forEach((ev) => {
      if (!map[ev.category]) map[ev.category] = { cat: ev.category.replace('_', ' '), total: 0, published: 0 }
      map[ev.category].total += 1
      if (ev.resultsPublished) map[ev.category].published += 1
    })
    return Object.values(map)
  }, [events])

  const topIndividuals = useMemo(
    () => [...participants].sort((a, b) => b.individualPoints - a.individualPoints).slice(0, 6),
    [participants]
  )

  const filteredScores = scores.filter((s) => {
    const col = colleges.find((c) => c.id === s.collegeId)
    return (
      !search.trim() ||
      s.codeLetter.toLowerCase().includes(search.toLowerCase()) ||
      (col?.name.toLowerCase().includes(search.toLowerCase()) ?? false)
    )
  })

  const card = cn('rounded-xl border-2 p-5', light ? 'bg-white border-[#0D0D0D]' : 'bg-[#0B1430] border-[#2E2E2B]')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Result Intelligence Center</h1>
        <p className="text-xs opacity-70 mt-1">Publication monitoring, category breakdown, individual champions, and searchable result explorer.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={cn(card, 'lg:col-span-7')}>
          <h2 className="font-heading font-bold mb-4">Category Publication Progress</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(217,255,63,0.12)" />
                <XAxis dataKey="cat" stroke="#8E8E86" fontSize={11} />
                <YAxis stroke="#8E8E86" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0D0D0D', borderColor: '#38BDF8', borderRadius: 8 }} />
                <Bar dataKey="total" name="Total Events" fill="#2E4DFF" radius={[4, 4, 0, 0]} />
                <Bar dataKey="published" name="Published" fill="#38BDF8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={cn(card, 'lg:col-span-5 space-y-3')}>
          <h2 className="font-heading font-bold">Individual Champion Standings (Demo)</h2>
          {topIndividuals.map((p, i) => (
            <div key={p.id} className="flex items-center justify-between rounded-lg border border-current/15 px-3 py-2 text-xs">
              <div>
                <span className="font-mono font-bold text-[#38BDF8] mr-2">#{i + 1}</span>
                <span className="font-semibold">{p.fullName}</span>
                <span className="opacity-65 ml-1">({p.chestNumber})</span>
              </div>
              <span className="font-mono font-bold">{p.individualPoints} pts</span>
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-heading font-bold">Searchable Result Explorer</h2>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by code letter or college..."
            className="rounded-lg border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none"
          />
        </div>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {filteredScores.map((s) => {
            const col = colleges.find((c) => c.id === s.collegeId)
            const ev = events.find((e) => e.id === s.eventId)
            return (
              <div key={s.id} className="rounded-lg border border-current/15 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                <span><strong>{ev?.code}</strong> • Code {s.codeLetter} • {col?.shortName}</span>
                <span>Score: <strong>{s.totalScore}</strong> • Grade {s.grade ?? '-'} • +{s.pointsAwarded} pts</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export const AdminCertificatesPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const certificates = useFestStore((s) => s.certificates)
  const issueCertificate = useFestStore((s) => s.issueCertificate)
  const showToast = useFestStore((s) => s.showToast)

  const [recipientName, setRecipientName] = useState('')
  const [collegeName, setCollegeName] = useState('Al-Qalam College')
  const [eventTitle, setEventTitle] = useState('Classical Vocal Solo')
  const [type, setType] = useState<'winner' | 'participation' | 'volunteer'>('winner')

  const handleIssue = (e: React.FormEvent) => {
    e.preventDefault()
    if (!recipientName.trim()) return
    issueCertificate({
      type,
      recipientName,
      collegeName,
      eventTitle,
      positionOrRole: type === 'winner' ? 'First Place • Grade A' : type === 'volunteer' ? 'Committee Lead' : 'Participant',
    })
    setRecipientName('')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">Certificate Management &amp; Templates</h1>
          <p className="text-xs opacity-70 mt-1">Issue individual or bulk winner, participation, and volunteer certificates.</p>
        </div>
        <button
          type="button"
          onClick={() => showToast(`Simulated bulk generation for ${certificates.length} certificates`)}
          className="rounded-xl bg-[#38BDF8] text-[#090D1F] border-2 border-[#0D0D0D] px-4 py-2 text-xs font-mono font-bold uppercase cursor-pointer"
        >
          Bulk Generate (Simulated)
        </button>
      </div>

      <form onSubmit={handleIssue} className={cn('rounded-xl border-2 p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end', light ? 'bg-white border-[#0D0D0D]' : 'bg-[#0B1430] border-[#2E2E2B]')}>
        <input type="text" required value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Recipient Name" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
        <input type="text" value={collegeName} onChange={(e) => setCollegeName(e.target.value)} placeholder="College" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
        <input type="text" value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="Event / Committee" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
        <select value={type} onChange={(e) => setType(e.target.value as 'winner' | 'participation' | 'volunteer')} className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs">
          <option value="winner" className="text-black">Winner</option>
          <option value="participation" className="text-black">Participation</option>
          <option value="volunteer" className="text-black">Volunteer</option>
        </select>
        <button type="submit" className="rounded-lg bg-[#2E4DFF] text-white px-4 py-2 text-xs font-mono font-bold uppercase cursor-pointer">Issue Certificate</button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {certificates.map((c) => (
          <div key={c.id} className="rounded-xl border-2 border-[#38BDF8] bg-[#070D1F] text-[#F5F2EA] p-5 flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#38BDF8]" />
                <span className="font-mono text-xs text-[#38BDF8]">{c.verificationCode}</span>
                <StatusBadge label={c.type} variant="gold" />
              </div>
              <h3 className="font-heading font-bold text-lg mt-1">{c.recipientName}</h3>
              <p className="text-xs text-[#8E8E86]">{c.collegeName} • {c.eventTitle} ({c.positionOrRole})</p>
            </div>
            <button type="button" onClick={() => showToast(`Simulated PDF preview: ${c.verificationCode}`)} className="rounded-lg border border-[#38BDF8] text-[#38BDF8] px-3 py-1.5 text-xs font-mono cursor-pointer">
              Preview
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export const AdminCommitteesSupportPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const committees = useFestStore((s) => s.committees)
  const tickets = useFestStore((s) => s.tickets)
  const resolveTicket = useFestStore((s) => s.resolveTicket)
  const card = cn('rounded-xl border-2 p-5', light ? 'bg-white border-[#0D0D0D]' : 'bg-[#0B1430] border-[#2E2E2B]')

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-2xl font-bold">Committees, Support Tickets &amp; Branding</h1>
        <p className="text-xs opacity-70 mt-1">Manage the 8 operational committees and resolve support tickets from leaders &amp; volunteers.</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {committees.map((c) => (
          <div key={c.id} className={card}>
            <Users className="w-4 h-4 text-[#38BDF8] mb-2" />
            <p className="font-heading font-bold text-sm">{c.name}</p>
            <p className="text-xs opacity-70">{c.leadName} • {c.memberCount} vols</p>
          </div>
        ))}
      </div>

      <div className={card}>
        <h2 className="font-heading font-bold mb-4 flex items-center gap-2"><Ticket className="w-4 h-4 text-[#FF4D2E]" /> Support Tickets Queue</h2>
        <div className="space-y-3">
          {tickets.map((t) => (
            <div key={t.id} className="rounded-lg border border-current/15 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <StatusBadge label={t.priority} variant={t.priority === 'high' ? 'danger' : 'gold'} />
                  <StatusBadge label={t.status} variant={t.status === 'resolved' ? 'green' : 'terracotta'} />
                </div>
                <p className="font-semibold text-sm mt-1.5">{t.subject}</p>
                <p className="text-xs opacity-70">{t.fromName} • {t.createdAt}</p>
              </div>
              {t.status === 'open' && (
                <button
                  type="button"
                  onClick={() => resolveTicket(t.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 text-[#090D1F] px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <h2 className="font-heading font-bold mb-2 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#38BDF8]" /> Theme &amp; Branding Status</h2>
        <p className="text-xs opacity-75">Current active theme: <strong>Kinetic Festival Poster (Temporary Phase 01)</strong>. Centralized tokens allow full Phase 02 rebranding without rewriting application logic.</p>
      </div>
    </div>
  )
}
