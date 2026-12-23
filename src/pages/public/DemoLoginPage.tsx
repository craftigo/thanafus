import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
} from 'lucide-react'
import { syncFestStateFromSupabase, useFestStore } from '@/store/useFestStore'
import { INITIAL_COLLEGES } from '@/data/mock/colleges'
import { isSupabaseConfigured } from '@/utils/supabase'
import { hasSupabaseSession, signInAdmin, signInCollege, signInJudge, signOutSupabase } from '@/lib/supabaseAuth'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { BrandLockup } from '@/components/BrandLockup'

const ADMIN_USERNAME = 'admin'
const LOCKED_MESSAGE = 'Too many wrong attempts. This account is locked for 15 minutes.'

export const DemoLoginPage: React.FC = () => {
  const navigate = useNavigate()
  const authenticatedRole = useFestStore((s) => s.authenticatedRole)
  const authenticatedUsername = useFestStore((s) => s.authenticatedUsername)
  const lockedCollegeSession = useFestStore((s) => s.lockedCollegeSession)
  const colleges = useFestStore((s) => s.colleges)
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

  useEffect(() => {
    document.body.classList.add('tf-theme-light')
    return () => document.body.classList.remove('tf-theme-light')
  }, [])

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  const [forgotMode, setForgotMode] = useState(false)
  const [resetCollegeId, setResetCollegeId] = useState(() => (colleges[0]?.id ?? INITIAL_COLLEGES[0]?.id ?? ''))
  const [resetSending, setResetSending] = useState(false)
  const [resetError, setResetError] = useState<string | null>(null)
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null)

  const allCollegesList = colleges.length > 0 ? colleges : INITIAL_COLLEGES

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

  /**
   * A college asks the Super Admin for a new password. The request is a row in the
   * database, so the admin sees it from any device; the college never types a password
   * here and nothing is promised to arrive on this device.
   */
  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (resetSending) return
    setResetError(null)
    setResetSuccessMsg(null)

    const selectedCollege = allCollegesList.find((c) => c.id === resetCollegeId)
    if (!selectedCollege) {
      setResetError('Please select your college name.')
      return
    }

    setResetSending(true)
    const result = await requestPasswordReset(selectedCollege.id)
    setResetSending(false)

    if (!result.ok) {
      setResetError(result.error ?? 'The request could not be sent. Try again.')
      return
    }

    const label = `${selectedCollege.name} (${selectedCollege.username || selectedCollege.code})`
    setResetSuccessMsg(
      result.alreadyPending
        ? `A request for ${label} is already waiting with the Super Admin. Your password has not changed yet — ask your college coordinator once the admin approves it.`
        : `Request sent to the Super Admin for ${label}. Your password has not changed yet: the admin will set a new one, and your college coordinator can then give it to you.`,
    )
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
    <section className="tf-dash-light relative min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center gap-6 px-4 py-12">
      {/* Brand guideline: wordmark first, theme logo second, both on a white panel. */}
      <BrandLockup variant="stack" />
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: 'radial-gradient(rgba(43, 56, 142, 0.16) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {authenticatedRole && !localOnly ? (
        <div className="relative w-full max-w-md rounded-3xl border border-[#2B388E]/25 bg-white p-7 sm:p-8 shadow-xl space-y-5 text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-[#2B388E]/10 border border-[#2B388E]/25 flex items-center justify-center text-[#2B388E]">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-widest text-[#2B388E]">
              Active Session
            </p>
            <h1 className="font-heading text-2xl font-extrabold text-[#231F20]">
              {activeLockedCollege ? activeLockedCollege.name : authenticatedUsername || 'Super Admin'}
            </h1>
            <p className="text-xs text-[#5C5B63]">
              {activeLockedCollege
                ? `College Leader (${activeLockedCollege.username || activeLockedCollege.code})`
                : 'THANAFUS 7.0 Official Control Portal'}
            </p>
          </div>
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => navigate(dashboardRoute)}
              className="w-full rounded-xl bg-gradient-to-r from-[#2B388E] to-[#1E2A78] hover:brightness-110 text-white font-bold text-xs py-3.5 cursor-pointer transition"
            >
              Open Dashboard →
            </button>
            <button
              type="button"
              onClick={() => {
                void signOutSupabase()
                logoutSession()
              }}
              className="w-full rounded-xl border border-[#EF4E26]/40 text-[#C13C1B] hover:bg-[#EF4E26]/10 font-bold text-xs py-3 flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      ) : forgotMode ? (
        <div className="relative w-full max-w-[440px] rounded-3xl border border-[#231F20]/10 bg-white p-7 sm:p-9 shadow-xl space-y-6">
          <button
            type="button"
            onClick={() => {
              setForgotMode(false)
              setResetError(null)
              setResetSuccessMsg(null)
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A4A52] hover:text-[#231F20] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </button>

          <div className="text-center space-y-2">
            <div className="mx-auto w-14 h-14 rounded-full bg-[#F5A21F]/15 border border-[#F5A21F]/35 flex items-center justify-center text-[#B26A0B]">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="font-heading text-2xl font-extrabold text-[#231F20]">
              Forgot Password
            </h1>
            <p className="text-xs text-[#5C5B63]">
              Select your College Name and send a request. The Super Admin sets the new password,
              so nothing changes until they do.
            </p>
          </div>

          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#4A4A52]">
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

            {resetError && (
              <p className="text-xs font-medium text-[#C13C1B] bg-[#EF4E26]/10 border border-[#EF4E26]/30 rounded-xl px-3.5 py-2.5">
                {resetError}
              </p>
            )}

            {resetSuccessMsg && (
              <div className="text-xs font-medium text-[#2B388E] bg-[#2B388E]/10 border border-[#2B388E]/30 rounded-xl px-3.5 py-3 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#2B388E]" />
                <span>{resetSuccessMsg}</span>
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-[#6B6A73]">
              The admin will set a new password for this college and hand it to your college
              coordinator. Ask them for it after the request is approved.
            </p>

            <button
              type="submit"
              disabled={resetSending}
              className="w-full rounded-xl bg-gradient-to-r from-[#F5A21F] to-[#EF4E26] hover:brightness-110 text-[#231F20] font-extrabold text-sm py-3.5 flex items-center justify-center gap-2 shadow-lg cursor-pointer transition disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4" />
              <span>{resetSending ? 'Sending…' : 'Send request to admin'}</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="relative w-full max-w-[440px] rounded-3xl border border-[#231F20]/10 bg-white p-7 sm:p-9 shadow-xl space-y-6">
          {localOnly && (
            <div className="rounded-2xl border border-[#F5A21F]/50 bg-[#F5A21F]/10 p-3.5 text-[11px] font-semibold leading-relaxed text-[#2B388E] space-y-1.5">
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
            <div className="mx-auto w-14 h-14 rounded-full bg-[#2B388E]/10 border border-[#2B388E]/25 flex items-center justify-center text-[#2B388E]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#231F20]">
              Official Sign In
            </h1>
            <p className="text-xs text-[#5C5B63]">
              THANAFUS 7.0 • Enter your official username or email and password
            </p>
            <p className="text-[11px] leading-relaxed text-[#6B6A73]">
              Admin: <span className="text-[#4A4A52]">admin</span> and your password.
              College leader: <span className="text-[#4A4A52]">DSAHFZ001</span> and your password.
              Judge: your email and password.
              Media team: <span className="text-[#4A4A52]">media</span> and the team code.
              Participant: your chest number and your college code.
            </p>
          </div>

          <form onSubmit={handleSignIn} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#4A4A52]">
                Email or Username
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#83828C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value)
                    if (loginError) setLoginError(null)
                  }}
                  placeholder="Enter username or email..."
                  className="w-full rounded-xl border border-[#231F20]/15 bg-white pl-10 pr-4 py-3 text-sm text-[#231F20] placeholder:text-[#83828C] focus:outline-none focus:border-[#2B388E]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#4A4A52]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetError(null)
                    setResetSuccessMsg(null)
                    setForgotMode(true)
                  }}
                  className="text-xs font-semibold text-[#2B388E] hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#83828C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (loginError) setLoginError(null)
                  }}
                  placeholder="Enter password..."
                  className="w-full rounded-xl border border-[#231F20]/15 bg-white pl-10 pr-10 py-3 text-sm text-[#231F20] placeholder:text-[#83828C] focus:outline-none focus:border-[#2B388E]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#83828C] hover:text-[#231F20] cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <p className="text-xs font-medium text-[#C13C1B] bg-[#EF4E26]/10 border border-[#EF4E26]/30 rounded-xl px-3.5 py-2.5">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-[#2B388E] to-[#1E2A78] hover:brightness-110 text-white font-bold text-sm py-3.5 flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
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
