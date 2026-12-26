import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import './tvStage.css'
import { festivalData, loadFestival, type Festival } from '@/festival/data'
import { fetchPublicSnapshot, fetchStateVersion } from '@/lib/supabaseSync'
import { supabase } from '@/utils/supabase'
import { gatewayShort } from '@/utils/gateways'
import { busiestGateway, standingsFor, type Standing } from './standings'
import { tvPrograms, type TvProgram } from './winners'
import { championTable } from './champions'
import { ChampionsBoard } from './championsBoard'

/**
 * What a bare /tv shows: the boards taking turns.
 *
 * The venue TVs are already pointed at /tv and the link cannot be changed, so
 * this document rotates between the champions, the college standings (list) and
 * the program board every 12 seconds. Each board keeps its own page: the standings page 1,
 * then the program page 1, then the standings page 2, and so on, so nothing
 * published is ever unreachable. One poll, one header, one LIVE footer.
 *
 * ?view=list|chart|podium|programs pins a single board for anyone who wants it.
 */

const POLL_MS = 15000
const MAX_BACKOFF_MS = 120000
const DWELL_MS = 12000
const STANDINGS_PER_PAGE = 10
const PROGRAMS_PER_PAGE = 4

const clockText = (at: number): string =>
  new Date(at).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })

const dayText = (at: number): string =>
  new Date(at).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' })

const placeLabel = (place: number): string => (place === 1 ? '1st' : place === 2 ? '2nd' : '3rd')

function columnsFor(count: number): string {
  if (count <= 1) return 'minmax(0,1fr)'
  if (count === 3) return 'repeat(3,minmax(0,1fr))'
  if (count === 4) return 'repeat(2,minmax(0,1fr))'
  return `repeat(${Math.min(count, 3)},minmax(0,1fr))`
}

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = []
  for (let index = 0; index < list.length; index += size) out.push(list.slice(index, index + size))
  return out
}

/** The program board's cards, sized so nothing is ever clipped. */
const ProgramCards: React.FC<{ programs: TvProgram[]; stamp: number }> = ({ programs, stamp }) => {
  const bodyRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const body = bodyRef.current
    if (!body || !programs.length) return
    const singleCard = programs.length === 1
    const base = singleCard
      ? { name: 8.2, title: 5.6 }
      : programs.length === 2
        ? { name: 5.2, title: 4.2 }
        : { name: 3.9, title: 3.5 }
    const cards = () => Array.from(body.querySelectorAll<HTMLElement>('.tvCard'))
    const overflowing = () => cards().some((card) => card.scrollHeight > card.clientHeight + 1)
    let scale = 1
    const apply = () => {
      body.style.setProperty('--name-size', `${(base.name * scale).toFixed(2)}vmin`)
      body.style.setProperty('--title-size', `${(base.title * scale).toFixed(2)}vmin`)
    }
    apply()
    let guard = 0
    while (overflowing() && guard < 16 && scale > 0.5) {
      scale -= 0.05
      apply()
      guard += 1
    }
  }, [programs])

  return (
    <main
      ref={bodyRef}
      className="tvBody"
      data-layout={programs.length === 1 ? 'single' : 'grid'}
      data-enter="true"
      style={{ gridTemplateColumns: columnsFor(programs.length) } as CSSProperties}
    >
      {programs.map((program) => (
        <article className="tvCard" key={`${stamp}-${program.key}`}>
          <header>
            <div className="tvMeta">
              <span className="tvCode">{program.code}</span>
              <span className="tvGateway">{gatewayShort(program.gateway)}</span>
            </div>
            <h2 className="tvTitle">{program.title}</h2>
          </header>
          <div className="tvWinners">
            {program.winners.map((winner) => (
              <div className="tvWinner" data-place={winner.place} key={`${program.key}-${winner.place}`}>
                <span className="tvPlace">{placeLabel(winner.place)}</span>
                <span className="tvName">{winner.name || '—'}</span>
                {winner.college ? <span className="tvCollege">{winner.college}</span> : null}
              </div>
            ))}
          </div>
        </article>
      ))}
    </main>
  )
}

const StandingsRows: React.FC<{ standings: Standing[]; from: number; total: number }> = ({ standings, from, total }) => (
  <main className="standingsBody">
    <div className="standingsTitle">
      <b>College standings</b>
      <span>
        {from}–{from + standings.length - 1} of {total}
      </span>
    </div>
    {standings.map((row) => (
      <div className="standingRow" data-rank={row.rank} key={row.collegeId}>
        <span className="standingRank">{row.rank}</span>
        <span className="standingName">{row.name}</span>
        <span className="standingPoints">
          {row.points}
          <small>pts</small>
        </span>
      </div>
    ))}
  </main>
)

