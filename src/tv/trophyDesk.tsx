import { useEffect, useMemo, useRef, useState } from 'react'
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
/** The keys the desk used before it kept one tick per winner. Read once, then retired. */
const LEGACY_KEYS = ['thanafus.trophy.handed.v1']
/** Supabase table that holds the hand-outs, so a cleared phone cannot lose them. */
const TABLE = 'trophy_handouts'
const SEP = '\u0001'

/**
 * One tick per winner: the program, the place and the student's name.
 *
 * The name is always part of the key so a place shared by two entries (a tie)
 * still has a tick of its own, and so the same tick means the same student on
 * every device.
 */
const tickKey = (programKey: string, place: number, name: string): string =>
  `${programKey}${SEP}${place}${SEP}${name}`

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

/** Everything this browser recorded under the keys earlier versions of the desk used. */
function readLegacyHanded(): Record<string, boolean> {
  const out: Record<string, boolean> = {}
  LEGACY_KEYS.forEach((key) => {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) return
      const parsed = JSON.parse(raw) as unknown
      if (!parsed || typeof parsed !== 'object') return
      Object.entries(parsed as Record<string, unknown>).forEach(([name, value]) => {
        if (value === true) out[name] = true
      })
    } catch {
      // An unreadable legacy record is simply skipped.
    }
  })
  return out
}

/**
 * Rewrite whatever an older desk stored into one tick per winner.
 *
 * The first desk ticked a whole program (key = program). The second ticked a
 * place (key = program::place). Both are still on the device that made them, so
 * they are read back and spread over the winners they cover instead of being
 * thrown away.
 */
function expandLegacy(handed: Record<string, boolean>, programs: TvProgram[]): Record<string, boolean> {
  const next: Record<string, boolean> = {}
  const covered = new Set<string>()
  Object.keys(handed).forEach((key) => {
    if (key.includes(SEP)) {
      next[key] = true
      return
    }
    const program = programs.find((item) => item.key === key)
    if (program) {
      program.winners.forEach((winner) => {
        next[tickKey(program.key, winner.place, winner.name)] = true
        covered.add(program.key)
      })
      return
    }
    const cut = key.lastIndexOf('::')
    if (cut > 0) {
      const programKey = key.slice(0, cut)
      const place = Number(key.slice(cut + 2))
      const owner = programs.find((item) => item.key === programKey)
      const winners = owner ? owner.winners.filter((winner) => winner.place === place) : []
      if (winners.length) {
        winners.forEach((winner) => {
          next[tickKey(owner!.key, winner.place, winner.name)] = true
          covered.add(owner!.key)
        })
        return
      }
    }
    next[key] = true
  })
  if (covered.size) writeHanded(next)
  return next
}

/** The hand-outs the desk has saved on the server, keyed the same way. */
async function fetchRemoteHanded(): Promise<Record<string, boolean> | null> {
  if (!supabase) return null
  try {
    const { data, error } = await supabase.from(TABLE).select('program_key, place, winner_name')
    if (error || !Array.isArray(data)) return null
    const out: Record<string, boolean> = {}
    data.forEach((row) => {
      const record = row as { program_key?: string; place?: number; winner_name?: string }
      if (!record.program_key || !Number.isFinite(record.place)) return
      out[tickKey(record.program_key, Number(record.place), record.winner_name ?? '')] = true
    })
    return out
  } catch {
    return null
  }
}

/** Save one hand-out on the server. The desk never waits for this to paint. */
async function saveRemoteHanded(
  program: TvProgram,
  winner: TvProgram['winners'][number],
  handed: boolean,
): Promise<void> {
  if (!supabase) return
  try {
    if (handed) {
      await supabase.from(TABLE).upsert(
        [
          {
            program_key: program.key,
            place: winner.place,
            winner_name: winner.name ?? '',
            college: winner.college ?? '',
            handed_at: new Date().toISOString(),
          },
        ],
        { onConflict: 'program_key,place,winner_name' },
      )
    } else {
      await supabase
        .from(TABLE)
        .delete()
        .match({ program_key: program.key, place: winner.place, winner_name: winner.name ?? '' })
    }
  } catch {
    // Offline at the pavilion: the tick is already safe on this device and goes
    // up with the next successful save.
  }
}

/**
 * Minutes past midnight for a stored clock time.
 *
 * The desk's rows carry a 12-hour clock ("5:47:56 PM") next to the 24-hour one
 * ("15:43:24"), so the meridian has to be read: without it an afternoon result
 * counts as a morning one and the program the desk has just published sorts
 * below everything published before noon instead of to the top.
 */
export function publishMinutes(raw?: string | null): number {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp])?\.?\s*([Mm])?/.exec((raw ?? '').trim())
  if (!match) return -1
  let hours = Number(match[1])
  const minutes = Number(match[2])
  const meridian = (match[4] ?? '').toLowerCase()
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return -1
  if (meridian === 'p' && hours < 12) hours += 12
  if (meridian === 'a' && hours === 12) hours = 0
  if (hours > 23 || minutes > 59) return -1
  return hours * 60 + minutes
}

