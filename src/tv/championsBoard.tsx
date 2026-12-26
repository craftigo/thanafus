import { useEffect, useRef } from 'react'
import type { ChampionRow } from './champions'
import './championsBoard.css'

/**
 * The champions screen for the venue TVs.
 *
 * Overall Champion, Runner-up and Second Runner-up across the top, then the
 * Senior and the Junior champion underneath - the three placings the fest
 * announces, in one frame. Everything is sized in vmin so it reads from across
 * the room and never scrolls.
 */

const PLACINGS = ['Overall Champion', 'Runner-up', 'Second Runner-up'] as const

const Card: React.FC<{ label: string; row: ChampionRow; kind: 'overall' | 'category'; index: number }> = ({
  label,
  row,
  kind,
  index,
}) => (
  <article className="championTvCard" data-kind={kind} data-index={index}>
    <span className="championTvLabel">{label}</span>
    <span className="championTvName">{row.name}</span>
    <span className="championTvPoints">
      {row.points}
      <small>pts</small>
    </span>
  </article>
)

export const ChampionsBoard: React.FC<{
  overall: ChampionRow[]
  senior: ChampionRow[]
  junior: ChampionRow[]
  gatewayLabel: string
}> = ({ overall, senior, junior, gatewayLabel }) => {
  const podium = overall.slice(0, 3)
  const bodyRef = useRef<HTMLElement | null>(null)

  // Nothing is ever clipped on a TV: if a long college name would not fit its
  // card, the names and the points step down together until it does.
  useEffect(() => {
    const body = bodyRef.current
    if (!body) return
    const base = { name: 4.6, points: 6.4 }
    let scale = 1
    const apply = () => {
      body.style.setProperty('--name-size', `${(base.name * scale).toFixed(2)}vmin`)
      body.style.setProperty('--points-size', `${(base.points * scale).toFixed(2)}vmin`)
    }
    apply()
    let guard = 0
    const overflowing = () =>
      Array.from(body.querySelectorAll<HTMLElement>('.championTvCard')).some(
        (card) => card.scrollHeight > card.clientHeight + 1,
      )
    while (overflowing() && guard < 18 && scale > 0.55) {
      scale -= 0.05
      apply()
      guard += 1
    }
  }, [overall, senior, junior])

  return (
    <main className="championsTvBody" ref={bodyRef}>
      <div className="championsTvTitle">
        <b>Champions</b>
        <span>{gatewayLabel}</span>
      </div>

      <div className="championsTvOverall">
        {podium.map((row, index) => (
          <Card key={row.collegeId} label={PLACINGS[index] ?? `#${index + 1}`} row={row} kind="overall" index={index} />
        ))}
        {podium.length === 0 ? <p className="championsTvEmpty">No points published yet</p> : null}
      </div>

      <div className="championsTvCategories">
        {senior[0] ? <Card label="Senior Champion" row={senior[0]} kind="category" index={0} /> : null}
        {junior[0] ? <Card label="Junior Champion" row={junior[0]} kind="category" index={1} /> : null}
      </div>
    </main>
  )
}
