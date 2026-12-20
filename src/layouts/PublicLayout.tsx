import React, { useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  BarChart2,
  BookOpen,
  Download,
  Home,
  Image as ImageIcon,
  ListOrdered,
  LogIn,
  Menu,
  MessageSquare,
  User,
  Users,
  X,
} from 'lucide-react'
import { LenisProvider, ScrollProgressBar } from '@/components/motion/MotionPrimitives'
import { ThanafusLogo } from '@/components/ThanafusLogo'
import { useFestStore } from '@/store/useFestStore'
import { isLocalHostEnvironment } from '@/utils/hostGuard'
import { cn } from '@/utils/cn'

const PUBLIC_NAV = [
  { label: 'Home', to: '/', icon: Home },
  { label: 'Teams', to: '/colleges', icon: Users },
  { label: 'Scoreboard', to: '/leaderboard', icon: ListOrdered },
  { label: 'Results', to: '/results', icon: BarChart2 },
  { label: 'Candidate', to: '/candidate', icon: User },
  { label: 'Downloads', to: '/downloads', icon: Download },
  { label: 'Gallery', to: '/gallery', icon: ImageIcon },
  { label: 'About', to: '/about', icon: BookOpen },
  { label: 'Contact', to: '/contact', icon: MessageSquare },
]

export const PublicLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { pathname } = useLocation()
  const authenticatedRole = useFestStore((s) => s.authenticatedRole)
  const isLocal = isLocalHostEnvironment()
  const navItems = isLocal ? PUBLIC_NAV : PUBLIC_NAV.filter((item) => item.to !== '/')
  const dashboardTo =
    authenticatedRole === 'super_admin'
      ? '/admin'
      : authenticatedRole === 'college_leader'
        ? '/leader'
        : authenticatedRole === 'judge'
          ? '/judge'
          : authenticatedRole === 'media_team'
            ? '/media'
            : authenticatedRole === 'coordinator'
              ? '/coordinator'
              : '/participant'

  return (
    <LenisProvider>
      <div className="min-h-screen flex flex-col bg-[#131216] text-[#F5F2EA]">
        <ScrollProgressBar />

        {/* Sleek Dark-Navy THANAFUS 7.0 Navbar */}
        <header className="sticky top-0 z-40 bg-[#111015]/95 backdrop-blur-xl border-b border-white/10 shadow-lg">
          <nav
            aria-label="Primary Navigation"
            className="mx-auto max-w-[1400px] px-4 sm:px-6 h-16 flex items-center justify-between gap-3"
          >
            <Link to={isLocal ? '/' : authenticatedRole ? dashboardTo : '/login'} className="shrink-0 flex items-center">
              <ThanafusLogo size="sm" />
            </Link>

            <div className="hidden xl:flex items-center gap-0.5">
              {navItems.map((item) => {
                const active = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)
                const Icon = item.icon
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cn(
                      'px-2.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap',
                      active
                        ? 'bg-[#1D9FD8]/20 text-[#38BDF8] border border-[#1D9FD8]/35'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {authenticatedRole && (
                <Link
                  to={dashboardTo}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-2 text-xs font-semibold text-white transition"
                >
                  <User className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Dashboard</span>
                </Link>
              )}
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E85432] hover:bg-[#d14727] text-white px-4 py-2 text-xs font-bold shadow transition"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Login</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="xl:hidden rounded-xl p-2 bg-white/10 border border-white/15 text-white cursor-pointer"
                aria-label="Toggle menu"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </nav>

          {/* Mobile Drawer */}
          <AnimatePresence>
            {mobileOpen && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="xl:hidden px-4 pb-4 pt-2 border-t border-white/10 grid grid-cols-2 sm:grid-cols-3 gap-2 bg-[#111015]"
              >
                {navItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className="px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-200 hover:bg-white/10 flex items-center gap-2"
                    >
                      <Icon className="w-4 h-4 text-[#38BDF8]" />
                      <span>{item.label}</span>
                    </Link>
                  )
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        <main className="flex-1">
          <Outlet />
        </main>

        <footer className="border-t border-white/10 bg-[#111015] py-8 px-4 sm:px-6 text-center text-xs text-slate-400">
          <div className="max-w-[1220px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="font-bold text-white">THANAFUS 7.0 — Inter-Collegiate Fest 2026–27</span>
            <span className="text-[#38BDF8] font-semibold">Unlimited Data : 1G Support</span>
          </div>
          <div className="max-w-[1220px] mx-auto mt-4 text-[11px] leading-relaxed text-slate-500">
            Developed by{' '}
            <a
              href="https://afvan.pages.dev/"
              target="_blank"
              rel="noopener"
              className="text-slate-400 underline underline-offset-2 transition-colors hover:text-white"
            >
              Afvan
            </a>
          </div>
        </footer>
      </div>
    </LenisProvider>
  )
}
