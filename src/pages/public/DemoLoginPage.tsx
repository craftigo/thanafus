import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Camera,
  ClipboardCheck,
  Crown,
  Eye,
  EyeOff,
  Gavel,
  KeyRound,
  Lock,
  LogIn,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { INITIAL_COLLEGES } from '@/data/mock/colleges'
import type { DemoRole } from '@/types'
import { StatusBadge } from '@/components/ui/StatusBadge'

const ROLE_CARDS: Array<{
  role: DemoRole
  title: string
  route: string
  icon: React.FC<{ className?: string }>
  badge: string
  description: string
  highlights: string[]
}> = [
  {
    role: 'super_admin',
    title: 'Super Admin Control Center',
    route: '/admin',
    icon: Crown,
    badge: 'Full Command',
    description: 'Central festival operations across 50 colleges, scheduling, judging, AI sheet scanner, versioning, and penalties.',
    highlights: ['Drag-and-drop schedule + conflicts', 'AI Result Sheet Scanner & Rollback', 'Penalty & Certificate Engine'],
  },
  {
    role: 'college_leader',
    title: 'College Leader Panel',
    route: '/leader',
    icon: Users,
    badge: 'Campus Contingent',
    description: 'Manage your college roster, upload bonafide/ID docs, submit multi-step event registrations, and track appeals.',
    highlights: ['Add/edit participants & CSV preview', 'Multi-step event registration', 'Replacement & appeal requests'],
  },
  {
    role: 'judge',
    title: 'Judge Adjudication Panel',
    route: '/judge',
    icon: Gavel,
    badge: 'Anonymous Judging',
    description: 'Distraction-free scoring sheet with anonymous code letters (A01, B02) hiding college & student identities.',
    highlights: ['Criteria-based scoring sliders', 'Draft, submit & lock workflow', 'Conflict-of-interest indicators'],
  },
  {
    role: 'media_team',
    title: 'Media Team Workspace',
    route: '/media',
    icon: Camera,
    badge: 'Editorial & Press',
    description: 'Publish gallery albums, festival dispatches, press releases, posters, and manage coverage assignments.',
    highlights: ['Live news & press publishing', 'Album & poster showcase', 'Photographer task assignments'],
  },
  {
    role: 'coordinator',
    title: 'Coordinator & Volunteer',
    route: '/coordinator',
    icon: ClipboardCheck,
    badge: 'Stage & QR Ops',
    description: 'Mobile-friendly Kanban board, stage duty roster, simulated QR chest check-in scanner, and stage calls.',
    highlights: ['Kanban task board (To Do/Done)', 'Simulated QR check-in scanner', '8 demonstration committees'],
  },
  {
    role: 'participant',
    title: 'Participant / Public Portal',
    route: '/participant',
    icon: UserCheck,
    badge: 'Artist View',
    description: 'Personal chest card, registered competitions, stage schedule, published results, and digital certificate preview.',
    highlights: ['Digital chest badge + QR', 'Personal event timetable', 'Certificate verification code'],
  },
]

