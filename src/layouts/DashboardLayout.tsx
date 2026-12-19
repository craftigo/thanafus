import React, { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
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
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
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
import { CustomSelect } from '@/components/ui/CustomSelect'
import { ThanafusLogo } from '@/components/ThanafusLogo'
import { isLocalHostEnvironment } from '@/utils/hostGuard'
import { SyncNotice } from '@/components/ui/SyncNotice'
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
    { label: 'Password Vault', to: '/admin/passwords', icon: KeyRound },
    { label: 'Events & Rules', to: '/admin/events', icon: Trophy },
    { label: 'Participation Limits', to: '/admin/limits', icon: ShieldAlert },
    { label: 'Registrations', to: '/admin/registrations', icon: ClipboardList },
    { label: 'Schedule Manager', to: '/admin/schedule-manager', icon: Calendar },
    { label: 'Code Letters', to: '/admin/code-letters', icon: QrCode },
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
  const authenticatedRole = useFestStore((s) => s.authenticatedRole)
  const lockedCollegeSession = useFestStore((s) => s.lockedCollegeSession)
  const lockedParticipantId = useFestStore((s) => s.lockedParticipantId)
  const logoutSession = useFestStore((s) => s.logoutSession)
  const announcements = useFestStore((s) => s.announcements)

  const [collapsed, setCollapsed] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState('')
  const [supportOpen, setSupportOpen] = useState(false)

  const light = dashboardTheme === 'light'
  const isLocal = isLocalHostEnvironment()
  const navItems = ROLE_NAV[role]
  const hideSidebar = role === 'judge'

  useEffect(() => {
    if (!authenticatedRole) {
      navigate('/login', { replace: true })
      return
    }
    if (lockedCollegeSession && role !== 'college_leader') {
      navigate('/leader', { replace: true })
      return
    }
    if (lockedParticipantId && role !== 'participant') {
      navigate('/participant', { replace: true })
      return
    }
    if (authenticatedRole !== 'super_admin' && role !== authenticatedRole) {
      navigate(ROLE_LABELS[authenticatedRole].home, { replace: true })
      return
    }
    setRole(role)
  }, [role, setRole, authenticatedRole, lockedCollegeSession, lockedParticipantId, navigate])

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
        light ? 'bg-[#F4F7FC] text-[#0F172A]' : 'bg-[#070D1F] text-[#F1F5F9]'
      )}
    >
      {/* Desktop Sidebar — sticky full-height */}
      {!hideSidebar && (
        <aside
          className={cn(
            'hidden lg:flex flex-col border-r shrink-0 sticky top-0 h-screen overflow-hidden transition-all duration-300',
            collapsed ? 'w-[76px]' : 'w-64',
            light ? 'bg-white border-slate-200' : 'bg-[#091229]/95 border-white/10 backdrop-blur-xl'
          )}
        >
        <div className="p-4 flex items-center justify-between border-b border-current/10">
          {!collapsed && (
            <Link to={isLocal ? '/' : ROLE_LABELS[role].home} className="flex items-center gap-2.5">
              <ThanafusLogo size="sm" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-xl p-1.5 hover:bg-[#1D9FD8]/15 text-[#38BDF8] cursor-pointer transition"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto sidebar-scroll">
          {navItems.map((item) => {
            const active = pathname === item.to
            return (
              <motion.div key={item.to} whileHover={{ x: 3 }} transition={{ duration: 0.15 }}>
                <Link
                  to={item.to}
                  className={cn(
                    'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all',
                    active
                      ? 'text-white shadow-[0_8px_20px_-6px_rgba(29,159,216,0.5)]'
                      : light
                        ? 'text-slate-600 hover:bg-slate-100 hover:text-[#1E2A78]'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  )}
                  title={collapsed ? item.label : undefined}
                >
                  {active && (
                    <motion.span
                      layoutId="dashNavPill"
                      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#1E2A78] via-[#1D9FD8] to-[#1E2A78]"
                    />
                  )}
                  <item.icon className={cn('w-4 h-4 shrink-0 relative z-10', active ? 'text-[#F5A623]' : '')} />
                  {!collapsed && <span className="truncate relative z-10">{item.label}</span>}
                </Link>
              </motion.div>
            )
          })}
        </nav>

        <div className="p-3 border-t border-current/10 space-y-1.5">
          <Link
            to={isLocal ? '/' : '/candidate'}
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs opacity-75 hover:opacity-100 hover:bg-current/5"
          >
            <Home className="w-4 h-4 shrink-0" />
            {!collapsed && <span>{isLocal ? 'Public Website' : 'Candidate Portal'}</span>}
          </Link>
          <button
            type="button"
            onClick={() => {
              logoutSession()
              navigate('/login')
            }}
            className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs text-[#FF6B4A] hover:bg-[#E45231]/10 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header
          className={cn(
            'sticky top-0 z-30 border-b px-4 sm:px-6 py-3 flex items-center justify-between gap-3 backdrop-blur-xl',
            light ? 'bg-white/90 border-slate-200' : 'bg-[#091229]/90 border-white/10'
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
            <div className="hidden sm:flex items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-[#E85432]/15 text-[#E85432] font-bold">THANAFUS 7.0</span>
              <span className="opacity-50">/</span>
              <span className="font-semibold text-[#1D9FD8]">{ROLE_LABELS[role].title}</span>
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

            {authenticatedRole === 'super_admin' && !lockedCollegeSession ? (
              <CustomSelect
                value={role}
                onChange={(val) => {
                  const next = val as DemoRole
                  setRole(next)
                  navigate(ROLE_LABELS[next].home)
                }}
                ariaLabel="Switch Role"
                className="w-44"
                options={Object.entries(ROLE_LABELS).map(([k, v]) => ({
                  value: k,
                  label: `Role: ${v.title}`,
                }))}
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  logoutSession()
                  navigate('/login')
                }}
                className="rounded-xl border border-[#E45231]/40 bg-[#E45231]/10 hover:bg-[#E45231]/20 px-3 py-1.5 text-xs font-bold text-[#FF6B4A] cursor-pointer transition"
              >
                Sign Out
              </button>
            )}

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
          <SyncNotice light={light} />
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
            >
              <Outlet context={{ light }} />
            </motion.div>
          </AnimatePresence>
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
            <div className="flex-1 py-4 space-y-1 overflow-y-auto sidebar-scroll">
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

      {/* Floating WhatsApp Support Popup (Bottom-Right on all dashboards) */}
      <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2.5">
        <AnimatePresence>
          {supportOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              className={cn(
                'w-72 rounded-2xl border p-4 shadow-2xl space-y-3',
                light
                  ? 'bg-white border-slate-200 text-slate-900'
                  : 'bg-[#0B1430]/95 border-[#38BDF8]/30 text-white backdrop-blur-xl'
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#38BDF8]">
                    WhatsApp Support
                  </p>
                  <p className="text-[11px] opacity-80 mt-0.5">
                    Please contact via WhatsApp only.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSupportOpen(false)}
                  className="rounded-lg p-1 opacity-60 hover:opacity-100 cursor-pointer"
                  aria-label="Close support"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2">
                {[
                  { label: '+91 86067 06078', href: 'https://wa.me/918606706078' },
                  { label: '+91 94462 95324', href: 'https://wa.me/919446295324' },
                ].map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      'flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold transition',
                      light
                        ? 'border-[#25A6CD]/40 bg-[#25A6CD]/10 text-[#090D1F] hover:bg-[#25A6CD]/20'
                        : 'border-[#38BDF8]/30 bg-[#33359B]/25 text-white hover:bg-[#33359B]/45'
                    )}
                  >
                    <span className="inline-flex items-center gap-2 font-mono">
                      <MessageCircle className="w-4 h-4 text-[#F4A629]" />
                      {item.label}
                    </span>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#38BDF8]">
                      WhatsApp →
                    </span>
                  </a>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setSupportOpen((v) => !v)}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#33359B] via-[#25A6CD] to-[#F4A629] hover:brightness-110 text-white px-4 py-2.5 text-xs font-extrabold shadow-xl border border-white/15 cursor-pointer transition"
          aria-label="Open WhatsApp Support"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Support</span>
        </button>
      </div>
    </div>
  )
}
