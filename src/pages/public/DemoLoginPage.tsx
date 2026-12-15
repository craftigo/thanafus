import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Camera,
  ClipboardCheck,
  Crown,
  Gavel,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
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
  const resetDemoData = useFestStore((s) => s.resetDemoData)
  const currentRole = useFestStore((s) => s.currentRole)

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
    </section>
  )
}