/** When each program's published rows last changed, and the clock time as stored. */
function publishTimes(data: Festival): Map<string, { minutes: number; label: string }> {
  const times = new Map<string, { minutes: number; label: string }>()
  data.scores.forEach((score) => {
    const college = data.colleges.find((item) => item.id === score.collegeId)
    const gateway = score.gateway || college?.district || ''
    const key = `${score.eventId}::${gateway}`
    const minutes = publishMinutes(score.updatedAt)
    if (minutes > (times.get(key)?.minutes ?? -1)) {
      times.set(key, { minutes, label: (score.updatedAt ?? '').trim() })
    }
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
  const [serverSaved, setServerSaved] = useState<boolean | null>(null)
  const merged = useRef(false)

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

    // A phone that has been in a pocket comes back to a suspended timer. Read
    // again as soon as the desk is looked at, instead of waiting out the beat.
    const wake = () => {
      if (document.visibilityState !== 'visible') return
      window.clearTimeout(timer)
      void tick()
    }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('focus', wake)

    return () => {
      live = false
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('focus', wake)
    }
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000)
    return () => window.clearInterval(id)
  }, [])

  const programs = useMemo(() => {
    if (!data) return [] as TvProgram[]
    const times = publishTimes(data)
    return [...tvPrograms(data, null)]
      .map((program) => ({ ...program, published: times.get(program.key)?.label ?? '' }))
      .sort((a, b) => {
        const at = times.get(a.key)?.minutes ?? -1
        const bt = times.get(b.key)?.minutes ?? -1
        if (at !== bt) return bt - at
        return b.code.localeCompare(a.code, undefined, { numeric: true })
      })
  }, [data])

  /*
   * Bring back what this browser already ticked, then add what the server holds.
   * Anything only this device knows is pushed up, so a phone that was offline all
   * morning does not leave its hand-outs behind. Runs once, when the first
   * snapshot lands.
   */
  useEffect(() => {
    if (!data || merged.current) return
    merged.current = true
    let cancelled = false
    const run = async () => {
      const local = expandLegacy({ ...readHanded(), ...readLegacyHanded() }, programs)
      const remote = await fetchRemoteHanded()
      if (cancelled) return
      setServerSaved(remote !== null)
      const next: Record<string, boolean> = { ...local }
      if (remote) Object.keys(remote).forEach((key) => { next[key] = true })
      setHanded(next)
      writeHanded(next)
      if (remote) {
        programs.forEach((program) => {
          program.winners.forEach((winner) => {
            const key = tickKey(program.key, winner.place, winner.name)
            if (next[key] && !remote[key]) void saveRemoteHanded(program, winner, true)
          })
        })
      }
    }
    void run()
    return () => { cancelled = true }
  }, [data, programs])

  const winnersOf = (program: TvProgram) => program.winners.length
  const handedIn = (program: TvProgram) =>
    program.winners.filter((winner) => handed[tickKey(program.key, winner.place, winner.name)]).length

  const totalWinners = programs.reduce((sum, program) => sum + winnersOf(program), 0)
  const handedCount = programs.reduce((sum, program) => sum + handedIn(program), 0)
  const pendingCount = totalWinners - handedCount
  const donePrograms = programs.filter((program) => handedIn(program) === winnersOf(program)).length
  const shown = pendingOnly ? programs.filter((program) => handedIn(program) < winnersOf(program)) : programs

  const toggle = (program: TvProgram, winner: TvProgram['winners'][number]) => {
    const key = tickKey(program.key, winner.place, winner.name)
    const nowHanded = !handed[key]
    setHanded((current) => {
      const next = { ...current }
      if (nowHanded) next[key] = true
      else delete next[key]
      writeHanded(next)
      return next
    })
    void saveRemoteHanded(program, winner, nowHanded)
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
            const published = (program as TvProgram & { published?: string }).published ?? ''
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
                {published ? <span className="trophyPublished">Published {published}</span> : null}
                <h2 className="trophyProgram">{program.title}</h2>
                <div className="trophyWinners">
                  {program.winners.map((winner) => {
                    const key = tickKey(program.key, winner.place, winner.name)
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
                          onClick={() => toggle(program, winner)}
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
        <span>
          {serverSaved === false ? 'Ticks saved on this device only' : 'Ticks saved for every device'}
          {updatedAt ? ` · Updated ${clockText(updatedAt)}` : ' · Waiting for the first sync'}
        </span>
      </footer>
    </div>
  )
}

document.title = 'Thanafus · Trophy desk'
document.body.className = ''
document.documentElement.style.background = '#EDF6FD'
document.body.style.margin = '0'

createRoot(document.getElementById('root')!).render(<TrophyDesk />)
