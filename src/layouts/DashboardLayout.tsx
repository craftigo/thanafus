import React, { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Award,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  Camera,
  CheckSquare,
  ClipboardList,
  Command,
  CreditCard,
  FileText,
  Gavel,
  Home,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  RotateCcw,
  Scale,
  ScanLine,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import type { DemoRole } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/utils/cn'

interface NavItem {
  label: string
  to: string
  icon: React.FC<{ className?: string }>
}

const ROLE_NAV: Record<DemoRole, NavItem[]> = {
  super_admin: [
    { label: 'Command Dashboard', to: '/admin', icon: LayoutDashboard },
    { label: 'Colleges (50)', to: '/admin/colleges', icon: Building2 },
    { label: 'Users & Roles', to: '/admin/users', icon: Users },
    { label: 'Events & Rules', to: '/admin/events', icon: Trophy },
    { label: 'Registrations', to: '/admin/registrations', icon: ClipboardList },
    { label: 'Schedule & Conflicts', to: '/admin/schedule', icon: Calendar },
    { label: 'Judges', to: '/admin/judges', icon: Gavel },
    { label: 'Scoring & Results', to: '/admin/results', icon: Award },
    { label: 'Result Intelligence', to: '/admin/intelligence', icon: BarChart3 },
    { label: 'AI Result Scanner', to: '/admin/scanner', icon: ScanLine },
    { label: 'Versions & Rollback', to: '/admin/versions', icon: RotateCcw },
    { label: 'Penalties & Points', to: '/admin/penalties', icon: ShieldAlert },
    { label: 'ID Card Designer', to: '/admin/id-cards', icon: CreditCard },
    { label: 'Certificates', to: '/admin/certificates', icon: Award },
    { label: 'Appeals & Replacements', to: '/admin/appeals', icon: Scale },
    { label: 'Reports & Exports', to: '/admin/reports', icon: FileText },
    { label: 'Committees & Support', to: '/admin/support', icon: Users },
    { label: 'Audit & Settings', to: '/admin/settings', icon: Settings },
  ],
  college_leader: [
    { label: 'Leader Dashboard', to: '/leader', icon: LayoutDashboard },
    { label: 'Participants Roster', to: '/leader/participants', icon: Users },
    { label: 'Event Registration', to: '/leader/register', icon: ClipboardList },
    { label: 'My Entries & Docs', to: '/leader/entries', icon: FileText },
    { label: 'Appeals & Replacements', to: '/leader/appeals', icon: Scale },
    { label: 'ID Cards & Certificates', to: '/leader/certificates', icon: CreditCard },
  ],
  judge: [
    { label: 'Assigned Events', to: '/judge', icon: LayoutDashboard },
    { label: 'Anonymous Scoring', to: '/judge/scoring', icon: Gavel },
    { label: 'Scoring History', to: '/judge/history', icon: FileText },
  ],
  media_team: [
    { label: 'Media Dashboard', to: '/media', icon: LayoutDashboard },
    { label: 'Gallery & Albums', to: '/media/gallery', icon: Camera },
    { label: 'News & Press Releases', to: '/media/news', icon: FileText },
    { label: 'Posters & Coverage', to: '/media/coverage', icon: BarChart3 },
  ],
  coordinator: [
    { label: 'Ops Dashboard', to: '/coordinator', icon: LayoutDashboard },
    { label: 'Kanban Task Board', to: '/coordinator/tasks', icon: CheckSquare },
    { label: 'QR Check-In Scanner', to: '/coordinator/checkin', icon: QrCode },
    { label: 'Stage Duty & Incidents', to: '/coordinator/stages', icon: Calendar },
  ],
  participant: [
    { label: 'My Festival Card', to: '/participant', icon: UserCheck },
    { label: 'Schedule & Results', to: '/participant/schedule', icon: Calendar },
    { label: 'My Certificates', to: '/participant/certificates', icon: Award },
  ],
}

const ROLE_LABELS: Record<DemoRole, { title: string; home: string }> = {
  super_admin: { title: 'Super Admin', home: '/admin' },
  college_leader: { title: 'College Leader', home: '/leader' },
  judge: { title: 'Judge', home: '/judge' },
  media_team: { title: 'Media Team', home: '/media' },
  coordinator: { title: 'Coordinator', home: '/coordinator' },
  participant: { title: 'Participant', home: '/participant' },
}

export const DashboardLayout: React.FC<{ role: DemoRole }> = ({ role }) => {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const dashboardTheme = useFestStore((s) => s.dashboardTheme)
  const setDashboardTheme = useFestStore((s) => s.setDashboardTheme)
  const setRole = useFestStore((s) => s.setRole)
  const resetDemoData = useFestStore((s) => s.resetDemoData)
  const announcements = useFestStore((s) => s.announcements)

  const [collapsed, setCollapsed] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState('')

  const light = dashboardTheme === 'light'
  const navItems = ROLE_NAV[role]

  useEffect(() => {
    setRole(role)
  }, [role, setRole])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const filteredCmd = navItems.filter((n) => n.label.toLowerCase().includes(cmdQuery.toLowerCase()))

  return (
    <div
      className={cn(
        'min-h-screen flex transition-colors',
        light ? 'bg-[#F5F2EA] text-[#0D0D0D]' : 'bg-[#0D0D0D] text-[#F5F2EA]'
      )}
    >
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col border-r-2 shrink-0 transition-all duration-200',
          collapsed ? 'w-[76px]' : 'w-64',
          light ? 'bg-white border-[#0D0D0D]' : 'bg-[#161616] border-[#2E2E2B]'
        )}
      >
        <div className="p-4 flex items-center justify-between border-b-2 border-current/15">
          {!collapsed && (
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#D9FF3F] border-2 border-[#0D0D0D] flex items-center justify-center text-[#0D0D0D] font-display font-extrabold">
                T
              </div>
              <div>
                <p className="font-display font-extrabold text-sm tracking-widest">THANAFUS</p>
                <p className="text-[10px] font-mono opacity-65 uppercase">{ROLE_LABELS[role].title}</p>
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-lg p-1.5 hover:bg-current/10 cursor-pointer"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-mono font-semibold transition',
                  active
                    ? 'bg-[#D9FF3F] text-[#0D0D0D] border-2 border-[#0D0D0D] shadow-[2px_2px_0px_#0D0D0D]'
                    : light
                      ? 'text-[#0D0D0D]/80 hover:bg-[#F5F2EA]'
                      : 'text-[#F5F2EA]/80 hover:bg-[#202020]'
                )}
                title={collapsed ? item.label : undefined}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            )
          })}
        </nav>

        <div className="p-3 border-t border-current/10 space-y-1.5">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs opacity-75 hover:opacity-100 hover:bg-current/5"
          >
            <Home className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Public Website</span>}
          </Link>
          <button
            type="button"
            onClick={resetDemoData}
            className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs text-[#AD6246] hover:bg-[#AD6246]/10 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Reset Demo Data</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header
          className={cn(
            'sticky top-0 z-30 border-b-2 px-4 sm:px-6 py-3 flex items-center justify-between gap-3',
            light ? 'bg-[#F5F2EA]/95 border-[#0D0D0D] backdrop-blur-md' : 'bg-[#0D0D0D]/95 border-[#2E2E2B] backdrop-blur-md'
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              className="lg:hidden rounded-lg p-2 border border-current/15 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs opacity-70">
              <span>Phase 01 Demo</span>
              <span>/</span>
              <span className="font-semibold opacity-100">{ROLE_LABELS[role].title}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden md:inline-flex items-center gap-2 rounded-xl border border-current/15 px-3 py-1.5 text-xs opacity-75 hover:opacity-100 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Quick Jump</span>
              <kbd className="inline-flex items-center gap-0.5 rounded bg-current/10 px-1.5 py-0.5 text-[10px]">
                <Command className="w-2.5 h-2.5" />K
              </kbd>
            </button>

            <select
              value={role}
              onChange={(e) => {
                const next = e.target.value as DemoRole
                setRole(next)
                navigate(ROLE_LABELS[next].home)
              }}
              aria-label="Switch Demo Role"
              className={cn(
                'rounded-lg border-2 px-3 py-1.5 text-xs font-mono font-bold outline-none cursor-pointer',
                light ? 'bg-white border-[#0D0D0D] text-[#0D0D0D]' : 'bg-[#161616] border-[#D9FF3F] text-[#D9FF3F]'
              )}
            >
              {Object.entries(ROLE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>Role: {v.title}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative rounded-xl border border-current/15 p-2 hover:bg-current/5 cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#AD6246]" />
            </button>

            <button
              type="button"
              onClick={() => setDashboardTheme(light ? 'dark' : 'light')}
              className="rounded-xl border border-current/15 p-2 hover:bg-current/5 cursor-pointer"
              aria-label="Toggle dashboard theme"
              title="Toggle Light / Dark Dashboard"
            >
              {light ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-[#D3AE72]" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet context={{ light }} />
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenu(false)} />
          <div className={cn('relative z-10 w-72 p-4 flex flex-col h-full', light ? 'bg-[#FAF7F0]' : 'bg-[#162622]')}>
            <div className="flex items-center justify-between pb-4 border-b border-current/10">
              <span className="font-display font-bold tracking-widest">THANAFUS</span>
              <button type="button" onClick={() => setMobileMenu(false)} className="p-1.5 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 py-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenu(false)}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm',
                    pathname === item.to ? 'bg-[#D3AE72] text-[#101C19] font-semibold' : 'hover:bg-current/5'
                  )}
                >
                  <item.icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Command Palette */}
      <Modal open={cmdOpen} onClose={() => setCmdOpen(false)} title="Command Palette" subtitle="Quickly jump to any module in this role" light={light}>
        <div className="space-y-3">
          <input
            type="text"
            autoFocus
            value={cmdQuery}
            onChange={(e) => setCmdQuery(e.target.value)}
            placeholder="Type a module name..."
            className="w-full rounded-xl border border-current/20 bg-transparent px-4 py-2.5 text-sm outline-none"
          />
          <div className="space-y-1 max-h-64 overflow-y-auto">
            {filteredCmd.map((item) => (
              <button
                key={item.to}
                type="button"
                onClick={() => {
                  navigate(item.to)
                  setCmdOpen(false)
                  setCmdQuery('')
                }}
                className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-[#D3AE72]/15 text-left cursor-pointer"
              >
                <item.icon className="w-4 h-4 text-[#D3AE72]" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* Notification Center */}
      <Modal open={notifOpen} onClose={() => setNotifOpen(false)} title="Notification Center" subtitle="Demo festival broadcasts & alerts" light={light}>
        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="rounded-xl border border-current/15 p-4">
              <div className="flex items-center justify-between text-xs opacity-65">
                <span>Audience: {a.audience}</span>
                <span>{a.createdAt}</span>
              </div>
              <p className="font-semibold text-sm mt-1">{a.title}</p>
              <p className="text-xs opacity-80 mt-1">{a.message}</p>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  )
}
