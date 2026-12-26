import React, { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  Award,
  BarChart3,
  Crown,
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
  GraduationCap,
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
import { supabase } from '@/utils/supabase'
import { useCoordinatorSession } from '@/store/coordinatorSession'
import type { DemoRole } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { ThanafusLogo } from '@/components/ThanafusLogo'
import { isHomePageEnabled } from '@/utils/hostGuard'
import { SyncNotice } from '@/components/ui/SyncNotice'
import { DatabaseLoadGate } from '@/components/ui/DatabaseLoadGate'
import { RosterSyncBanner } from '@/components/ui/RosterSyncBanner'
import { cn } from '@/utils/cn'

interface NavItem {
  label: string
  to: string
  icon: React.FC<{ className?: string }>
  section?: string
}

const ROLE_NAV: Record<DemoRole, NavItem[]> = {
  super_admin: [
    { label: 'Overview', to: '/admin', icon: LayoutDashboard, section: 'Workspace' },

    { label: 'Colleges', to: '/admin/colleges', icon: Building2, section: 'Operations' },
    { label: 'Registrations', to: '/admin/registrations', icon: ClipboardList, section: 'Operations' },
    { label: 'Events & Rules', to: '/admin/events', icon: Trophy, section: 'Operations' },
    { label: 'Schedule', to: '/admin/schedule-manager', icon: Calendar, section: 'Operations' },
    { label: 'Limits', to: '/admin/limits', icon: ShieldAlert, section: 'Operations' },

    { label: 'Judges', to: '/admin/judges', icon: Gavel, section: 'Judging & Results' },
    { label: 'Code Letters', to: '/admin/code-letters', icon: QrCode, section: 'Judging & Results' },
    { label: 'Results', to: '/admin/results', icon: Award, section: 'Judging & Results' },
    { label: 'Champions', to: '/admin/champions', icon: Crown, section: 'Judging & Results' },
    { label: 'Intelligence', to: '/admin/intelligence', icon: BarChart3, section: 'Judging & Results' },
    { label: 'AI Scanner', to: '/admin/scanner', icon: ScanLine, section: 'Judging & Results' },
    { label: 'Penalties', to: '/admin/penalties', icon: ShieldAlert, section: 'Judging & Results' },

    { label: 'Vault', to: '/admin/passwords', icon: KeyRound, section: 'System' },
    { label: 'ID Cards', to: '/admin/id-cards', icon: CreditCard, section: 'System' },
    { label: 'Certificates', to: '/admin/certificates', icon: Award, section: 'System' },
    { label: 'Appeals', to: '/admin/appeals', icon: Scale, section: 'System' },
    { label: 'Reports', to: '/admin/reports', icon: FileText, section: 'System' },
    { label: 'Committees', to: '/admin/support', icon: Users, section: 'System' },
    { label: 'Settings', to: '/admin/settings', icon: Settings, section: 'System' },
  ],
  college_leader: [
    { label: 'Home', to: '/leader', icon: LayoutDashboard, section: 'Contingent' },
    { label: 'Roster', to: '/leader/participants', icon: Users, section: 'Contingent' },
    { label: 'Students', to: '/leader/students', icon: GraduationCap, section: 'Contingent' },
    { label: 'Register', to: '/leader/register', icon: ClipboardList, section: 'Contingent' },
    { label: 'Entries', to: '/leader/entries', icon: FileText, section: 'Contingent' },
    { label: 'Appeals', to: '/leader/appeals', icon: Scale, section: 'Support' },
    { label: 'ID Cards', to: '/leader/id-cards', icon: CreditCard, section: 'Support' },
    { label: 'Certificates', to: '/leader/certificates', icon: Award, section: 'Support' },
  ],
  judge: [
    { label: 'Events', to: '/judge', icon: LayoutDashboard },
    { label: 'Scoring', to: '/judge/scoring', icon: Gavel },
    { label: 'History', to: '/judge/history', icon: FileText },
  ],
  media_team: [
    { label: 'Home', to: '/media', icon: LayoutDashboard, section: 'Studio' },
    { label: 'Winner Posters', to: '/media/winners', icon: Award, section: 'Studio' },
    { label: 'Gallery', to: '/media/gallery', icon: Camera, section: 'Studio' },
    { label: 'News', to: '/media/news', icon: FileText, section: 'Studio' },
    { label: 'Coverage', to: '/media/coverage', icon: BarChart3, section: 'Studio' },
  ],
  coordinator: [
    { label: 'Home', to: '/coordinator', icon: LayoutDashboard, section: 'Ground Ops' },
    { label: 'Tasks', to: '/coordinator/tasks', icon: CheckSquare, section: 'Ground Ops' },
    { label: 'Check-In', to: '/coordinator/checkin', icon: QrCode, section: 'Ground Ops' },
    { label: 'Stages', to: '/coordinator/stages', icon: Calendar, section: 'Ground Ops' },
    { label: 'Code Letters', to: '/coordinator/code-letters', icon: QrCode, section: 'Ground Ops' },
  ],
  code_coordinator: [
    { label: 'Code Letters', to: '/letters', icon: QrCode, section: 'Gateway desk' },
  ],
  participant: [
    { label: 'My Card', to: '/participant', icon: UserCheck, section: 'Portal' },
    { label: 'Schedule', to: '/participant/schedule', icon: Calendar, section: 'Portal' },
    { label: 'Certificates', to: '/participant/certificates', icon: Award, section: 'Portal' },
  ],
}

const ROLE_LABELS: Record<DemoRole, { title: string; home: string }> = {
  super_admin: { title: 'Super Admin', home: '/admin' },
  college_leader: { title: 'College Leader', home: '/leader' },
  judge: { title: 'Judge', home: '/judge' },
  media_team: { title: 'Media Team', home: '/media' },
  coordinator: { title: 'Coordinator', home: '/coordinator' },
  code_coordinator: { title: 'Code Letters', home: '/letters' },
  participant: { title: 'Participant', home: '/participant' },
}

const MOBILE_BOTTOM_TABS: Record<DemoRole, NavItem[]> = {
  super_admin: [
    { label: 'Overview', to: '/admin', icon: LayoutDashboard },
    { label: 'Colleges', to: '/admin/colleges', icon: Building2 },
    { label: 'Entries', to: '/admin/registrations', icon: ClipboardList },
    { label: 'Results', to: '/admin/results', icon: Award },
  ],
  college_leader: [
    { label: 'Home', to: '/leader', icon: LayoutDashboard },
    { label: 'Roster', to: '/leader/participants', icon: Users },
    { label: 'Students', to: '/leader/students', icon: GraduationCap },
    { label: 'Register', to: '/leader/register', icon: ClipboardList },
    { label: 'Entries', to: '/leader/entries', icon: FileText },
  ],
  judge: [
    { label: 'Events', to: '/judge', icon: LayoutDashboard },
    { label: 'Scoring', to: '/judge/scoring', icon: Gavel },
    { label: 'History', to: '/judge/history', icon: FileText },
  ],
  media_team: [
    { label: 'Home', to: '/media', icon: LayoutDashboard },
    { label: 'Winners', to: '/media/winners', icon: Award },
    { label: 'Gallery', to: '/media/gallery', icon: Camera },
    { label: 'News', to: '/media/news', icon: FileText },
  ],
  code_coordinator: [
    { label: 'Letters', to: '/letters', icon: QrCode },
  ],
  coordinator: [
    { label: 'Home', to: '/coordinator', icon: LayoutDashboard },
    { label: 'Tasks', to: '/coordinator/tasks', icon: CheckSquare },
    { label: 'Check-In', to: '/coordinator/checkin', icon: QrCode },
    { label: 'Stages', to: '/coordinator/stages', icon: Calendar },
  ],
  participant: [
    { label: 'Card', to: '/participant', icon: UserCheck },
    { label: 'Schedule', to: '/participant/schedule', icon: Calendar },
    { label: 'Certs', to: '/participant/certificates', icon: Award },
  ],
}

function groupNavItems(items: NavItem[]): Array<{ section: string; items: NavItem[] }> {
  const groups: Array<{ section: string; items: NavItem[] }> = []
  for (const item of items) {
    const sec = item.section || ''
    const existing = groups.find((g) => g.section === sec)
    if (existing) existing.items.push(item)
    else groups.push({ section: sec, items: [item] })
  }
  return groups
}

export const DashboardLayout: React.FC<{ role: DemoRole }> = ({ role }) => {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const dashboardTheme = useFestStore((s) => s.dashboardTheme)
  const setDashboardTheme = useFestStore((s) => s.setDashboardTheme)
  const setRole = useFestStore((s) => s.setRole)
  const authenticatedRole = useFestStore((s) => s.authenticatedRole)
  const coordinatorSession = useCoordinatorSession((s) => s.session)
  const coordinatorSignOut = useCoordinatorSession((s) => s.signOut)
  // A code-letter coordinator is signed in without the fest store: their session lives
  // in its own small store and every other panel refuses them.
  const signedInRole: DemoRole | null = authenticatedRole ?? (coordinatorSession ? 'code_coordinator' : null)
  const lockedCollegeSession = useFestStore((s) => s.lockedCollegeSession)
  const lockedParticipantId = useFestStore((s) => s.lockedParticipantId)
  const clearSession = useFestStore((s) => s.logoutSession)
  const logoutSession = () => {
    if (authenticatedRole === 'media_team' || authenticatedRole === 'super_admin') {
      void supabase?.auth.signOut({ scope: 'local' })
    }
    clearSession()
  }
  const announcements = useFestStore((s) => s.announcements)

  const [collapsed, setCollapsed] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState('')
  const [supportOpen, setSupportOpen] = useState(false)

  const light = dashboardTheme === 'light'
  const homeEnabled = isHomePageEnabled()
  const navItems = ROLE_NAV[role]
  const navGroups = groupNavItems(navItems)
  const bottomTabs = MOBILE_BOTTOM_TABS[role]
  const hideSidebar = role === 'judge'
  const currentNav = navItems.find((item) => item.to === pathname)

  useEffect(() => {
    if (!signedInRole) {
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
    if (signedInRole !== 'super_admin' && role !== signedInRole) {
      navigate(ROLE_LABELS[signedInRole].home, { replace: true })
      return
    }
    if (!coordinatorSession) setRole(role)
  }, [role, setRole, signedInRole, coordinatorSession, lockedCollegeSession, lockedParticipantId, navigate])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((v) => !v)
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b' && !hideSidebar) {
        e.preventDefault()
        setCollapsed((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hideSidebar])

  const filteredCmd = navItems.filter((n) => n.label.toLowerCase().includes(cmdQuery.toLowerCase()))

  // Keep the workspace hidden until the role redirect above is resolved.
  if (!signedInRole || (signedInRole !== 'super_admin' && signedInRole !== role) ||
    (lockedCollegeSession && role !== 'college_leader') || (lockedParticipantId && role !== 'participant')) return null

  return (
    <div
      className={cn(
        'min-h-screen flex overflow-x-clip transition-colors duration-200',
        light ? 'tf-dash-light' : 'tf-dash-dark'
      )}
    >
      {/* Desktop Sidebar — Fixed full-height, never scrolls with page */}
      {!hideSidebar && (
        <aside
          className={cn(
            'hidden lg:flex flex-col border-r shrink-0 fixed inset-y-0 left-0 z-40 h-screen overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            collapsed ? 'w-[74px]' : 'w-[244px]',
            light
              ? 'bg-[#efede8]/92 border-[#1c1b1f]/[0.09] backdrop-blur-xl'
              : 'bg-[#121116]/90 border-white/[0.065] backdrop-blur-xl'
          )}
        >
          <div
            className={cn(
              'h-16 px-4 flex items-center justify-between border-b shrink-0',
              light ? 'border-[#1c1b1f]/[0.08]' : 'border-white/[0.06]'
            )}
          >
            {!collapsed && (
              <Link to={homeEnabled ? '/' : ROLE_LABELS[role].home} reloadDocument={homeEnabled} className="flex items-center gap-2.5 min-w-0">
                <ThanafusLogo size="sm" />
              </Link>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className={cn(
                'rounded-xl p-1.5 cursor-pointer transition',
                collapsed && 'mx-auto',
                light
                  ? 'text-[#5a585e] hover:bg-[#e1ded7] hover:text-[#1c1b1f]'
                  : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white'
              )}
              aria-label="Toggle sidebar"
              title="Toggle sidebar (Ctrl+B)"
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>

          <nav className="flex-1 px-3 py-3 space-y-5 overflow-y-auto sidebar-scroll">
            {navGroups.map((group) => (
              <div key={group.section || 'default'} className="space-y-0.5">
                {!collapsed && group.section && (
                  <p
                    className={cn(
                      'px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em]',
                      light ? 'text-[#7c797f]' : 'text-zinc-500'
                    )}
                  >
                    {group.section}
                  </p>
                )}
                {group.items.map((item) => {
                  const active = pathname === item.to
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        'relative flex items-center gap-2.5 rounded-2xl px-3 py-2 text-[13px] font-medium transition-colors',
                        collapsed && 'justify-center px-0',
                        active
                          ? 'text-[#131118] font-semibold'
                          : light
                            ? 'text-[#525057] hover:text-[#1c1b1f] hover:bg-[#e3e0d9]/80'
                            : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="dashNavPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-2xl tf-gradient-pill shadow-sm"
                        />
                      )}
                      <item.icon
                        className={cn(
                          'w-[16px] h-[16px] shrink-0 relative z-10',
                          active ? 'text-[#131118]' : ''
                        )}
                      />
                      {!collapsed && <span className="truncate relative z-10">{item.label}</span>}
                    </Link>
                  )
                })}
              </div>
            ))}
          </nav>

          <div
            className={cn(
              'p-3 border-t space-y-1 shrink-0',
              light ? 'border-[#1c1b1f]/[0.08]' : 'border-white/[0.06]'
            )}
          >
            <Link
              to={homeEnabled ? '/' : '/candidate'} reloadDocument
              className={cn(
                'flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors',
                collapsed && 'justify-center px-0',
                light
                  ? 'text-[#525057] hover:bg-[#e3e0d9]'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
              )}
            >
              <Home className="w-4 h-4 shrink-0" />
              {!collapsed && <span>{homeEnabled ? 'Public Website' : 'Candidate Portal'}</span>}
            </Link>
            <button
              type="button"
              onClick={() => {
                logoutSession()
                coordinatorSignOut()
                navigate('/login')
              }}
              className={cn(
                'w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-rose-500 hover:bg-rose-500/10 cursor-pointer transition-colors',
                collapsed && 'justify-center px-0'
              )}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!collapsed && <span>Sign Out</span>}
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <div
        className={cn(
          'flex-1 flex flex-col min-w-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          !hideSidebar && (collapsed ? 'lg:pl-[74px]' : 'lg:pl-[244px]')
        )}
      >
        {/* Clean Minimal Top Bar */}
        <header
          className={cn(
            'sticky top-0 z-30 h-14 sm:h-16 border-b px-3.5 sm:px-6 flex items-center justify-between gap-2.5 backdrop-blur-xl',
            light
              ? 'bg-[#e9e7e2]/88 border-[#1c1b1f]/[0.08]'
              : 'bg-[#0d0c0f]/82 border-white/[0.06]'
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              className={cn(
                'lg:hidden rounded-xl p-2 border cursor-pointer shrink-0',
                light ? 'border-[#1c1b1f]/15 bg-[#f3f1ec] text-[#1c1b1f]' : 'border-white/[0.1] bg-white/[0.04] text-zinc-200'
              )}
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span
                className={cn(
                  'hidden sm:inline font-medium',
                  light ? 'text-[#6c6970]' : 'text-zinc-400'
                )}
              >
                {ROLE_LABELS[role].title}
              </span>
              {currentNav && (
                <>
                  <span className={cn('hidden sm:inline opacity-40')}>/</span>
                  <span className={cn('font-semibold truncate text-sm sm:text-xs', light ? 'text-[#1c1b1f]' : 'text-[#f4f3f6]')}>
                    {currentNav.label}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className={cn(
                'hidden md:inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition cursor-pointer',
                light
                  ? 'border-[#1c1b1f]/12 bg-[#f3f1ec] text-[#5a585e] hover:text-[#1c1b1f]'
                  : 'border-white/[0.09] bg-white/[0.04] text-zinc-400 hover:text-zinc-100'
              )}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search...</span>
              <kbd
                className={cn(
                  'ml-1 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px]',
                  light ? 'bg-[#e3e0d9] text-[#5a585e]' : 'bg-white/[0.08] text-zinc-400'
                )}
              >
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
                className="w-32 sm:w-40"
                options={Object.entries(ROLE_LABELS).map(([k, v]) => ({
                  value: k,
                  label: v.title,
                }))}
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  logoutSession()
                  coordinatorSignOut()
                  navigate('/login')
                }}
                className="rounded-full border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-500 cursor-pointer transition"
              >
                Sign Out
              </button>
            )}

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className={cn(
                'relative rounded-full border p-2 cursor-pointer transition',
                light
                  ? 'border-[#1c1b1f]/12 bg-[#f3f1ec] text-[#454349] hover:bg-[#e7e4dc]'
                  : 'border-white/[0.09] bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]'
              )}
              aria-label="Notifications"
            >
              <Bell className="w-3.5 h-3.5" />
              {announcements.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#C9A7F5]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setDashboardTheme(light ? 'dark' : 'light')}
              className={cn(
                'rounded-full border p-2 cursor-pointer transition',
                light
                  ? 'border-[#1c1b1f]/12 bg-[#f3f1ec] text-[#454349] hover:bg-[#e7e4dc]'
                  : 'border-white/[0.09] bg-white/[0.04] text-[#FCE08B] hover:bg-white/[0.08]'
              )}
              aria-label="Toggle dashboard theme"
              title="Toggle Soft Light / Dark"
            >
              {light ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-6 lg:p-7 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto min-w-0">
          <SyncNotice light={light} />
          <RosterSyncBanner light={light} />
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              <DatabaseLoadGate light={light}>
                <Outlet context={{ light }} />
              </DatabaseLoadGate>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Thumb-Friendly Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className={cn(
          'lg:hidden fixed bottom-0 inset-x-0 z-30 border-t px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl',
          light
            ? 'bg-[#efede8]/95 border-[#1c1b1f]/[0.1]'
            : 'bg-[#121116]/95 border-white/[0.08]'
        )}
      >
        <div className="flex items-center justify-around gap-1">
          {bottomTabs.map((tab) => {
            const active = pathname === tab.to
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={cn(
                  'flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl text-[10px] font-semibold transition',
                  active
                    ? 'tf-gradient-pill shadow-xs'
                    : light
                      ? 'text-[#626066]'
                      : 'text-zinc-400'
                )}
              >
                <tab.icon className="w-4 h-4" />
                <span className="truncate max-w-[68px]">{tab.label}</span>
              </Link>
            )
          })}
          {!hideSidebar && (
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              className={cn(
                'flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl text-[10px] font-semibold cursor-pointer',
                light ? 'text-[#626066]' : 'text-zinc-400'
              )}
            >
              <Menu className="w-4 h-4" />
              <span>More</span>
            </button>
          )}
        </div>
      </nav>

      {/* Mobile Full Drawer */}
      <AnimatePresence>
        {mobileMenu && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setMobileMenu(false)}
            />
            <motion.div
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className={cn(
                'relative z-10 w-72 max-w-[85vw] p-4 flex flex-col h-full border-r',
                light ? 'bg-[#efede8] border-[#1c1b1f]/10 text-[#1c1b1f]' : 'bg-[#121116] border-white/[0.08] text-[#f4f3f6]'
              )}
            >
              <div className={cn('flex items-center justify-between pb-3 border-b', light ? 'border-[#1c1b1f]/10' : 'border-white/[0.08]')}>
                <ThanafusLogo size="sm" />
                <button type="button" onClick={() => setMobileMenu(false)} className="p-1.5 rounded-lg hover:bg-current/10 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 py-4 space-y-4 overflow-y-auto sidebar-scroll">
                {navGroups.map((group) => (
                  <div key={group.section || 'default'} className="space-y-0.5">
                    {group.section && (
                      <p className={cn('px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider', light ? 'text-[#7c797f]' : 'text-zinc-500')}>
                        {group.section}
                      </p>
                    )}
                    {group.items.map((item) => {
                      const active = pathname === item.to
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileMenu(false)}
                          className={cn(
                            'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[13px] font-medium transition',
                            active
                              ? 'tf-gradient-pill font-semibold'
                              : light
                                ? 'text-[#525057] hover:bg-[#e3e0d9]'
                                : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100'
                          )}
                        >
                          <item.icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      )
                    })}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenu(false)
                  logoutSession()
                  coordinatorSignOut()
                  navigate('/login')
                }}
                className="mt-2 flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Command Palette */}
      <Modal open={cmdOpen} onClose={() => setCmdOpen(false)} title="Quick Jump" subtitle="Navigate to any dashboard page" light={light}>
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="text"
              autoFocus
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              placeholder="Search pages..."
              className={cn(
                'w-full rounded-xl border pl-9 pr-4 py-2.5 text-sm outline-none',
                light ? 'border-[#1c1b1f]/15 bg-[#e6e4df]' : 'border-white/[0.1] bg-white/[0.04]'
              )}
            />
          </div>
          <div className="space-y-0.5 max-h-64 overflow-y-auto">
            {filteredCmd.map((item) => (
              <button
                key={item.to}
                type="button"
                onClick={() => {
                  navigate(item.to)
                  setCmdOpen(false)
                  setCmdQuery('')
                }}
                className={cn(
                  'w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm text-left cursor-pointer transition',
                  light ? 'hover:bg-[#e3e0d9]' : 'hover:bg-white/[0.06]'
                )}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="w-4 h-4 text-[#A58DF5]" />
                  <span>{item.label}</span>
                </span>
                {item.section && <span className="text-[11px] opacity-50">{item.section}</span>}
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* Notification Center */}
      <Modal open={notifOpen} onClose={() => setNotifOpen(false)} title="Announcements" subtitle="Festival broadcasts and alerts" light={light}>
        <div className="space-y-2.5">
          {announcements.length === 0 ? (
            <p className="text-xs opacity-60 py-6 text-center">No announcements right now.</p>
          ) : (
            announcements.map((a) => (
              <div
                key={a.id}
                className={cn(
                  'rounded-2xl border p-4',
                  light ? 'border-[#1c1b1f]/10 bg-[#e9e7e2]' : 'border-white/[0.07] bg-white/[0.03]'
                )}
              >
                <div className="flex items-center justify-between text-[11px] opacity-60">
                  <span className="capitalize">{a.audience}</span>
                  <span>{a.createdAt}</span>
                </div>
                <p className="font-semibold text-sm mt-1">{a.title}</p>
                <p className="text-xs opacity-75 mt-1">{a.message}</p>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* Floating WhatsApp Support Popup (lifts above bottom nav on phones!) */}
      <div className="fixed bottom-20 right-3.5 lg:bottom-5 lg:right-5 z-40 flex flex-col items-end gap-2">
        <AnimatePresence>
          {supportOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                'w-72 max-w-[calc(100vw-2rem)] rounded-3xl border p-4 shadow-2xl space-y-3',
                light
                  ? 'bg-[#f3f1ec]/98 border-[#1c1b1f]/15 text-[#1c1b1f] backdrop-blur-xl'
                  : 'bg-[#1a181f]/98 border-white/[0.12] text-[#f4f3f6] backdrop-blur-xl'
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className={cn('text-xs font-semibold', light ? 'text-[#6c4ed9]' : 'text-[#C9A7F5]')}>
                    WhatsApp Support
                  </p>
                  <p className="text-[11px] opacity-70 mt-0.5">Please contact via WhatsApp only.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSupportOpen(false)}
                  className="rounded-lg p-1 opacity-55 hover:opacity-100 cursor-pointer"
                  aria-label="Close support"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5">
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
                      'flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition',
                      light
                        ? 'border-[#1c1b1f]/10 bg-[#e9e7e2] text-[#1c1b1f] hover:border-[#8f6ef5]/50'
                        : 'border-white/[0.08] bg-white/[0.04] text-[#f4f3f6] hover:border-[#C9A7F5]/40'
                    )}
                  >
                    <span className="inline-flex items-center gap-2 font-mono">
                      <MessageCircle className={cn('w-3.5 h-3.5', light ? 'text-[#6c4ed9]' : 'text-[#FCE08B]')} />
                      {item.label}
                    </span>
                    <span className={cn('text-[10px] font-semibold', light ? 'text-[#6c4ed9]' : 'text-[#C9A7F5]')}>
                      Chat →
                    </span>
                  </a>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setSupportOpen((v) => !v)}
          className="inline-flex items-center gap-2 rounded-full tf-gradient-pill px-3.5 py-2 text-xs font-bold shadow-lg cursor-pointer transition"
          aria-label="Open WhatsApp Support"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Support</span>
        </motion.button>
      </div>
    </div>
  )
}
