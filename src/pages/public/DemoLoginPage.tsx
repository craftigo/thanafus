import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { INITIAL_COLLEGES } from '@/data/mock/colleges'

const ADMIN_USERNAME = 'admin'
const ADMIN_PASSWORD = 'Thanafus@#111%'

export const DemoLoginPage: React.FC = () => {
  const navigate = useNavigate()
  const authenticatedRole = useFestStore((s) => s.authenticatedRole)
  const authenticatedUsername = useFestStore((s) => s.authenticatedUsername)
  const lockedCollegeSession = useFestStore((s) => s.lockedCollegeSession)
  const colleges = useFestStore((s) => s.colleges)
  const judges = useFestStore((s) => s.judges)
  const loginAdminSession = useFestStore((s) => s.loginAdminSession)
  const loginCollegeSession = useFestStore((s) => s.loginCollegeSession)
  const loginJudgeSession = useFestStore((s) => s.loginJudgeSession)
  const logoutSession = useFestStore((s) => s.logoutSession)
  const showToast = useFestStore((s) => s.showToast)

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  const activeLockedCollege = lockedCollegeSession
    ? (colleges.find((c) => c.id === lockedCollegeSession) ??
      INITIAL_COLLEGES.find((c) => c.id === lockedCollegeSession))
    : undefined

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanInput = identifier.trim()
    const cleanPass = password.trim()

    if (!cleanInput || !cleanPass) {
      setLoginError('Please enter your username/email and password.')
      return
    }

    // 1. Official Super Admin Login
    if (cleanInput.toLowerCase() === ADMIN_USERNAME && cleanPass === ADMIN_PASSWORD) {
      setLoginError(null)
      loginAdminSession(ADMIN_USERNAME)
      showToast('Signed in as Super Admin')
      navigate('/admin')
      return
    }

    // 2. Official College Leader Login (DSAHFZ001..DSAHFZ040)
    const upperUser = cleanInput.toUpperCase()
    const matched =
      INITIAL_COLLEGES.find(
        (c) =>
          (c.username?.toUpperCase() === upperUser ||
            (c.leaderEmail && c.leaderEmail.toLowerCase() === cleanInput.toLowerCase())) &&
          c.password === cleanPass
      ) ??
      colleges.find(
        (c) =>
          (c.username?.toUpperCase() === upperUser ||
            (c.leaderEmail && c.leaderEmail.toLowerCase() === cleanInput.toLowerCase())) &&
          c.password === cleanPass
      )

    if (matched) {
      setLoginError(null)
      loginCollegeSession(matched.id)
      showToast(`Signed in as ${matched.shortName} (${matched.username})`)
      navigate('/leader')
      return
    }

    // 3. Official Judge Login (created in Admin -> Manage Judges)
    const matchedJudge = judges.find(
      (j) =>
        j.email &&
        j.password &&
        j.email.trim().toLowerCase() === cleanInput.toLowerCase() &&
        j.password === cleanPass
    )
    if (matchedJudge) {
      setLoginError(null)
      loginJudgeSession(matchedJudge.id, matchedJudge.name)
      showToast(`Signed in as Judge ${matchedJudge.name}`)
      navigate('/judge')
      return
    }

    setLoginError('Invalid username/email or password.')
  }

  const dashboardRoute =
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
    <section className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-[#070D1F]">
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: 'radial-gradient(rgba(56, 189, 248, 0.28) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {authenticatedRole ? (
        <div className="relative w-full max-w-md rounded-3xl border border-[#1D9FD8]/30 bg-[#0B1430]/95 p-7 sm:p-8 shadow-2xl space-y-5 text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-[#1D9FD8]/15 border border-[#1D9FD8]/30 flex items-center justify-center text-[#38BDF8]">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-widest text-[#38BDF8]">
              Active Session
            </p>
            <h1 className="font-heading text-2xl font-extrabold text-white">
              {activeLockedCollege ? activeLockedCollege.name : authenticatedUsername || 'Super Admin'}
            </h1>
            <p className="text-xs text-slate-400">
              {activeLockedCollege
                ? `College Leader (${activeLockedCollege.username})`
                : 'THANAFUS 7.0 Official Control Portal'}
            </p>
          </div>
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => navigate(dashboardRoute)}
              className="w-full rounded-xl bg-gradient-to-r from-[#0284C7] to-[#2563EB] hover:brightness-110 text-white font-bold text-xs py-3.5 cursor-pointer transition"
            >
              Open Dashboard →
            </button>
            <button
              type="button"
              onClick={() => logoutSession()}
              className="w-full rounded-xl border border-[#E45231]/40 text-[#FF6B4A] hover:bg-[#E45231]/10 font-bold text-xs py-3 flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="relative w-full max-w-[440px] rounded-3xl border border-white/10 bg-[#0B1430]/95 p-7 sm:p-9 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto w-14 h-14 rounded-full bg-[#1D9FD8]/15 border border-[#1D9FD8]/30 flex items-center justify-center text-[#38BDF8]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-white">
              Official Sign In
            </h1>
            <p className="text-xs text-slate-400">
              THANAFUS 7.0 • Enter your official username or email and password
            </p>
          </div>

          <form onSubmit={handleSignIn} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                Email or Username
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value)
                    if (loginError) setLoginError(null)
                  }}
                  placeholder="Enter username or email..."
                  className="w-full rounded-xl border border-white/15 bg-[#121D3A] pl-10 pr-4 py-3 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (loginError) setLoginError(null)
                  }}
                  placeholder="Enter password..."
                  className="w-full rounded-xl border border-white/15 bg-[#121D3A] pl-10 pr-10 py-3 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#38BDF8]"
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
            </div>

            {loginError && (
              <p className="text-xs font-medium text-[#FF6B4A] bg-[#E45231]/10 border border-[#E45231]/30 rounded-xl px-3.5 py-2.5">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-[#0284C7] to-[#2563EB] hover:brightness-110 text-white font-bold text-sm py-3.5 flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          </form>
        </div>
      )}
    </section>
  )
}
