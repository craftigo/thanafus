import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './trophyDesk.css'
import { festivalData, loadFestival, type Festival } from '@/festival/data'
import { fetchPublicSnapshot, fetchStateVersion } from '@/lib/supabaseSync'
import { supabase } from '@/utils/supabase'
import { gatewayShort } from '@/utils/gateways'
import { tvPrograms, type TvProgram } from './winners'

/**
 * Trophy desk.
 *
 * The pavilion hands out the trophies and certificates for the published first,
 * second and third places, and needs to see what is still pending. Public, no
 * login, built for a phone.
 *
 * Reads the same public snapshot as the TV boards and polls it the same way, so a
 * program the desk publishes appears here without a refresh. What has been handed
 * out is kept on this device only - localStorage, keyed by program - because the
 * database is not ours to write to.
 */

const POLL_MS = 15000
const MAX_BACKOFF_MS = 120000
const STORE_KEY = 'thanafus.trophy.handed.v2'

/** One tick per winner, because each place is handed out to its own student. */
const winnerKey = (programKey: string, place: number): string => `${programKey}::${place}`

/*
 * The desk's sign-in. This is a door on the page, not a lock on the data: the
 * results on it are public already, so this only keeps the pavilion page from
 * being opened by whoever finds the link. To change the password, change the one
 * line below.
 */
const DESK_USER = 'Trophy'
const DESK_PASSWORD = 'Trophy@123'
const SESSION_KEY = 'thanafus.trophy.session.v1'

const isSignedIn = (): boolean => {
  try {
    return localStorage.getItem(SESSION_KEY) === 'in'
  } catch {
    return false
  }
}

const rememberSignIn = (value: boolean): void => {
  try {
    if (value) localStorage.setItem(SESSION_KEY, 'in')
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // A browser that refuses storage simply asks again next time.
  }
}

const clockText = (at: number): string =>
  new Date(at).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })

const dayText = (at: number): string =>
  new Date(at).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' })

const placeLabel = (place: number): string => (place === 1 ? '1st' : place === 2 ? '2nd' : '3rd')

/** The device's own record of what has been handed out. */
function readHanded(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    const out: Record<string, boolean> = {}
    Object.entries(parsed as Record<string, unknown>).forEach(([key, value]) => {
      if (value === true) out[key] = true
    })
    return out
  } catch {
    return {}
  }
}

function writeHanded(handed: Record<string, boolean>): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(handed))
  } catch {
    // A locked-down browser still lets the desk tick things for this session.
  }
}

/** When each program's published rows last changed, as minutes of the day. */
function publishTimes(data: Festival): Map<string, number> {
  const times = new Map<string, number>()
  data.scores.forEach((score) => {
    const college = data.colleges.find((item) => item.id === score.collegeId)
    const gateway = score.gateway || college?.district || ''
    const key = `${score.eventId}::${gateway}`
    const match = /^(\d{1,2}):(\d{2})/.exec(score.updatedAt ?? '')
    const minutes = match ? Number(match[1]) * 60 + Number(match[2]) : -1
    if (minutes > (times.get(key) ?? -1)) times.set(key, minutes)
  })
  return times
}

const SignIn: React.FC<{ onSignedIn: () => void }> = ({ onSignedIn }) => {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [wrong, setWrong] = useState(false)

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (username.trim().toLowerCase() === DESK_USER.toLowerCase() && password === DESK_PASSWORD) {
      rememberSignIn(true)
      onSignedIn()
      return
    }
    setWrong(true)
    setPassword('')
  }

  return (
    <div className="tvDisplay trophyPage">
      <main className="trophySignIn">
        <div className="trophyBrand">
          <span className="trophyWordmark">
            THANAFUS <i>7.0</i>
          </span>
          <span className="trophyEyebrow">
            <i />
            Trophy desk · CDIC Inter-Collegiate Fest
          </span>
        </div>
        <form className="trophySignInCard" onSubmit={submit}>
          <h1>Trophy desk</h1>
          <p>Sign in to see what still needs a trophy.</p>
          <label>
            Username
            <input
              type="text"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value)
                setWrong(false)
              }}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              spellCheck={false}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setWrong(false)
              }}
              autoComplete="current-password"
              required
            />
          </label>
          {wrong ? <p className="trophySignInError">That username and password do not match.</p> : null}
          <button type="submit" className="trophyToggle trophySignInButton">
            Sign in
          </button>
        </form>
      </main>
    </div>
  )
}

