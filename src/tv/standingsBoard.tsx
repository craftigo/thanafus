import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import './standings.css'
import { festivalData, loadFestival, type Festival } from '@/festival/data'
import { fetchPublicSnapshot, fetchStateVersion } from '@/lib/supabaseSync'
import { supabase } from '@/utils/supabase'
import { gatewayShort } from '@/utils/gateways'
import { busiestGateway, standingsFor } from './standings'

/**
 * College standings board (mockup).
 *
 * Same document as the program board: public, unauthenticated, reading the same
 * public snapshot and asking for the row version every 15 seconds. It shows the
 * published points per college, ranked inside one gateway, ten at a time, and
 * rotates through the rest.
 *
 * /tv/standings, and /tv/standings/1 to /tv/standings/3 for a named gateway.
 */

const POLL_MS = 15000
const MAX_BACKOFF_MS = 120000
const PER_PAGE = 10
const PAGE_MS = 12000

function gatewayFromPath(): string | null {
  const match = /^\/tv\/standings(?:\/(\d))?\/?$/.exec(location.pathname)
  const index = match?.[1] ? Number(match[1]) - 1 : -1
  const names = ['Gateway 1 · Azhiyur', 'Gateway 2 · Athinhal', 'Gateway 3 · Alakkode']
  return index >= 0 && index < names.length ? names[index] : null
}

const clockText = (at: number): string =>
  new Date(at).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })

const dayText = (at: number): string =>
  new Date(at).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' })

function StandingsBoard({ gateway }: { gateway: string | null }) {
  const [data, setData] = useState<Festival | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [failing, setFailing] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [page, setPage] = useState(() => {
    const fromQuery = Number(new URLSearchParams(location.search).get('page') ?? '1')
    return Number.isFinite(fromQuery) && fromQuery > 0 ? fromQuery - 1 : 0
  })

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
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const shownGateway = useMemo(() => gateway ?? (data ? busiestGateway(data) : null), [data, gateway])
  const standings = useMemo(
    () => (data && shownGateway ? standingsFor(data, shownGateway) : []),
    [data, shownGateway],
  )

  const pages = useMemo(() => {
    const out: typeof standings[] = []
    for (let index = 0; index < standings.length; index += PER_PAGE) {
      out.push(standings.slice(index, index + PER_PAGE))
    }
    return out
  }, [standings])

  // A page asked for in the URL stays; the page only goes back to the top when
  // the board shrinks past it.
  useEffect(() => {
    if (!pages.length) return
    setPage((current) => (current < pages.length ? current : 0))
  }, [pages.length])

  useEffect(() => {
    if (pages.length < 2) return
    const id = window.setInterval(() => setPage((current) => (current + 1) % pages.length), PAGE_MS)
    return () => window.clearInterval(id)
  }, [pages.length])

  const visible = pages[Math.min(page, Math.max(pages.length - 1, 0))] ?? []
  const from = pages.length ? Math.min(page, pages.length - 1) * PER_PAGE + 1 : 0
  const to = from + visible.length - 1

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
          <div className="tvStage">{shownGateway ? `${gatewayShort(shownGateway)} standings` : 'Standings'}</div>
          <div className="tvClock">
            {clockText(now)}
            <span>{dayText(now)}</span>
          </div>
        </div>
      </header>

      {visible.length ? (
        <main className="standingsBody" style={{ '--rows': String(visible.length) } as CSSProperties}>
          <div className="standingsTitle">
            <b>College standings</b>
            <span>
              {shownGateway} · {from}–{to} of {standings.length}
            </span>
          </div>
          {visible.map((row) => (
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
      ) : (
        <div className="tvIdle">
          <h1>
            Awaiting <em>points</em>
          </h1>
          <p>No published result yet</p>
          <small>The standings appear here as the desk publishes each program&apos;s first, second and third places.</small>
        </div>
      )}

      <footer className="tvFoot">
        <span className="tvLive" data-stale={failing ? 'true' : 'false'}>
          <i />
          {failing ? 'Reconnecting' : 'Live'}
        </span>
        <span className="standingsFootInfo">
          <span>
            {standings.length} {standings.length === 1 ? 'college' : 'colleges'} scored
            {pages.length > 1 ? ` · page ${Math.min(page, pages.length - 1) + 1} of ${pages.length}` : ''}
          </span>
          <span>{updatedAt ? `Updated ${clockText(updatedAt)}` : 'Waiting for the first sync'}</span>
        </span>
      </footer>
    </div>
  )
}

const gateway = gatewayFromPath()
document.title = `Thanafus TV · Standings${gateway ? ` · ${gatewayShort(gateway)}` : ''}`
document.body.className = ''
document.documentElement.style.background = '#EDF6FD'
document.body.style.margin = '0'
document.body.style.overflow = 'hidden'

createRoot(document.getElementById('root')!).render(<StandingsBoard gateway={gateway} />)
