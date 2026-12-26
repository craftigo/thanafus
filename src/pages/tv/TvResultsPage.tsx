import React, { useEffect, useMemo, useState } from 'react'
import { fetchPublicSnapshot } from '@/lib/supabaseSync'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'

/**
 * The TV display: what the venue screens show while results are being published.
 *
 * It is public and has no sign-in, so a television is pointed at it once and left alone:
 *   /tv        every gateway together
 *   /tv/1      Gateway 1 · Azhiyur
 *   /tv/2      Gateway 2 · Athinhal
 *   /tv/3      Gateway 3 · Alakkode
 *
 * It reads the same public view the results page reads, keeps only the rows the admin
 * has published (they are the ones carrying a 1st, 2nd or 3rd place) and re-reads it
 * every fifteen seconds, so publishing in the admin panel appears on the screen with no
 * one touching the television. A stage with nothing published yet shows an idle card
 * instead of an empty page.
 */

const POLL_MS = 15000

const INK = '#0D0D0D'
const CREAM = '#F5F2EA'
const GOLD = '#F5A21F'
const CORAL = '#EF4E26'
const BLUE = '#2B388E'

interface Winner {
  place: 1 | 2 | 3
  name: string
  college: string
}

interface ProgramCard {
  key: string
  program: string
  gateway: string
  winners: Winner[]
}

/** The stage this screen is pinned to, from the path. Null means every gateway. */
function stageFromPath(pathname: string): string | null {
  const match = /^\/tv(?:\/(\d+))?\/?$/.exec(pathname)
  if (!match || !match[1]) return null
  const index = Number(match[1]) - 1
  return GATEWAYS[index] ?? null
}

function winnerName(score: Scoreish, participants: Personish[]): string {
  const team = (score.teamName ?? '').trim()
  if (team) return team
  const named = (score.participantIds ?? [])
    .map((id) => participants.find((person) => person.id === id)?.fullName ?? '')
    .map((name) => name.trim())
    .filter(Boolean)
  if (named.length === 0) return score.codeLetter ? `Entry ${score.codeLetter}` : 'Entry'
  return `${named.slice(0, 2).join(' & ')}${named.length > 2 ? ` + ${named.length - 2} more` : ''}`
}

interface Scoreish {
  eventId?: string
  gateway?: string
  collegeId?: string
  position?: number
  teamName?: string
  codeLetter?: string
  participantIds?: string[]
}

interface Personish {
  id: string
  fullName?: string
}

interface Eventish {
  id: string
  title?: string
}

interface Collegeish {
  id: string
  name?: string
  district?: string
}

