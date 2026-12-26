import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './champions.css'
import { festivalData, loadFestival, type Festival } from '@/festival/data'
import { fetchPublicSnapshot, fetchStateVersion } from '@/lib/supabaseSync'
import { supabase } from '@/utils/supabase'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'

/**
 * Junior and Senior champions.
 *
 * The fest already crowns a champion inside each gateway from the published
 * points. This board splits the same points by the item's own category, so the
 * Junior events crown a Junior champion and the Senior events crown a Senior
 * champion, each with its full ranking underneath.
 *
 * No points are recalculated and no scheme is invented: a college's total is the
 * `pointsAwarded` already sitting on its published rows, exactly as the standings
 * board adds them up. General-category items belong to neither champion and are
 * left out of both, and are counted separately on each row so nothing is hidden.
 */

const POLL_MS = 15000
const MAX_BACKOFF_MS = 120000

type Category = 'junior' | 'senior'

const CATEGORY_LABEL: Record<Category, string> = { junior: 'Junior', senior: 'Senior' }

interface ChampionRow {
  rank: number
  collegeId: string
  name: string
  points: number
  gold: number
  silver: number
  bronze: number
  general: number
}

/** The published points of one category, per college, ranked; a tie shares a rank. */
export function championTable(data: Festival, category: Category, gateway: string | null): ChampionRow[] {
  const events = new Map(data.events.map((event) => [event.id, event]))
  const colleges = new Map(data.colleges.map((college) => [college.id, college]))
  const rows = new Map<string, ChampionRow>()

  data.scores.forEach((score) => {
    const event = events.get(score.eventId)
    const college = colleges.get(score.collegeId)
    if (!event || !college) return
    const own = score.gateway || college.district || GATEWAYS[0]
    if (gateway && own !== gateway) return
    const categories = (event.ageCategories ?? []) as string[]
    const row = rows.get(college.id) ?? {
      rank: 0,
      collegeId: college.id,
      name: college.name,
      points: 0,
      gold: 0,
      silver: 0,
      bronze: 0,
      general: 0,
    }
    const points = Number(score.pointsAwarded) || 0
    if (categories.includes(category)) {
      row.points += points
      if (score.position === 1) row.gold += 1
      else if (score.position === 2) row.silver += 1
      else if (score.position === 3) row.bronze += 1
    } else if (categories.includes('general')) {
      row.general += points
    } else {
      return
    }
    rows.set(college.id, row)
  })

  const list = [...rows.values()]
    .filter((row) => row.points > 0)
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))

  let previousPoints: number | null = null
  let previousRank = 0
  list.forEach((row, index) => {
    if (previousPoints !== null && row.points === previousPoints) {
      row.rank = previousRank
      return
    }
    row.rank = index + 1
    previousPoints = row.points
    previousRank = row.rank
  })
  return list
}

const Crown: React.FC = () => (
  <svg className="championCrown" viewBox="0 0 32 24" aria-hidden="true">
    <path d="M2 21h28M4 21 2 7l8 6 6-10 6 10 8-6-2 14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
  </svg>
)

const Panel: React.FC<{ category: Category; rows: ChampionRow[]; gateway: string | null }> = ({ category, rows, gateway }) => {
  const champion = rows[0]
  const rest = rows.slice(1)
  return (
    <section className="championPanel" aria-labelledby={`champion-${category}`}>
      <div className="championHead">
        <span className="championTag">{CATEGORY_LABEL[category]}</span>
        <h2 id={`champion-${category}`}>{CATEGORY_LABEL[category]} Champion</h2>
        {gateway ? <span className="championScope">{gatewayShort(gateway)}</span> : null}
      </div>

      {champion ? (
        <div className="championCard">
          <Crown />
          <span className="championKicker">Champion college</span>
          <p className="championName">{champion.name}</p>
          <p className="championPoints">
            {champion.points}
            <small>points</small>
          </p>
          <p className="championMedals">
            <span data-medal="gold">{champion.gold} gold</span>
            <span data-medal="silver">{champion.silver} silver</span>
            <span data-medal="bronze">{champion.bronze} bronze</span>
          </p>
        </div>
      ) : (
        <p className="championEmpty">No {CATEGORY_LABEL[category].toLowerCase()} points published yet.</p>
      )}

      <ol className="championList">
        {(champion ? [champion, ...rest] : []).map((row) => (
          <li key={row.collegeId} className="championRow" data-rank={row.rank} data-leader={row.rank === 1 ? 'true' : 'false'}>
            <span className="championRank">{row.rank}</span>
            <span className="championRowName">
              {row.name}
              <small>
                {row.gold}G · {row.silver}S · {row.bronze}B
                {row.general > 0 ? ` · ${row.general} general` : ''}
              </small>
            </span>
            <span className="championRowPoints">
              {row.points}
              <small>pts</small>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function ChampionsPage() {
  const [data, setData] = useState<Festival | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [failing, setFailing] = useState(false)
  const [gateway, setGateway] = useState<string | null>(null)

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

  const junior = useMemo(() => (data ? championTable(data, 'junior', gateway) : []), [data, gateway])
  const senior = useMemo(() => (data ? championTable(data, 'senior', gateway) : []), [data, gateway])

  return (
    <div className="championsPage">
      <header className="championTop">
        <span className="championWordmark">
          THANAFUS <i>7.0</i>
        </span>
        <span className="championEyebrow">
          <i />
          Junior &amp; Senior champions · CDIC Inter-Collegiate Fest
        </span>
        <span className="championLive" data-stale={failing ? 'true' : 'false'}>
          <i />
          {failing ? 'Reconnecting' : 'Live'}
        </span>
      </header>

      <div className="championFilters" role="group" aria-label="Which colleges to rank">
        <button type="button" className="championFilter" aria-pressed={gateway === null} onClick={() => setGateway(null)}>
          All colleges
        </button>
        {GATEWAYS.map((name) => (
          <button
            key={name}
            type="button"
            className="championFilter"
            aria-pressed={gateway === name}
            onClick={() => setGateway(name)}
          >
            {gatewayShort(name)}
          </button>
        ))}
      </div>

      <main className="championGrid">
        <Panel category="junior" rows={junior} gateway={gateway} />
        <Panel category="senior" rows={senior} gateway={gateway} />
      </main>

      <footer className="championFoot">
        <span>
          Points are the published points of each item, junior items for the Junior champion and senior items for the
          Senior champion. General-category points are shown on the row but do not count towards either.
        </span>
        <span>{updatedAt ? `Updated ${new Date(updatedAt).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}` : 'Waiting for the first sync'}</span>
      </footer>
    </div>
  )
}

document.title = 'Thanafus 7.0 · Junior & Senior champions'
document.body.className = ''
document.documentElement.style.background = '#EDF6FD'
document.body.style.margin = '0'

createRoot(document.getElementById('root')!).render(<ChampionsPage />)
