import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { syncFestStateFromSupabase, useFestStore } from '@/store/useFestStore'
import { INITIAL_COLLEGES } from '@/data/mock/colleges'
import { isSupabaseConfigured } from '@/utils/supabase'
import { hasSupabaseSession, signInAdmin, signInCollege, signInJudge, signOutSupabase } from '@/lib/supabaseAuth'
import { CustomSelect } from '@/components/ui/CustomSelect'

const ADMIN_USERNAME = 'admin'
const LOCKED_MESSAGE = 'Too many wrong attempts. This account is locked for 15 minutes.'
const DEVICE_ID_KEY = 'thanafus_device_id'

const getDeviceId = (): string => {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY)
    if (existing) return existing
    const created = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    localStorage.setItem(DEVICE_ID_KEY, created)
    return created
  } catch {
    return 'dev-browser'
  }
}

export const DemoLoginPage: React.FC = () => {
  const navigate = useNavigate()
  const authenticatedRole = useFestStore((s) => s.authenticatedRole)
  const authenticatedUsername = useFestStore((s) => s.authenticatedUsername)
  const lockedCollegeSession = useFestStore((s) => s.lockedCollegeSession)
  const colleges = useFestStore((s) => s.colleges)
  const passwordResetRequests = useFestStore((s) => s.passwordResetRequests)
  const loginAdminSession = useFestStore((s) => s.loginAdminSession)
  const loginCollegeSession = useFestStore((s) => s.loginCollegeSession)
  const loginJudgeSession = useFestStore((s) => s.loginJudgeSession)
  const loginMediaSession = useFestStore((s) => s.loginMediaSession)
  const loginParticipantSession = useFestStore((s) => s.loginParticipantSession)
  const mediaAccessCode = useFestStore((s) => s.mediaAccessCode)
  const participants = useFestStore((s) => s.participants)
  const logoutSession = useFestStore((s) => s.logoutSession)
  const requestPasswordReset = useFestStore((s) => s.requestPasswordReset)
  const showToast = useFestStore((s) => s.showToast)

  // A role kept in this browser is not a sign-in. The page must know whether the
  // shared database is actually reachable before it offers "Open Dashboard", because
  // that dashboard would only show this browser's own saved copy.
  const [sharedSession, setSharedSession] = useState<boolean | null>(null)
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setSharedSession(false)
      return
    }
    let alive = true
    const check = () => {
      hasSupabaseSession().then((ok) => {
        if (alive) setSharedSession(ok)
      })
    }
    check()
    const timer = window.setInterval(check, 5000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [])

  const [deviceId] = useState(() => getDeviceId())
  const [dismissedNotifIds, setDismissedNotifIds] = useState<string[]>([])

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  const [forgotMode, setForgotMode] = useState(false)
  const [resetCollegeId, setResetCollegeId] = useState(() => (colleges[0]?.id ?? INITIAL_COLLEGES[0]?.id ?? ''))
  const [resetNewPass, setResetNewPass] = useState('')
  const [resetConfirmPass, setResetConfirmPass] = useState('')
  const [resetError, setResetError] = useState<string | null>(null)
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null)

  const allCollegesList = colleges.length > 0 ? colleges : INITIAL_COLLEGES
  const deviceNotification = passwordResetRequests.find(
    (r) => r.deviceId === deviceId && !dismissedNotifIds.includes(r.id)
  )

  const activeLockedCollege = lockedCollegeSession
    ? (colleges.find((c) => c.id === lockedCollegeSession) ??
      INITIAL_COLLEGES.find((c) => c.id === lockedCollegeSession))
    : undefined

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanInput = identifier.trim()
    const cleanPass = password.trim()

    if (!cleanInput || !cleanPass) {
      setLoginError('Please enter your username/email and password.')
      return
    }

    // Media team and participants never need a database account: the media code and a
    // chest number plus college code are checked here, before anything else runs.
    // 4. Media team: the shared code the admin sets in Users & Roles.
    if (mediaAccessCode && cleanInput.toLowerCase() === 'media' && cleanPass === mediaAccessCode) {
      setLoginError(null)
      loginMediaSession('Media Team')
      showToast('Signed in as Media Team')
      navigate('/media')
      return
    }

    // 5. Participant: chest number plus the college code, so a student never needs
    //    an account of their own. The leader enters them; this only opens their card.
    const person = participants.find(
      (each) => each.chestNumber.trim().toUpperCase() === cleanInput.toUpperCase(),
    )
    const ownCollege = person ? colleges.find((c) => c.id === person.collegeId) : undefined
    if (person && ownCollege && (ownCollege.code ?? '').trim().toUpperCase() === cleanPass.toUpperCase()) {
      setLoginError(null)
      loginParticipantSession(person.id)
      showToast(`Signed in as ${person.fullName} (Chest ${person.chestNumber})`)
      navigate('/participant')
      return
    }

    // Without Supabase there is nothing to sign in against, so this build runs the
    // local demo: the admin password comes from VITE_DEV_ADMIN_PASSWORD, never the bundle.
    if (!isSupabaseConfigured) {
      const devAdminPassword = (import.meta.env.VITE_DEV_ADMIN_PASSWORD as string | undefined) ?? ''
      if (cleanInput.toLowerCase() === ADMIN_USERNAME && devAdminPassword && cleanPass === devAdminPassword) {
        setLoginError(null)
        loginAdminSession(ADMIN_USERNAME)
        showToast('Signed in as Super Admin (local demo mode)')
        navigate('/admin')
        return
      }
      const demoCollege = colleges.find(
        (c) => c.username?.toUpperCase() === cleanInput.toUpperCase() || c.leaderEmail?.toLowerCase() === cleanInput.toLowerCase()
      )
      if (demoCollege) {
        setLoginError(null)
        loginCollegeSession(demoCollege.id)
        showToast(`Signed in as ${demoCollege.shortName} (local demo mode, no password check)`)
        navigate('/leader')
        return
      }
      setLoginError('Local demo mode: set VITE_DEV_ADMIN_PASSWORD in .env to sign in as admin.')
      return
    }

    // 1. Official Super Admin Login
    if (cleanInput.toLowerCase() === ADMIN_USERNAME) {
      if (await signInAdmin(cleanPass)) {
        setLoginError(null)
        loginAdminSession(ADMIN_USERNAME)
        await syncFestStateFromSupabase(true)
        showToast('Signed in as Super Admin')
        navigate('/admin')
        return
      }
      setLoginError('Invalid username/email or password.')
      return
    }

    // 2. Official College Leader Login (DSAHFZ001..DSAHFZ040).
    // The password is checked by the leader_login() function in the database, never here.
    const leader = await signInCollege(cleanInput, cleanPass)
    if (leader.status === 'locked') {
      setLoginError(LOCKED_MESSAGE)
      return
    }
    if (leader.status === 'ok') {
      const identity = leader.identity
      setLoginError(null)
      loginCollegeSession(identity.id)
      await syncFestStateFromSupabase(true)
      const college = colleges.find((c) => c.id === identity.id)
      showToast(`Signed in as ${college?.shortName ?? identity.name ?? identity.username} (${identity.username})`)
      navigate('/leader')
      return
    }

    // 3. Official Judge Login (created in Admin -> Manage Judges)
    const judge = await signInJudge(cleanInput, cleanPass)
    if (judge.status === 'locked') {
      setLoginError(LOCKED_MESSAGE)
      return
    }
    if (judge.status === 'ok') {
      setLoginError(null)
      loginJudgeSession(judge.identity.id, judge.identity.name ?? 'Judge')
      await syncFestStateFromSupabase(true)
      showToast(`Signed in as Judge ${judge.identity.name ?? ''}`.trim())
      navigate('/judge')
      return
    }

    setLoginError('Invalid username/email or password.')
  }

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setResetError(null)
    setResetSuccessMsg(null)

    const cleanNewPwd = resetNewPass.trim()
    const cleanConfirm = resetConfirmPass.trim()
    const selectedCollege = allCollegesList.find((c) => c.id === resetCollegeId)

    if (!selectedCollege) {
      setResetError('Please select your college name.')
      return
    }
    if (cleanNewPwd.length < 4) {
      setResetError('New password must be at least 4 characters.')
      return
    }
    if (cleanNewPwd !== cleanConfirm) {
      setResetError('New passwords do not match.')
      return
    }

    requestPasswordReset({
      targetType: 'college',
      targetId: selectedCollege.id,
      username: selectedCollege.username || selectedCollege.code,
      displayName: selectedCollege.name,
      deviceId,
      requestedPassword: cleanNewPwd,
    })
    setResetSuccessMsg(
      `Reset request sent for ${selectedCollege.name} (${selectedCollege.username || selectedCollege.code}). Once Super Admin approves it, you will receive a notification on this device and can sign in with your new password.`
    )
    setResetNewPass('')
    setResetConfirmPass('')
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

  // A local role with no shared session: the dashboard would show this browser's own
  // copy, so the page asks for the real sign-in instead of offering it.
  const localOnly = Boolean(authenticatedRole) && isSupabaseConfigured && sharedSession === false

  return (
    <section className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-[#131216]">
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: 'radial-gradient(rgba(56, 189, 248, 0.28) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {authenticatedRole && !localOnly ? (
        <div className="relative w-full max-w-md rounded-3xl border border-[#1D9FD8]/30 bg-[#17161B]/95 p-7 sm:p-8 shadow-2xl space-y-5 text-center">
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
                ? `College Leader (${activeLockedCollege.username || activeLockedCollege.code})`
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
              onClick={() => {
                void signOutSupabase()
                logoutSession()
              }}
              className="w-full rounded-xl border border-[#E45231]/40 text-[#FF6B4A] hover:bg-[#E45231]/10 font-bold text-xs py-3 flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      ) : forgotMode ? (
        <div className="relative w-full max-w-[440px] rounded-3xl border border-white/10 bg-[#17161B]/95 p-7 sm:p-9 shadow-2xl space-y-6">
          <button
            type="button"
            onClick={() => {
              setForgotMode(false)
              setResetError(null)
              setResetSuccessMsg(null)
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </button>

          <div className="text-center space-y-2">
            <div className="mx-auto w-14 h-14 rounded-full bg-[#F5A623]/15 border border-[#F5A623]/30 flex items-center justify-center text-[#F5A623]">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="font-heading text-2xl font-extrabold text-white">
              Forgot Password
            </h1>
            <p className="text-xs text-slate-400">
              Select your College Name and enter your new password. Once Super Admin approves, you will get a notification on this device.
            </p>
          </div>

          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                Select College Name
              </label>
              <CustomSelect
                value={resetCollegeId}
                onChange={(val) => {
                  setResetCollegeId(val)
                  if (resetError) setResetError(null)
                }}
                ariaLabel="Select College Name"
                className="w-full"
                options={allCollegesList.map((c) => ({
                  value: c.id,
                  label: `${c.name} (${c.code})`,
                  group: c.district,
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  value={resetNewPass}
                  onChange={(e) => {
                    setResetNewPass(e.target.value)
                    if (resetError) setResetError(null)
                  }}
                  placeholder="Enter new password (min 4 chars)"
                  className="w-full rounded-xl border border-white/15 bg-[#121D3A] pl-10 pr-4 py-3 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  value={resetConfirmPass}
                  onChange={(e) => {
                    setResetConfirmPass(e.target.value)
                    if (resetError) setResetError(null)
                  }}
                  placeholder="Re-enter new password"
                  className="w-full rounded-xl border border-white/15 bg-[#121D3A] pl-10 pr-4 py-3 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>

            {resetError && (
              <p className="text-xs font-medium text-[#FF6B4A] bg-[#E45231]/10 border border-[#E45231]/30 rounded-xl px-3.5 py-2.5">
                {resetError}
              </p>
            )}

            {resetSuccessMsg && (
              <div className="text-xs font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-3 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>{resetSuccessMsg}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-[#F5A623] to-[#E45231] hover:brightness-110 text-[#111015] font-extrabold text-sm py-3.5 flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
            >
              <KeyRound className="w-4 h-4" />
              <span>Send Password Reset Request</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="relative w-full max-w-[440px] rounded-3xl border border-white/10 bg-[#17161B]/95 p-7 sm:p-9 shadow-2xl space-y-6">
          {localOnly && (
            <div className="rounded-2xl border border-[#F4A629]/50 bg-[#F4A629]/10 p-3.5 text-[11px] font-semibold leading-relaxed text-[#F4A629] space-y-1.5">
              <p>
                This browser is signed out of the shared database, so it is showing its own saved
                copy. Sign in below to load the live numbers.
              </p>
              <button
                type="button"
                onClick={() => navigate(dashboardRoute)}
                className="underline underline-offset-2 cursor-pointer"
              >
                Continue with this browser's saved copy
              </button>
            </div>
          )}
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
            <p className="text-[11px] leading-relaxed text-slate-500">
              Admin: <span className="text-slate-300">admin</span> and your password.
              College leader: <span className="text-slate-300">DSAHFZ001</span> and your password.
              Judge: your email and password.
              Media team: <span className="text-slate-300">media</span> and the team code.
              Participant: your chest number and your college code.
            </p>
          </div>

          {deviceNotification && (
            <div
              className={
                deviceNotification.status === 'approved'
                  ? 'rounded-2xl border border-emerald-500/40 bg-emerald-500/15 p-3.5 text-xs text-emerald-200 space-y-2'
                  : deviceNotification.status === 'dismissed'
                    ? 'rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3.5 text-xs text-rose-200 space-y-2'
                    : 'rounded-2xl border border-[#F5A623]/40 bg-[#F5A623]/10 p-3.5 text-xs text-amber-200 space-y-1'
              }
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  {deviceNotification.status === 'approved' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : deviceNotification.status === 'dismissed' ? (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  ) : (
                    <Bell className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-bold">
                      {deviceNotification.status === 'approved'
                        ? `Password Approved — ${deviceNotification.displayName}`
                        : deviceNotification.status === 'dismissed'
                          ? `Request Dismissed — ${deviceNotification.displayName}`
                          : `Pending Admin Approval — ${deviceNotification.displayName}`}
                    </p>
                    <p className="opacity-85 mt-0.5">
                      {deviceNotification.status === 'approved'
                        ? `Your new password is now active. Sign in with username ${deviceNotification.username}.`
                        : deviceNotification.status === 'dismissed'
                          ? 'Your password reset request was dismissed by Super Admin.'
                          : `Waiting for Super Admin approval for ${deviceNotification.username}.`}
                    </p>
                  </div>
                </div>
                {deviceNotification.status !== 'pending' && (
                  <button
                    type="button"
                    onClick={() => setDismissedNotifIds((prev) => [...prev, deviceNotification.id])}
                    className="text-[11px] opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    Hide
                  </button>
                )}
              </div>
              {deviceNotification.status === 'approved' && (
                <button
                  type="button"
                  onClick={() => {
                    setIdentifier(deviceNotification.username)
                    setDismissedNotifIds((prev) => [...prev, deviceNotification.id])
                  }}
                  className="rounded-lg bg-emerald-500 text-[#111015] px-3 py-1 text-[11px] font-extrabold cursor-pointer"
                >
                  Fill Username ({deviceNotification.username})
                </button>
              )}
            </div>
          )}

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
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetError(null)
                    setResetSuccessMsg(null)
                    setForgotMode(true)
                  }}
                  className="text-xs font-semibold text-[#38BDF8] hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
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
