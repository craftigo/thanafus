import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import './tv.css'
import { festivalData, loadFestival, type Festival } from '@/festival/data'
import { fetchPublicSnapshot, fetchStateVersion } from '@/lib/supabaseSync'
import { supabase } from '@/utils/supabase'
import { gatewayShort } from '@/utils/gateways'
import { tvPrograms } from './winners'

/**
 * The stage screen for the venue TVs.
 *
 * Public and unauthenticated: it reads the same public snapshot as the site's
 * results page, and asks for the row's version every 15 seconds, so a program
 * published in the admin panel lands here without anyone touching the TV.
 *
 * /tv shows every published program; /tv/1 to /tv/4 show the programs that ran
 * on that stage.
 */

const POLL_MS = 15000
const MAX_BACKOFF_MS = 120000
const STAGES = 4
const PER_PAGE = 4
const PAGE_MS = 12000

function stageFromPath(): number | null {
  const match = /^\/tv(?:\/programs)?(?:\/(\d+))?\/?$/.exec(location.pathname)
  const number = match?.[1] ? Number(match[1]) : null
  return number && number >= 1 && number <= STAGES ? number : null
}

const clockText = (at: number): string =>
  new Date(at).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })

const dayText = (at: number): string =>
  new Date(at).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' })

const stageLabel = (stage: number | null): string => (stage ? `Stage 0${stage}` : 'All stages')

const placeLabel = (place: number): string => (place === 1 ? '1st' : place === 2 ? '2nd' : '3rd')

/** How a page of programs divides the screen: one, two, three across, or 2 x 2. */
function columnsFor(count: number): string {
  if (count <= 1) return 'minmax(0,1fr)'
  if (count === 3) return 'repeat(3,minmax(0,1fr))'
  if (count === 4) return 'repeat(2,minmax(0,1fr))'
  return `repeat(${Math.min(count, 3)},minmax(0,1fr))`
}

function TvDisplay({ stage }: { stage: number | null }) {
  const [data, setData] = useState<Festival | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [failing, setFailing] = useState(false)
  const nextRetry = useRef<number | null>(null)
  const retryNow = useRef<() => void>(() => {})
  const [now, setNow] = useState(() => Date.now())
  const [page, setPage] = useState(0)
  const [entered, setEntered] = useState(false)
  const firstPage = useRef(true)
  const bodyRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let live = true
    let fails = 0
    let timer = 0
    let lastVersion: number | null = null

    // undefined = the desk is reachable and nothing has changed; null = no data
    // source configured, so the store's own copy is all there is.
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
      nextRetry.current = Date.now() + delay
      timer = window.setTimeout(() => void tick(), delay)
    }

    // A failing database must not be hammered: each miss doubles the wait, up to
    // two minutes, and the first success puts the 15-second beat back.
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

    retryNow.current = () => {
      window.clearTimeout(timer)
      void tick()
    }
    void tick()
    return () => {
      live = false
      window.clearTimeout(timer)
    }
  }, [])
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const programs = useMemo(() => (data ? tvPrograms(data, stage) : []), [data, stage])

  // More published programs than fit on one screen rotate, four at a time.
  const pages = useMemo(() => {
    const out = []
    for (let index = 0; index < programs.length; index += PER_PAGE) out.push(programs.slice(index, index + PER_PAGE))
    return out
  }, [programs])

  useEffect(() => setPage(0), [pages.length])

  // The first set of cards is simply there. Only a later rotation brings the
  // entrance in, so opening the page on a TV never flashes.
  useEffect(() => {
    if (firstPage.current) {
      firstPage.current = false
      return
    }
    setEntered(true)
  }, [page])

  useEffect(() => {
    if (pages.length < 2) return
    const id = window.setInterval(() => setPage((current) => (current + 1) % pages.length), PAGE_MS)
    return () => window.clearInterval(id)
  }, [pages.length])

  const visible = pages[Math.min(page, Math.max(pages.length - 1, 0))] ?? []

  // A long name or a long program title must never be cut off on a TV: the type
  // steps down until every card on the page fits inside its own frame.
  useEffect(() => {
    const body = bodyRef.current
    if (!body || !visible.length) return
    const singleCard = visible.length === 1
    const base = singleCard
      ? { name: 8.2, title: 5.6 }
      : visible.length === 2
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
  }, [visible])
  const single = visible.length === 1
  const loading = !data
  const offline = failing
  const retryIn = nextRetry.current ? Math.max(0, Math.ceil((nextRetry.current - now) / 1000)) : 0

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
          <div className="tvStage">{stageLabel(stage)}</div>
          <div className="tvClock">
            {clockText(now)}
            <span>{dayText(now)}</span>
          </div>
        </div>
      </header>

      {visible.length ? (
        <main
          ref={bodyRef}
          className="tvBody"
          data-layout={single ? 'single' : 'grid'}
          data-enter={entered ? 'true' : 'false'}
          style={{ gridTemplateColumns: columnsFor(visible.length) } as CSSProperties}
        >
          {visible.map((program) => (
            <article className="tvCard" key={`${page}-${program.key}`}>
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
      ) : (
        <div className="tvIdle">
          <h1>
            {loading ? 'Connecting' : (
              <>
                Awaiting <em>results</em>
              </>
            )}
          </h1>
          <p>{loading ? 'Reading the festival desk' : `${stageLabel(stage)} · no places published yet`}</p>
          <small>
            {offline
              ? 'The festival service is unreachable. This screen keeps trying.'
              : 'First, second and third places appear here the moment the desk publishes a program.'}
          </small>
        </div>
      )}

      <footer className="tvFoot" onClick={() => retryNow.current()}>
        <span className="tvLive" data-stale={failing ? 'true' : 'false'}>
          <i />
          {failing ? 'Reconnecting' : 'Live'}
        </span>
        <span>
          {failing
            ? `Retry in ${retryIn}s`
            : updatedAt
              ? `Updated ${clockText(updatedAt)}`
              : 'Waiting for the first sync'}
        </span>
      </footer>
    </div>
  )
}

const stage = stageFromPath()
document.title = `Thanafus TV · ${stageLabel(stage)}`
document.body.className = ''
document.documentElement.style.background = '#EDF6FD'
document.body.style.margin = '0'
document.body.style.overflow = 'hidden'

createRoot(document.getElementById('root')!).render(<TvDisplay stage={stage} />)
