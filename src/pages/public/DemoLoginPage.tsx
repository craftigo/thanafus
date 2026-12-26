import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { syncFestStateFromSupabase, useFestStore } from '@/store/useFestStore'
import { INITIAL_COLLEGES } from '@/data/mock/colleges'
import { isSupabaseConfigured } from '@/utils/supabase'
import { useCoordinatorSession } from '@/store/coordinatorSession'
import { hasSupabaseSession, resolveParticipantSignIn, signInAdmin, signInCollege, signInCoordinator, signInJudge, signOutSupabase } from '@/lib/supabaseAuth'
import { participantForSignIn } from '@/utils/participantCodes'

const ADMIN_USERNAME = 'admin'
const LOCKED_MESSAGE = 'Too many wrong attempts. This account is locked for 15 minutes.'

function FestivalLogin({ reset, visitors }: {reset: boolean, visitors: ReturnType<typeof useFestStore.getState>['participants']}) {
  const navigate = (url: string) => window.location.assign(url)
  const authenticatedRole = useFestStore((s) => s.authenticatedRole)
  const authenticatedUsername = useFestStore((s) => s.authenticatedUsername)
  const lockedCollegeSession = useFestStore((s) => s.lockedCollegeSession)
  const colleges = useFestStore((s) => s.colleges)
  const loginAdminSession = useFestStore((s) => s.loginAdminSession)
  const loginCollegeSession = useFestStore((s) => s.loginCollegeSession)
  const loginJudgeSession = useFestStore((s) => s.loginJudgeSession)
  const coordinatorSignIn = useCoordinatorSession((s) => s.signIn)
  const loginMediaSession = useFestStore((s) => s.loginMediaSession)
  const loginParticipantSession = useFestStore((s) => s.loginParticipantSession)
  const mediaAccessCode = useFestStore((s) => s.mediaAccessCode)
  const participants = visitors
  const logoutSession = useFestStore((s) => s.logoutSession)
  const requestPasswordReset = useFestStore((s) => s.requestPasswordReset)
  const showToast = useFestStore((s) => s.showToast)

  // A role kept in this browser is not a sign-in. The page must know whether the
  // shared database is actually reachable before it offers "Open Dashboard", because
  // that dashboard would only show this browser's own saved copy.
  const [sharedSession, setSharedSession] = useState<boolean | null>(isSupabaseConfigured?null:false)
  useEffect(() => {
    if (!isSupabaseConfigured) return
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

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  const [busy, setBusy] = useState(false)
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
    // 4. Media team: the shared code (default TMEDIA@1, or updated by admin in Users & Roles).
    const expectedMediaCode = (mediaAccessCode || 'TMEDIA@1').trim()
    if (cleanInput.toLowerCase() === 'media' && cleanPass === expectedMediaCode) {
      setLoginError(null)
      loginMediaSession('Media Team')
      showToast('Signed in as Media Team')
      navigate('/media')
      return
    }

    // 5. Participant: the number the desk printed plus the college code, so a student
    //    never needs an account of their own. The ID card and the printed forms carry
    //    the code letter (HFZ113) while the roster keeps the college chest number
    //    (25956), so either one is accepted and both open the same student. The college
    //    code still has to be that student's own college. This copy of the fest carries
    //    the chest numbers but not the letters, so the letter is looked up in the
    //    database; without that lookup the chest number still works as before.
    const person = participantForSignIn(participants, colleges, cleanInput, cleanPass)
      ?? await resolveParticipantSignIn(cleanInput, cleanPass)
    if (person) {
      setLoginError(null)
      if (!useFestStore.getState().participants.some(p => p.id === person.id)) {
        await syncFestStateFromSupabase()
      }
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
      const demoCollege = import.meta.env.DEV && colleges.find(
        (c) => c.username?.toUpperCase() === cleanInput.toUpperCase() || c.leaderEmail?.toLowerCase() === cleanInput.toLowerCase()
      )
      if (demoCollege && demoCollege.password && demoCollege.password === cleanPass) {
        setLoginError(null)
        loginCollegeSession(demoCollege.id)
        showToast(`Signed in as ${demoCollege.shortName} (local mode)`)
        navigate('/leader')
        return
      }
      setLoginError('The login service is not configured.')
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

    // 4. Code-letter coordinator for one gateway (created with the coordinator SQL).
    const coordinator = await signInCoordinator(cleanInput, cleanPass)
    if (coordinator.status === 'locked') {
      setLoginError(LOCKED_MESSAGE)
      return
    }
    if (coordinator.status === 'ok') {
      setLoginError(null)
      coordinatorSignIn({
        id: coordinator.identity.id,
        name: coordinator.identity.name,
        email: coordinator.identity.email,
        gateway: coordinator.identity.gateway,
      })
      showToast(`Signed in as ${coordinator.identity.name || 'Code Letters'} - ${coordinator.identity.gateway}`)
      navigate('/letters')
      return
    }

    // Fallback shared Judge login (User: Judges / Pass: TJUDGE@0000)
    if (cleanInput.toLowerCase() === 'judges' && cleanPass === 'TJUDGE@0000') {
      setLoginError(null)
      loginJudgeSession('jdg-1', 'Judges Panel')
      await syncFestStateFromSupabase(true)
      showToast('Signed in as Judge Panel')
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
            : authenticatedRole === 'code_coordinator'
              ? '/letters'
              : authenticatedRole === 'coordinator'
              ? '/coordinator'
              : '/participant'

  const roles = [
    ['Participant','open-book','#83e1bf','Chest number','College code'],
    ['College leader','college','#ffd463','College code','Password'],
    ['Judge','trophy','#c9b6ff','Registered email','Password'],
    ['Code letters','verify','#9fe6c7','Coordinator email','Password'],
    ['Media team','radio','#ffb9cc','Username','Team code'],
    ['Admin','verify','#ffac8b','Username','Password']
  ]
  const [choice, setChoice] = useState(0)
  const [role,art,color,userLabel,passLabel] = roles[choice]
  const active = authenticatedRole && (!isSupabaseConfigured || sharedSession ||
    authenticatedRole === 'participant' || authenticatedRole === 'media_team')
  const picture = (id:string, style:string) => <img className={style} src={'/festival/assets/'+id+'.webp'} alt="" />
  return <div className="pagewrap ac-wrap">
    <div className="ac-heading"><div className="p-eyebrow">Thanafus 7.0 · 2026–27</div>
      <h1>{reset ? 'College login help' : 'Festival sign in'}</h1>
      <p>{reset ? 'Ask the festival administrator to reset your college password.' :
        active ? 'You are signed in.' : 'Choose your role and enter your festival credentials.'}</p>
    </div>
    {!reset && !active && <div className="ac-roles" role="group" aria-label="Choose your role">
      {roles.map(([name,img,hue],i)=><button key={name} style={{'--hue':hue,'--order':i} as React.CSSProperties}
        aria-pressed={i===choice} onClick={()=>{
          setChoice(i); setIdentifier(i===4?'admin':i===3?'media':''); setPassword(''); setLoginError(null);setShowPwd(false)
        }} disabled={busy}>{picture(img,'')}{name}</button>)}
    </div>}
    <section className="ac-ticket" style={{'--hue':color} as React.CSSProperties}>
      <div className="ac-stub" aria-hidden="true">
        <div className="ac-scene">{picture('sun','ac-sun')}{picture('cloud','ac-cloud')}{picture('leaf-cluster','ac-leaf')}
          {picture('leaf-cluster','ac-leaf ac-mirror')}{picture(art,'ac-main')}{picture('sparkle','ac-spark')}</div>
        <span>Thanafus 7.0</span>
      </div>
      <div className="ac-copy">
      {reset ? <form onSubmit={handleForgotSubmit} className="accessForm">
        <h2>Forgot password?</h2>
        <label>College<select value={resetCollegeId} onChange={e=>{setResetCollegeId(e.target.value);setResetSuccessMsg(null);setResetError(null)}}>
          {allCollegesList.map(c=><option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}</select></label>
        <p role="status">{resetError||resetSuccessMsg}</p>
        <button className="cta primary" disabled={resetSending}>{resetSending?'Sending…':'Request reset'}</button>
        <a href="#login" className="ac-link">Back to sign in</a>
      </form> : active ? <div className="accessForm">
        <h2>{activeLockedCollege?.name || authenticatedUsername || 'Festival account'}</h2>
        <a className="cta primary" href={dashboardRoute}>Continue →</a>
        <button className="cta" onClick={async()=>{await signOutSupabase();logoutSession();setSharedSession(false)}}>Sign out</button>
      </div> : <form className="accessForm" onSubmit={async e=>{
        e.preventDefault()
        if(busy) return
        setBusy(true)
        try { await handleSignIn(e) } catch { setLoginError('Unable to sign in. Check your connection and try again.') }
        finally { setBusy(false) }
      }}>
        <h2>{role}</h2>
        <label>{userLabel}<input required name="username" autoComplete="username" value={identifier}
          onChange={e=>setIdentifier(e.target.value)} /></label>
        <label>{passLabel}<span className="passwordRow"><input required name="password" type={showPwd?'text':'password'}
          autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} />
          <button type="button" onClick={()=>setShowPwd(!showPwd)}>{showPwd?'Hide':'Show'}</button></span></label>
        {loginError && <p role="alert">{loginError}</p>}
        <div className="ac-actions"><button className="cta primary" disabled={busy}>{busy?'Signing in…':'Login →'}</button>
          <a className="ac-link" href="#forgot-password">Forgot password?</a></div>
      </form>}
      </div>
    </section>
  </div>
}

export function mountLogin(target: HTMLElement, page: string, data: () => import('@/festival/data').Festival) {
  const root = createRoot(target)
  const refresh = () => root.render(<FestivalLogin reset={page==='forgot-password'} visitors={data().participants} />)
  refresh()
  return Object.assign(() => root.unmount(), { refresh })
}