function TrophyDesk() {
  const [data, setData] = useState<Festival | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [failing, setFailing] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [handed, setHanded] = useState<Record<string, boolean>>(() => readHanded())
  const [pendingOnly, setPendingOnly] = useState(false)
  const [signedIn, setSignedIn] = useState(() => isSignedIn())

  useEffect(() => {
    let live = true
    let fails = 0
    let timer = 0
    let lastVersion: number | null = null

    const read = async (): Promise<Festival | null | undefined> => {
      if (!supabase) return (await loadFestival()) ?? null
      const version = await fetchStateVersion()
      if (version !== null && version === lastVersion) return undefined
      const snapshot = await fetchPublicSnapshot()
      if (!snapshot) throw new Error('public snapshot read failed')
      lastVersion = version
      return festivalData(snapshot, 'ready')
    }

    const schedule = (delay: number) => {
      if (!live) return
      timer = window.setTimeout(() => void tick(), delay)
    }

    const tick = async () => {
      try {
        const next = await read()
        if (!live) return
        if (next) {
          setData(next)
          setUpdatedAt(Date.now())
        }
        setFailing(false)
        fails = 0
        schedule(POLL_MS)
      } catch {
        if (!live) return
        fails += 1
        setFailing(true)
        schedule(Math.min(POLL_MS * 2 ** (fails - 1), MAX_BACKOFF_MS))
      }
    }

    void tick()
    return () => {
      live = false
      window.clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000)
    return () => window.clearInterval(id)
  }, [])

  const programs = useMemo(() => {
    if (!data) return [] as TvProgram[]
    const times = publishTimes(data)
    return [...tvPrograms(data, null)].sort((a, b) => {
      const at = times.get(a.key) ?? -1
      const bt = times.get(b.key) ?? -1
      if (at !== bt) return bt - at
      return b.code.localeCompare(a.code, undefined, { numeric: true })
    })
  }, [data])

  const winnersOf = (program: TvProgram) => program.winners.length
  const handedIn = (program: TvProgram) =>
    program.winners.filter((winner) => handed[winnerKey(program.key, winner.place)]).length

  const totalWinners = programs.reduce((sum, program) => sum + winnersOf(program), 0)
  const handedCount = programs.reduce((sum, program) => sum + handedIn(program), 0)
  const pendingCount = totalWinners - handedCount
  const donePrograms = programs.filter((program) => handedIn(program) === winnersOf(program)).length
  const shown = pendingOnly ? programs.filter((program) => handedIn(program) < winnersOf(program)) : programs

  const toggle = (key: string) => {
    setHanded((current) => {
      const next = { ...current }
      if (next[key]) delete next[key]
      else next[key] = true
      writeHanded(next)
      return next
    })
  }

  if (!signedIn) return <SignIn onSignedIn={() => setSignedIn(true)} />

  return (
    <div className="tvDisplay trophyPage">
      <header className="trophyHead">
        <div className="trophyHeadTop">
          <div className="trophyBrand">
            <span className="trophyWordmark">
              THANAFUS <i>7.0</i>
            </span>
            <span className="trophyEyebrow">
              <i />
              Trophy desk · CDIC Inter-Collegiate Fest
            </span>
          </div>
          <div className="trophyClock">
            {clockText(now)}
            <span>{dayText(now)}</span>
            <button
              type="button"
              className="trophySignOut"
              onClick={() => {
                rememberSignIn(false)
                setSignedIn(false)
              }}
            >
              Sign out
            </button>
          </div>
        </div>

        <div className="trophyCounters">
          <span className="trophyCount">
            Winners <b>{totalWinners}</b>
          </span>
          <span className="trophyCount" data-kind="handed">
            Handed <b>{handedCount}</b>
          </span>
          <span className="trophyCount" data-kind="pending">
            Pending <b>{pendingCount}</b>
          </span>
          <span className="trophyCount trophyCountSmall">
            {donePrograms}/{programs.length} programs
          </span>
        </div>

        <div className="trophyFilter">
          <button
            type="button"
            className="trophyFilterButton"
            aria-pressed={pendingOnly}
            onClick={() => setPendingOnly((current) => !current)}
          >
            {pendingOnly ? 'Showing pending only' : 'Pending only'}
          </button>
          <span className="trophyLive" data-stale={failing ? 'true' : 'false'}>
            <i />
            {failing ? 'Reconnecting' : 'Live'}
          </span>
        </div>
      </header>

      {shown.length ? (
        <main className="trophyList">
          {shown.map((program) => {
            const done = handedIn(program)
            const total = winnersOf(program)
            const complete = total > 0 && done === total
            const started = done > 0 && !complete
            return (
              <article
                className="trophyCard"
                data-state={complete ? 'done' : started ? 'started' : 'pending'}
                key={program.key}
              >
                <div className="trophyCardTop">
                  <span className="trophyCode">{program.code}</span>
                  <span className="trophyGateway">{gatewayShort(program.gateway)}</span>
                  <span className="trophyState" data-state={complete ? 'done' : started ? 'started' : 'pending'}>
                    {complete ? 'Done' : started ? `${done} of ${total} handed` : 'Pending'}
                  </span>
                </div>
                <h2 className="trophyProgram">{program.title}</h2>
                <div className="trophyWinners">
                  {program.winners.map((winner) => {
                    const key = winnerKey(program.key, winner.place)
                    const isHanded = Boolean(handed[key])
                    return (
                      <div
                        className="trophyWinner"
                        data-place={winner.place}
                        data-handed={isHanded ? 'true' : 'false'}
                        key={key}
                      >
                        <span className="trophyPlace">{placeLabel(winner.place)}</span>
                        <span className="trophyWho">
                          <span className="trophyName">{winner.name || '—'}</span>
                          {winner.college ? <span className="trophyCollege">{winner.college}</span> : null}
                        </span>
                        <button
                          type="button"
                          className="trophyRowTick"
                          aria-pressed={isHanded}
                          aria-label={`${isHanded ? 'Handed' : 'Not handed'}: ${winner.name || placeLabel(winner.place)}`}
                          onClick={() => toggle(key)}
                        >
                          {isHanded ? '✓' : '☐'}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </article>
            )
          })}
        </main>
      ) : (
        <div className="trophyEmpty">
          <b>{pendingOnly ? 'Nothing pending' : 'Awaiting results'}</b>
          {pendingOnly
            ? 'Every published program has been handed out.'
            : 'Published programs appear here the moment the desk publishes a result.'}
        </div>
      )}

      <footer className="trophyFoot">
        <span>{pendingOnly ? 'Pending only' : 'All published programs'}</span>
        <span>{updatedAt ? `Updated ${clockText(updatedAt)}` : 'Waiting for the first sync'}</span>
      </footer>
    </div>
  )
}

document.title = 'Thanafus · Trophy desk'
document.body.className = ''
document.documentElement.style.background = '#EDF6FD'
document.body.style.margin = '0'

createRoot(document.getElementById('root')!).render(<TrophyDesk />)
