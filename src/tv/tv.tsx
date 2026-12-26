import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import './tv.css'
import { loadFestival, type Festival } from '@/festival/data'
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
const STALE_MS = 60000
const STAGES = 4
const PER_PAGE = 4
const PAGE_MS = 12000

function stageFromPath(): number | null {
  const match = /^\/tv(?:\/(\d+))?\/?$/.exec(location.pathname)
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
  const [syncedAt, setSyncedAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [page, setPage] = useState(0)
  const [entered, setEntered] = useState(false)
  const firstPage = useRef(true)
  const bodyRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let live = true
    let missed = 0
    const tick = async () => {
      try {
        const next = await loadFestival()
        if (!live) return
        if (next) {
          setData(next)
          setSyncedAt(Date.now())
        } else if (missed > 0) {
          // The version did not move and the last read worked: nothing new published.
          setSyncedAt(Date.now())
        }
        missed = 0
      } catch {
        missed += 1
      }
    }
    void tick()
    const id = window.setInterval(() => void tick(), POLL_MS)
    return () => {
      live = false
      window.clearInterval(id)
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
  const stale = syncedAt !== null && now - syncedAt > STALE_MS
  const loading = !data
  const offline = data?.status === 'offline'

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

      <footer className="tvFoot">
        <span className="tvLive" data-stale={stale ? 'true' : 'false'}>
          <i />
          {stale ? 'Reconnecting' : 'Live'}
        </span>
        <span>{syncedAt ? `Updated ${clockText(syncedAt)}` : 'Waiting for the first sync'}</span>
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
