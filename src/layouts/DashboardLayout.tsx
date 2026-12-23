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
import type { DemoRole } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { BrandLockup } from '@/components/BrandLockup'
import { isLocalHostEnvironment } from '@/utils/hostGuard'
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
    { label: 'ID & Certs', to: '/leader/certificates', icon: CreditCard, section: 'Support' },
  ],
  judge: [
    { label: 'Events', to: '/judge', icon: LayoutDashboard },
    { label: 'Scoring', to: '/judge/scoring', icon: Gavel },
    { label: 'History', to: '/judge/history', icon: FileText },
  ],
  media_team: [
    { label: 'Home', to: '/media', icon: LayoutDashboard, section: 'Studio' },
    { label: 'Gallery', to: '/media/gallery', icon: Camera, section: 'Studio' },
    { label: 'News', to: '/media/news', icon: FileText, section: 'Studio' },
    { label: 'Coverage', to: '/media/coverage', icon: BarChart3, section: 'Studio' },
  ],
  coordinator: [
    { label: 'Home', to: '/coordinator', icon: LayoutDashboard, section: 'Ground Ops' },
    { label: 'Tasks', to: '/coordinator/tasks', icon: CheckSquare, section: 'Ground Ops' },
    { label: 'Check-In', to: '/coordinator/checkin', icon: QrCode, section: 'Ground Ops' },
    { label: 'Stages', to: '/coordinator/stages', icon: Calendar, section: 'Ground Ops' },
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
    { label: 'Gallery', to: '/media/gallery', icon: Camera },
    { label: 'News', to: '/media/news', icon: FileText },
    { label: 'Coverage', to: '/media/coverage', icon: BarChart3 },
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
  const navGroups = groupNavItems(navItems)
  const bottomTabs = MOBILE_BOTTOM_TABS[role]
  const hideSidebar = role === 'judge'
  const currentNav = navItems.find((item) => item.to === pathname)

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
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b' && !hideSidebar) {
        e.preventDefault()
        setCollapsed((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hideSidebar])

  // The sign-in screen and portalled menus render outside this tree, so the brand light
  // theme is mirrored onto <body> for them.
  useEffect(() => {
    document.body.classList.toggle('tf-theme-light', light)
    return () => document.body.classList.remove('tf-theme-light')
  }, [light])

  const filteredCmd = navItems.filter((n) => n.label.toLowerCase().includes(cmdQuery.toLowerCase()))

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
              ? 'bg-[#F4F5F9]/92 border-[#231F20]/[0.09] backdrop-blur-xl'
              : 'bg-[#121116]/90 border-white/[0.065] backdrop-blur-xl'
          )}
        >
          <div
            className={cn(
              'h-16 px-4 flex items-center justify-between border-b shrink-0',
              light ? 'border-[#231F20]/[0.08]' : 'border-white/[0.06]'
            )}
          >
            {!collapsed && (
              <Link
                to={isLocal ? '/' : ROLE_LABELS[role].home}
                className={cn(
                  'text-[11px] font-semibold uppercase tracking-[0.14em] truncate',
                  light ? 'text-[#2B388E]' : 'text-[#B7C0F2]'
                )}
              >
                {ROLE_LABELS[role].title}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className={cn(
                'rounded-xl p-1.5 cursor-pointer transition',
                collapsed && 'mx-auto',
                light
                  ? 'text-[#5C5B63] hover:bg-[#EEF0F6] hover:text-[#231F20]'
                  : 'text-[#5C5B63] hover:bg-white/[0.07] hover:text-white'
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
                      light ? 'text-[#83828C]' : 'text-[#6B6A73]'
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
                          ? 'text-[#231F20] font-semibold'
                          : light
                            ? 'text-[#4A4A52] hover:text-[#231F20] hover:bg-[#EDEFF5]/80'
                            : 'text-[#5C5B63] hover:text-[#2F3038] hover:bg-white/[0.05]'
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
                          active ? 'text-[#231F20]' : ''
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
              light ? 'border-[#231F20]/[0.08]' : 'border-white/[0.06]'
            )}
          >
            <Link
              to={isLocal ? '/' : '/candidate'}
              className={cn(
                'flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors',
                collapsed && 'justify-center px-0',
                light
                  ? 'text-[#4A4A52] hover:bg-[#EDEFF5]'
                  : 'text-[#5C5B63] hover:text-white hover:bg-white/[0.05]'
              )}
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
              className={cn(
                'w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#C13C1B] hover:bg-[#EF4E26]/10 cursor-pointer transition-colors',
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
        {/* Top bar — carries the fest's two official logos (brand guideline: wordmark first) */}
        <header
          className={cn(
            'z-30 border-b px-3 py-2 sm:px-6 sm:py-3 backdrop-blur-xl',
            light
              ? 'bg-[#F7F8FC]/92 border-[#231F20]/[0.08]'
              : 'bg-[#0d0c0f]/82 border-white/[0.06]'
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              className={cn(
                'lg:hidden rounded-xl p-2 border cursor-pointer shrink-0',
                light ? 'border-[#231F20]/15 bg-[#FFFFFF] text-[#231F20]' : 'border-white/[0.1] bg-white/[0.04] text-[#3A3A40]'
              )}
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="lg:hidden">
              <BrandLockup variant="wordmark" />
            </span>
            <span className="hidden lg:block">
              <BrandLockup variant="pair" />
            </span>
            <div className="hidden xl:flex items-center gap-2 text-xs min-w-0">
              <span
                className={cn(
                  'hidden sm:inline font-medium',
                  light ? 'text-[#83828C]' : 'text-[#5C5B63]'
                )}
              >
                {ROLE_LABELS[role].title}
              </span>
              {currentNav && (
                <>
                  <span className={cn('hidden sm:inline opacity-40')}>/</span>
                  <span className={cn('font-semibold truncate text-sm sm:text-xs', light ? 'text-[#231F20]' : 'text-[#f4f3f6]')}>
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
                  ? 'border-[#231F20]/12 bg-[#FFFFFF] text-[#5C5B63] hover:text-[#231F20]'
                  : 'border-white/[0.09] bg-white/[0.04] text-[#5C5B63] hover:text-[#2F3038]'
              )}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search...</span>
              <kbd
                className={cn(
                  'ml-1 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px]',
                  light ? 'bg-[#EDEFF5] text-[#5C5B63]' : 'bg-white/[0.08] text-[#5C5B63]'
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
                  navigate('/login')
                }}
                className="rounded-full border border-[#EF4E26]/30 bg-[#EF4E26]/10 hover:bg-[#EF4E26]/15 px-3 py-1.5 text-xs font-semibold text-[#C13C1B] cursor-pointer transition"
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
                  ? 'border-[#231F20]/12 bg-[#FFFFFF] text-[#3A3A40] hover:bg-[#EDEFF5]'
                  : 'border-white/[0.09] bg-white/[0.04] text-[#4A4A52] hover:bg-white/[0.08]'
              )}
              aria-label="Notifications"
            >
              <Bell className="w-3.5 h-3.5" />
              {announcements.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#2B388E]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setDashboardTheme(light ? 'dark' : 'light')}
              className={cn(
                'rounded-full border p-2 cursor-pointer transition',
                light
                  ? 'border-[#231F20]/12 bg-[#FFFFFF] text-[#3A3A40] hover:bg-[#EDEFF5]'
                  : 'border-white/[0.09] bg-white/[0.04] text-[#B26A0B] hover:bg-white/[0.08]'
              )}
              aria-label="Toggle dashboard theme"
              title="Toggle Soft Light / Dark"
            >
              {light ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
          </div>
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
            ? 'bg-[#F4F5F9]/95 border-[#231F20]/[0.1]'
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
                      ? 'text-[#6B6A73]'
                      : 'text-[#5C5B63]'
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
                light ? 'text-[#6B6A73]' : 'text-[#5C5B63]'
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
                'relative z-10 w-80 max-w-[88vw] p-3 flex flex-col h-full border-r',
                light ? 'bg-[#F4F5F9] border-[#231F20]/10 text-[#231F20]' : 'bg-[#121116] border-white/[0.08] text-[#f4f3f6]'
              )}
            >
              <div className={cn('pb-3 border-b', light ? 'border-[#231F20]/10' : 'border-white/[0.08]')}>
                <div className="flex items-start justify-between gap-2">
                  <BrandLockup variant="stack" />
                  <button type="button" onClick={() => setMobileMenu(false)} className="p-1.5 rounded-lg hover:bg-current/10 cursor-pointer shrink-0">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 py-4 space-y-4 overflow-y-auto sidebar-scroll">
                {navGroups.map((group) => (
                  <div key={group.section || 'default'} className="space-y-0.5">
                    {group.section && (
                      <p className={cn('px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider', light ? 'text-[#83828C]' : 'text-[#6B6A73]')}>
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
                                ? 'text-[#4A4A52] hover:bg-[#EDEFF5]'
                                : 'text-[#5C5B63] hover:bg-white/[0.05] hover:text-[#2F3038]'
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
                  navigate('/login')
                }}
                className="mt-2 flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-[#C13C1B] hover:bg-[#EF4E26]/10 cursor-pointer"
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
                light ? 'border-[#231F20]/15 bg-[#F4F5F9]' : 'border-white/[0.1] bg-white/[0.04]'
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
                  light ? 'hover:bg-[#EDEFF5]' : 'hover:bg-white/[0.06]'
                )}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="w-4 h-4 text-[#2B388E]" />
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
                  light ? 'border-[#231F20]/10 bg-[#F7F8FC]' : 'border-white/[0.07] bg-white/[0.03]'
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
                  ? 'bg-[#FFFFFF]/98 border-[#231F20]/15 text-[#231F20] backdrop-blur-xl'
                  : 'bg-[#1a181f]/98 border-white/[0.12] text-[#f4f3f6] backdrop-blur-xl'
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className={cn('text-xs font-semibold', light ? 'text-[#2B388E]' : 'text-[#2B388E]')}>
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
                        ? 'border-[#231F20]/10 bg-[#F7F8FC] text-[#231F20] hover:border-[#2B388E]/50'
                        : 'border-white/[0.08] bg-white/[0.04] text-[#f4f3f6] hover:border-[#2B388E]/40'
                    )}
                  >
                    <span className="inline-flex items-center gap-2 font-mono">
                      <MessageCircle className={cn('w-3.5 h-3.5', light ? 'text-[#2B388E]' : 'text-[#B26A0B]')} />
                      {item.label}
                    </span>
                    <span className={cn('text-[10px] font-semibold', light ? 'text-[#2B388E]' : 'text-[#2B388E]')}>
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