function TvStage() {
  const [data, setData] = useState<Festival | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [failing, setFailing] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [tick, setTick] = useState(0)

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
      timer = window.setTimeout(() => void tickOnce(), delay)
    }

    const tickOnce = async () => {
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

    void tickOnce()
    return () => {
      live = false
      window.clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => setTick((current) => current + 1), DWELL_MS)
    return () => window.clearInterval(id)
  }, [])

  const gateway = useMemo(() => (data ? busiestGateway(data) : null), [data])
  const standings = useMemo(() => (data && gateway ? standingsFor(data, gateway) : []), [data, gateway])
  const programs = useMemo(() => (data ? tvPrograms(data, null) : []), [data])

  const champions = useMemo(() => {
    if (!data) return { overall: [] as ReturnType<typeof championTable>, senior: [] as ReturnType<typeof championTable>, junior: [] as ReturnType<typeof championTable> }
    return {
      overall: championTable(data, 'all', gateway),
      senior: championTable(data, 'senior', gateway),
      junior: championTable(data, 'junior', gateway),
    }
  }, [data, gateway])

  const standingsPages = chunk(standings, STANDINGS_PER_PAGE)
  const programPages = chunk(programs, PROGRAMS_PER_PAGE)

  // Only the boards that have something on them take a turn, so a board with
  // nothing published never holds the screen for twelve seconds.
  const slots: Array<'standings' | 'programs' | 'champions'> = []
  if (standings.length) slots.push('standings')
  if (programs.length) slots.push('programs')
  if (champions.overall.length) slots.push('champions')
  const pinned = new URLSearchParams(location.search).get('view')
  const activeSlot = pinned === 'champions' ? 'champions' : (slots[tick % Math.max(slots.length, 1)] ?? 'standings')
  const round = Math.floor(tick / Math.max(slots.length, 1))
  const onStandings = activeSlot === 'standings'
  const standingsPage = standingsPages.length ? round % standingsPages.length : 0
  const programPage = programPages.length ? round % programPages.length : 0

  const visibleStandings = standingsPages[standingsPage] ?? []
  const visiblePrograms = programPages[programPage] ?? []
  const showStandings = onStandings && visibleStandings.length > 0
  const showChampionBoard = activeSlot === 'champions' && champions.overall.length > 0
  const empty = !standings.length && !programs.length && !champions.overall.length
  const loading = !data

  return (
    <div className="tvDisplay">
      <header className="tvHead">
        <div className="tvBrand">
          <div className="tvBrandText">
            <span className="tvWordmark">
              THANAFUS <i>7.0</i>
            </span>
            <span className="tvEyebrow">
              <i />
              CDIC Inter-Collegiate Fest · 2026–27
            </span>
          </div>
        </div>
        <div className="tvHeadRight">
          <div className="tvStage">
            {showChampionBoard
              ? `${gateway ? gatewayShort(gateway) : 'Festival'} champions`
              : showStandings
                ? `${gateway ? gatewayShort(gateway) : 'Festival'} standings`
                : 'Program results'}
          </div>
          <div className="tvClock">
            {clockText(now)}
            <span>{dayText(now)}</span>
          </div>
        </div>
      </header>

      {empty ? (
        <div className="tvIdle">
          <h1>
            {loading ? (
              'Connecting'
            ) : (
              <>
                Awaiting <em>results</em>
              </>
            )}
          </h1>
          <p>{loading ? 'Reading the festival desk' : 'No places published yet'}</p>
          <small>
            {failing
              ? 'The festival service is unreachable. This screen keeps trying.'
              : 'The standings and the program results appear here as the desk publishes them.'}
          </small>
        </div>
      ) : (
        <div
          className="boardBody"
          key={showChampionBoard ? `c-${tick}` : showStandings ? `s-${standingsPage}` : `p-${programPage}`}
        >
          <div className="boardEnter">
            {showChampionBoard ? (
              <ChampionsBoard
                overall={champions.overall}
                senior={champions.senior}
                junior={champions.junior}
                gatewayLabel={gateway ? gatewayShort(gateway) : 'All colleges'}
              />
            ) : showStandings ? (
              <StandingsRows
                standings={visibleStandings}
                from={standingsPage * STANDINGS_PER_PAGE + 1}
                total={standings.length}
              />
            ) : (
              <ProgramCards programs={visiblePrograms} stamp={programPage} />
            )}
          </div>
        </div>
      )}

      <footer className="tvFoot">
        <span className="tvLive" data-stale={failing ? 'true' : 'false'}>
          <i />
          {failing ? 'Reconnecting' : 'Live'}
        </span>
        <span className="standingsFootInfo">
          <span>
            {showChampionBoard
              ? `Overall, senior and junior champions from ${champions.overall.length} ${
                  champions.overall.length === 1 ? 'college' : 'colleges'
                }`
              : showStandings
                ? `${standings.length} ${standings.length === 1 ? 'college' : 'colleges'} scored${
                    standingsPages.length > 1 ? ` · page ${standingsPage + 1} of ${standingsPages.length}` : ''
                  }`
                : `${programs.length} ${programs.length === 1 ? 'program' : 'programs'} published${
                    programPages.length > 1 ? ` · page ${programPage + 1} of ${programPages.length}` : ''
                  }`}
          </span>
          <span>{updatedAt ? `Updated ${clockText(updatedAt)}` : 'Waiting for the first sync'}</span>
        </span>
      </footer>
    </div>
  )
}

document.title = 'Thanafus TV'
document.body.className = ''
document.documentElement.style.background = '#EDF6FD'
document.body.style.margin = '0'
document.body.style.overflow = 'hidden'

createRoot(document.getElementById('root')!).render(<TvStage />)