export const TvResultsPage: React.FC = () => {
  const [cards, setCards] = useState<ProgramCard[]>([])
  const [loaded, setLoaded] = useState(false)
  const stage = useMemo(() => stageFromPath(window.location.pathname), [])

  useEffect(() => {
    let live = true
    const read = async () => {
      const snapshot = (await fetchPublicSnapshot()) as unknown as
        | {
            scores?: Scoreish[]
            events?: Eventish[]
            participants?: Personish[]
            colleges?: Collegeish[]
          }
        | null
      if (!live || !snapshot) return
      const events = snapshot.events ?? []
      const participants = snapshot.participants ?? []
      const colleges = snapshot.colleges ?? []
      const groups = new Map<string, ProgramCard>()
      for (const score of snapshot.scores ?? []) {
        const place = score.position
        if (place !== 1 && place !== 2 && place !== 3) continue
        const event = events.find((item) => item.id === score.eventId)
        if (!event) continue
        const college = colleges.find((item) => item.id === score.collegeId)
        const gateway = score.gateway || college?.district || GATEWAYS[0]
        if (stage && gateway !== stage) continue
        const key = `${score.eventId}::${gateway}`
        const card = groups.get(key) ?? { key, program: event.title ?? 'Program', gateway, winners: [] }
        card.winners.push({
          place,
          name: winnerName(score, participants),
          college: college?.name ?? '',
        })
        groups.set(key, card)
      }
      const next = [...groups.values()]
      next.forEach((card) => card.winners.sort((a, b) => a.place - b.place))
      next.sort((a, b) => a.program.localeCompare(b.program))
      if (!live) return
      setCards(next)
      setLoaded(true)
    }
    void read()
    const timer = window.setInterval(() => void read(), POLL_MS)
    return () => {
      live = false
      window.clearInterval(timer)
    }
  }, [stage])

  const heading = stage ? gatewayShort(stage) : 'All gateways'

  return (
    <div
      style={{
        minHeight: '100vh',
        background: `radial-gradient(circle at 50% 0%, #1a1a22 0%, ${INK} 60%)`,
        color: CREAM,
        fontFamily: 'Nunito, system-ui, sans-serif',
        padding: 'clamp(24px, 3vw, 56px)',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <header style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 24 }}>
        <div>
          <div style={{ fontSize: 'clamp(14px, 1.2vw, 22px)', letterSpacing: '.35em', color: GOLD, fontWeight: 800 }}>
            THANAFUS 7.0
          </div>
          <div style={{ fontSize: 'clamp(28px, 3.2vw, 64px)', fontWeight: 800, lineHeight: 1.1 }}>
            Published results · {heading}
          </div>
        </div>
        <div style={{ fontSize: 'clamp(14px, 1.1vw, 20px)', color: '#9aa0b5', letterSpacing: '.2em' }}>
          {stage ? stage : 'CDIC Inter-Collegiate Fest 2026–27'}
        </div>
      </header>

      {cards.length === 0 ? (
        <div
          style={{
            display: 'grid',
            placeItems: 'center',
            minHeight: '70vh',
            textAlign: 'center',
            gap: 18,
          }}
        >
          <div style={{ fontSize: 'clamp(32px, 4vw, 84px)', fontWeight: 800, color: GOLD }}>
            {loaded ? 'Waiting for the first result' : 'Loading results'}
          </div>
          <div style={{ fontSize: 'clamp(16px, 1.4vw, 26px)', color: '#b9bed0' }}>
            {stage ? `${stage} · nothing published yet` : 'Nothing published yet'}
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 520px), 1fr))',
            gap: 'clamp(16px, 1.6vw, 32px)',
            marginTop: 'clamp(20px, 2.2vw, 44px)',
          }}
        >
          {cards.map((card) => (
            <article
              key={card.key}
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(245,162,31,0.35)',
                borderRadius: 22,
                padding: 'clamp(16px, 1.4vw, 28px)',
              }}
            >
              <div
                style={{
                  fontSize: 'clamp(18px, 1.6vw, 34px)',
                  fontWeight: 800,
                  color: GOLD,
                  letterSpacing: '.04em',
                  marginBottom: 'clamp(8px, 0.8vw, 16px)',
                }}
              >
                {card.program}
                {!stage ? (
                  <span style={{ color: '#8f96ad', fontWeight: 700, fontSize: '0.6em', marginLeft: 12 }}>
                    {gatewayShort(card.gateway)}
                  </span>
                ) : null}
              </div>
              <div style={{ display: 'grid', gap: 'clamp(8px, 0.7vw, 14px)' }}>
                {card.winners.map((winner) => (
                  <div key={winner.place} style={{ display: 'flex', alignItems: 'center', gap: 'clamp(10px, 1vw, 20px)' }}>
                    <span
                      style={{
                        minWidth: 'clamp(38px, 3vw, 64px)',
                        textAlign: 'center',
                        borderRadius: 12,
                        padding: 'clamp(4px, 0.4vw, 8px) 0',
                        fontWeight: 900,
                        fontSize: 'clamp(16px, 1.4vw, 30px)',
                        background: winner.place === 1 ? GOLD : winner.place === 2 ? '#d9dce6' : CORAL,
                        color: winner.place === 2 ? '#20232b' : INK,
                      }}
                    >
                      {winner.place === 1 ? '1st' : winner.place === 2 ? '2nd' : '3rd'}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 'clamp(20px, 2vw, 44px)',
                          fontWeight: 800,
                          lineHeight: 1.15,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {winner.name}
                      </div>
                      {winner.college ? (
                        <div style={{ fontSize: 'clamp(12px, 1vw, 20px)', color: '#9aa0b5' }}>{winner.college}</div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}

      <footer
        style={{
          marginTop: 'clamp(20px, 2vw, 40px)',
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 'clamp(12px, 0.9vw, 18px)',
          color: '#7b8199',
          letterSpacing: '.18em',
        }}
      >
        <span>CDIC INTER-COLLEGIATE FEST · 2026–27</span>
        <span style={{ color: BLUE }}>LIVE · updates by itself</span>
      </footer>
    </div>
  )
}

export default TvResultsPage