export const DemoLoginPage: React.FC = () => {
  const navigate = useNavigate()
  const setRole = useFestStore((s) => s.setRole)
  const loginCollegeSession = useFestStore((s) => s.loginCollegeSession)
  const logoutCollegeSession = useFestStore((s) => s.logoutCollegeSession)
  const lockedCollegeSession = useFestStore((s) => s.lockedCollegeSession)
  const showToast = useFestStore((s) => s.showToast)
  const colleges = useFestStore((s) => s.colleges)
  const resetDemoData = useFestStore((s) => s.resetDemoData)
  const currentRole = useFestStore((s) => s.currentRole)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  const activeLockedCollege = lockedCollegeSession
    ? (colleges.find((c) => c.id === lockedCollegeSession) ??
      INITIAL_COLLEGES.find((c) => c.id === lockedCollegeSession))
    : undefined

  const handleCollegeLogin = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanUser = username.trim().toUpperCase()
    const cleanPass = password.trim()
    if (!cleanUser || !cleanPass) {
      setLoginError('Please enter both username and password.')
      return
    }
    const pool = colleges.some((c) => c.username) ? colleges : INITIAL_COLLEGES
    const matched = pool.find(
      (c) => c.username?.toUpperCase() === cleanUser && c.password === cleanPass
    )
    if (!matched) {
      setLoginError('Invalid college username or password.')
      return
    }
    setLoginError(null)
    loginCollegeSession(matched.id)
    showToast(`Logged in as ${matched.shortName} (${matched.username})`)
    navigate('/leader')
  }

  const handleSelectRole = (role: DemoRole, route: string) => {
    setRole(role)
    navigate(route)
  }

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <StatusBadge label="Phase 01 — Simulated Role Access" variant="gold" />
          <h1 className="font-heading text-3xl sm:text-5xl font-bold mt-2">
            Demo Role Switcher
          </h1>
          <p className="text-sm text-[#8E8E86] leading-relaxed">
            Select any of the six festival roles below without credentials. All panels share the same local demonstration state—changes you make in one panel reflect across the others.
          </p>
        </div>
        <button
          type="button"
          onClick={resetDemoData}
          className="inline-flex items-center gap-2 rounded-full border border-[#FF4D2E]/50 px-5 py-2.5 text-xs font-semibold text-[#E5987B] hover:bg-[#FF4D2E]/15 transition cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /> Reset Demo Data
        </button>
      </div>

      {activeLockedCollege ? (
        <div className="rounded-3xl border border-[#1D9FD8]/30 bg-[#0B1430] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-xl">
          <div className="space-y-1.5">
            <StatusBadge label={`Signed In: ${activeLockedCollege.username || activeLockedCollege.code}`} variant="gold" />
            <h2 className="font-heading text-2xl font-extrabold text-white">
              {activeLockedCollege.name}
            </h2>
            <p className="text-xs text-slate-400">
              You are logged in as College Leader. Only the College Leader Dashboard is accessible for this account.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/leader')}
              className="rounded-xl bg-[#1D9FD8] hover:bg-[#1688ba] text-white font-bold text-xs px-5 py-3 cursor-pointer transition"
            >
              Open Leader Dashboard →
            </button>
            <button
              type="button"
              onClick={() => logoutCollegeSession()}
              className="rounded-xl border border-[#E45231]/50 text-[#FF6B4A] hover:bg-[#E45231]/15 font-bold text-xs px-4 py-3 cursor-pointer transition"
            >
              Logout
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-3xl border border-[#1D9FD8]/30 bg-[#0B1430] p-6 sm:p-8 shadow-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-3">
            <StatusBadge label="Official College Portal" variant="gold" />
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-white">
              College Leader Login
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Sign in with your college&apos;s assigned <span className="font-mono text-[#38BDF8]">DSAHFZ</span> username and unique password to manage your roster, register events, and download ID cards.
            </p>
          </div>

          <form onSubmit={handleCollegeLogin} className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value.toUpperCase())
                  if (loginError) setLoginError(null)
                }}
                placeholder="Username (e.g. DSAHFZ...)"
                className="w-full rounded-xl border border-white/15 bg-[#121D3A] pl-10 pr-4 py-3 text-sm font-mono font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:border-[#38BDF8]"
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (loginError) setLoginError(null)
                }}
                placeholder="Password"
                className="w-full rounded-xl border border-white/15 bg-[#121D3A] pl-10 pr-10 py-3 text-sm font-mono text-white placeholder:text-slate-400 focus:outline-none focus:border-[#38BDF8]"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Toggle password visibility"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {loginError && (
              <p className="sm:col-span-2 text-xs font-medium text-[#FF6B4A] bg-[#E45231]/10 border border-[#E45231]/30 rounded-xl px-3.5 py-2">
                {loginError}
              </p>
            )}

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                className="w-full sm:w-auto rounded-xl bg-gradient-to-r from-[#1D9FD8] to-[#2563EB] hover:brightness-110 text-white font-bold text-xs px-6 py-3 flex items-center justify-center gap-2 shadow cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In to College Dashboard</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="rounded-2xl border border-[#38BDF8]/25 bg-[#0B1430] p-4 flex items-start gap-3 text-xs text-[#8E8E86]">
        <ShieldAlert className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
        <p>
          <strong className="text-[#F5F2EA]">Architecture Note:</strong> This frontend role switcher is strictly for Phase 01 UI/UX demonstration. In Phase 03, authentication and role-based data isolation will be enforced server-side via Supabase Auth &amp; PostgreSQL RLS.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {ROLE_CARDS.map((card) => {
          const active = currentRole === card.role
          return (
            <div
              key={card.role}
              className="rounded-3xl border border-[#38BDF8]/20 bg-[#0B1430] p-6 flex flex-col justify-between hover:border-[#38BDF8] transition"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-2xl bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center">
                    <card.icon className="w-5 h-5" />
                  </div>
                  <StatusBadge label={active ? 'Active Role' : card.badge} variant={active ? 'green' : 'gold'} />
                </div>
                <h2 className="mt-5 font-heading text-xl font-bold">{card.title}</h2>
                <p className="mt-2 text-sm text-[#8E8E86] leading-relaxed">{card.description}</p>
                <ul className="mt-4 space-y-1.5 text-xs text-[#F5F2EA]/80">
                  {card.highlights.map((h) => (
                    <li key={h}>• {h}</li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => handleSelectRole(card.role, card.route)}
                className="mt-6 w-full rounded-full bg-[#38BDF8] text-[#090D1F] py-2.5 text-xs font-semibold hover:bg-[#e1bf87] transition cursor-pointer"
              >
                Enter {card.title.split(' ')[0]} Panel →
              </button>
            </div>
          )
        })}
      </div>
        </>
      )}
    </section>
  )
}
