import React, { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Crown, Download, Medal, Trophy } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { buildTablePdf, downloadBlob } from '@/utils/schedulePdf'
import { useFestStore } from '@/store/useFestStore'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'
import { cn } from '@/utils/cn'

/**
 * Overall, Senior and Junior champions.
 *
 * Three blocks, in the order the fest announces them:
 *   Overall  - every published point, junior, senior and general together
 *   Senior   - only the senior items
 *   Junior   - only the junior items
 *
 * Nothing is recalculated and no scheme is invented: a college's total is the
 * `pointsAwarded` already on its published rows, the same number the Results page
 * and the venue board add up. A tie shares a rank.
 */

type Category = 'junior' | 'senior'

const LABEL: Record<Category, string> = { junior: 'Junior', senior: 'Senior' }
const PLACINGS = ['Champion', 'Runner-up', 'Second Runner-up'] as const

interface ScoredItem {
  id: string
  code: string
  title: string
  category: 'junior' | 'senior' | 'general'
  place?: 1 | 2 | 3
  grade?: string
  points: number
}

interface Row {
  rank: number
  collegeId: string
  name: string
  points: number
  gold: number
  silver: number
  bronze: number
  general: number
}

export const AdminChampionsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const events = useFestStore((s) => s.events)
  const scores = useFestStore((s) => s.scores)
  const colleges = useFestStore((s) => s.colleges)
  const [gateway, setGateway] = useState<string>('all')
  const [detail, setDetail] = useState<{ collegeId: string; name: string } | null>(null)

  const table = useMemo(() => {
    const byId = new Map(events.map((event) => [event.id, event]))
    const collegeById = new Map(colleges.map((college) => [college.id, college]))

    const rank = (rows: Map<string, Row>): Row[] => {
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

    const items = new Map<string, ScoredItem[]>()

    const build = (category: Category | 'all'): Row[] => {
      const rows = new Map<string, Row>()
      scores.forEach((score) => {
        if (score.status !== 'published') return
        const event = byId.get(score.eventId)
        const college = collegeById.get(score.collegeId)
        if (!event || !college) return
        const own = score.gateway || college.district || GATEWAYS[0]
        if (gateway !== 'all' && own !== gateway) return
        const categories = (event.ageCategories ?? []) as string[]
        const isJunior = categories.includes('junior')
        const isSenior = categories.includes('senior')
        const isGeneral = categories.includes('general')
        if (category === 'junior' && !isJunior && !isGeneral) return
        if (category === 'senior' && !isSenior && !isGeneral) return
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
        if (category === 'all') {
          // The item list is built once, on the overall pass, so the list and every
          // total come from the very same published rows.
          const list = items.get(college.id) ?? []
          list.push({
            id: score.id,
            code: event.code,
            title: event.title,
            category: isJunior ? 'junior' : isSenior ? 'senior' : 'general',
            place: score.position,
            grade: score.grade,
            points,
          })
          items.set(college.id, list)
        }
        const counts = category === 'all' || (category === 'junior' && isJunior) || (category === 'senior' && isSenior)
        if (counts) {
          row.points += points
          if (score.position === 1) row.gold += 1
          else if (score.position === 2) row.silver += 1
          else if (score.position === 3) row.bronze += 1
        } else {
          row.general += points
        }
        rows.set(college.id, row)
      })
      return rank(rows)
    }

    const overall = build('all')
    const senior = build('senior')
    const junior = build('junior')
    items.forEach((list) => list.sort((a, b) => b.points - a.points || a.code.localeCompare(b.code, undefined, { numeric: true })))
    return { overall, senior, junior, items }
  }, [colleges, events, gateway, scores])

  const card = cn('rounded-2xl border p-4 sm:p-5', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')
  const soft = light ? 'bg-[#0D0D0D]/5 border-[#0D0D0D]/12' : 'bg-white/[0.06] border-white/15'

  const Ranking: React.FC<{ rows: Row[]; skip?: number }> = ({ rows, skip = 0 }) => (
    <div className="space-y-1.5">
      {rows.slice(skip).map((row) => (
        <button
          key={row.collegeId}
          type="button"
          onClick={() => setDetail({ collegeId: row.collegeId, name: row.name })}
          className={cn(
            'w-full text-left cursor-pointer transition hover:brightness-110 flex items-center gap-2.5 rounded-lg border px-2.5 py-1.5',
            row.rank === 1
              ? light ? 'border-[#0D0D0D]/25 bg-[#0D0D0D]/[0.03]' : 'border-[#FCE08B]/35 bg-[#FCE08B]/[0.06]'
              : light ? 'border-[#0D0D0D]/10' : 'border-white/10'
          )}
        >
          <span className={cn('grid place-items-center w-6 h-6 shrink-0 rounded-full border text-[11px] font-bold', light ? 'border-[#0D0D0D]/20' : 'border-white/20')}>
            {row.rank}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold">{row.name}</span>
            <span className="block text-[10px] uppercase tracking-wider opacity-55">
              {row.gold}G · {row.silver}S · {row.bronze}B{row.general > 0 ? ` · ${row.general} general` : ''}
            </span>
          </span>
          <span className="font-heading text-sm font-bold tabular-nums">
            {row.points}
            <span className="text-[9px] font-semibold uppercase opacity-55 ml-1">pts</span>
          </span>
        </button>
      ))}
    </div>
  )

  const Panel: React.FC<{ category: Category; rows: Row[] }> = ({ category, rows }) => {
    const champion = rows[0]
    return (
      <section className={card}>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider border', soft)}>
              <Crown className="w-3 h-3" />
              {LABEL[category]}
            </span>
            <h2 className="font-heading text-lg font-bold">{LABEL[category]} Champion</h2>
          </div>
          <span className="text-[10px] uppercase tracking-wider opacity-60">
            {gateway === 'all' ? 'All colleges' : gatewayShort(gateway)}
          </span>
        </div>

        {champion ? (
          <button
            type="button"
            onClick={() => setDetail({ collegeId: champion.collegeId, name: champion.name })}
            className={cn('w-full text-left cursor-pointer transition hover:brightness-110 rounded-xl border p-4', light ? 'bg-[#FFF6E6] border-[#0D0D0D]/15' : 'bg-[#FCE08B]/10 border-[#FCE08B]/30')}
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] opacity-60">Champion college</p>
            <p className="font-heading text-xl sm:text-2xl font-black leading-tight mt-0.5">{champion.name}</p>
            <div className="flex items-end gap-3 mt-1.5">
              <p className={cn('font-heading text-3xl font-black leading-none', light ? 'text-[#B45309]' : 'text-[#FCE08B]')}>
                {champion.points}
                <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60 ml-1">pts</span>
              </p>
              <p className="text-[11px] font-semibold opacity-70 pb-0.5">
                {champion.gold}G · {champion.silver}S · {champion.bronze}B
              </p>
            </div>
          </button>
        ) : (
          <p className={cn('rounded-xl border border-dashed p-4 text-center text-xs opacity-60', light ? 'border-[#0D0D0D]/20' : 'border-white/20')}>
            No {LABEL[category].toLowerCase()} points published yet.
          </p>
        )}

        <div className="mt-3">
          <Ranking rows={rows} />
        </div>
      </section>
    )
  }

  const podium = table.overall.slice(0, 3)

  /*
   * The printable sheet: the same three blocks, each ranked first to last, built
   * from the very rows the page shows and through the same gateway filter. It
   * uses the dashboard's own table PDF, the one the published-results export
   * uses, so a printed champions sheet looks like every other sheet the fest
   * prints.
   */
  const exportChampionsPdf = () => {
    const scope = gateway === 'all' ? 'All colleges' : gatewayShort(gateway)
    const printedOn = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    const placingOf = (rank: number) => PLACINGS[rank - 1] ?? ''
    const section = (heading: string, rows: Row[]) => ({
      heading,
      emptyNote: 'No published points yet.',
      columns: [
        { label: 'Rank', width: 40 },
        { label: 'Placing', width: 104 },
        { label: 'College', width: 246 },
        { label: 'G', width: 24 },
        { label: 'S', width: 24 },
        { label: 'B', width: 24 },
        { label: 'Pts', width: 40 },
      ],
      rows: rows.map((row) => [
        String(row.rank),
        placingOf(row.rank),
        row.name,
        String(row.gold),
        String(row.silver),
        String(row.bronze),
        String(row.points),
      ]),
    })
    const blob = buildTablePdf({
      title: 'THANAFUS 7.0 - CHAMPIONS',
      subtitle: `${scope} - Overall, Senior and Junior`,
      meta: `CDIC Inter-Collegiate Fest 2026-27 - GATE WAY 1 - Printed ${printedOn}`,
      sections: [
        section('Overall Championship', table.overall),
        section('Senior Champion', table.senior),
        section('Junior Champion', table.junior),
      ],
    })
    downloadBlob(blob, 'thanafus-champions.pdf')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Champions</h1>
          <p className="text-xs opacity-70 mt-1">
            Overall first - every published point, junior, senior and general together - then the Senior and Junior
            champions from the points of their own items.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportChampionsPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF4D2E] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF
          </button>
          <Medal className="w-4 h-4 opacity-60" />
          <select
            value={gateway}
            onChange={(event) => setGateway(event.target.value)}
            className={cn('rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer', light ? 'border-[#0D0D0D]/20 bg-white' : 'border-white/20 bg-[#17161B]')}
          >
            <option value="all" className="text-black">All colleges</option>
            {GATEWAYS.map((name) => (
              <option key={name} value={name} className="text-black">
                {gatewayShort(name)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className={card}>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider border', light ? 'bg-[#0D0D0D] text-white border-[#0D0D0D]' : 'bg-[#FCE08B] text-[#14151C] border-[#FCE08B]')}>
              <Trophy className="w-3 h-3" />
              Overall
            </span>
            <h2 className="font-heading text-lg font-bold">Overall Championship</h2>
          </div>
          <span className="text-[10px] uppercase tracking-wider opacity-60">
            {gateway === 'all' ? 'All colleges' : gatewayShort(gateway)}
          </span>
        </div>

        {podium.length ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {podium.map((row, index) => (
              <button
                key={row.collegeId}
                type="button"
                onClick={() => setDetail({ collegeId: row.collegeId, name: row.name })}
                className={cn(
                  'text-left cursor-pointer transition hover:brightness-110 rounded-xl border p-3.5',
                  index === 0
                    ? light ? 'bg-[#FFF6E6] border-[#0D0D0D]/20' : 'bg-[#FCE08B]/12 border-[#FCE08B]/35'
                    : light ? 'bg-[#0D0D0D]/[0.02] border-[#0D0D0D]/12' : 'bg-white/[0.04] border-white/12'
                )}
              >
                <div className="flex items-center gap-1.5">
                  {index === 0 ? <Crown className="w-3.5 h-3.5 opacity-80" /> : null}
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] opacity-65">
                    {PLACINGS[index] ?? `#${index + 1}`}
                  </p>
                </div>
                <p className="font-heading text-base sm:text-lg font-black leading-tight mt-1">{row.name}</p>
                <div className="flex items-end gap-2.5 mt-1">
                  <p className={cn('font-heading text-2xl font-black leading-none', index === 0 ? light ? 'text-[#B45309]' : 'text-[#FCE08B]' : '')}>
                    {row.points}
                    <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60 ml-1">pts</span>
                  </p>
                  <p className="text-[10px] font-semibold opacity-65 pb-0.5">
                    {row.gold}G · {row.silver}S · {row.bronze}B
                  </p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <p className={cn('rounded-xl border border-dashed p-4 text-center text-xs opacity-60', light ? 'border-[#0D0D0D]/20' : 'border-white/20')}>
            No points published yet.
          </p>
        )}

        {table.overall.length > 3 ? (
          <div className="mt-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] opacity-55 mb-1.5">The rest of the tally</p>
            <Ranking rows={table.overall} skip={3} />
          </div>
        ) : null}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel category="senior" rows={table.senior} />
        <Panel category="junior" rows={table.junior} />
      </div>

      <p className="text-[11px] opacity-55">
        Points are the pointsAwarded already recorded on published rows; nothing is recalculated here. Overall counts
        junior, senior and general items together. Tap any college to see the items behind its marks.
      </p>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.name ?? ''}
        subtitle="Published items this college scored in, highest points first"
        light={light}
        sheetOnMobile
        maxWidth="max-w-3xl"
      >
        {detail ? (
          <div className="space-y-4">
            {(() => {
              const list = table.items.get(detail.collegeId) ?? []
              const group = (category: ScoredItem['category']) => list.filter((item) => item.category === category)
              const total = (items: ScoredItem[]) => items.reduce((sum, item) => sum + item.points, 0)
              const senior = group('senior')
              const junior = group('junior')
              const general = group('general')
              const chips: Array<[string, number]> = [
                ['Overall', total(list)],
                ['Senior', total(senior)],
                ['Junior', total(junior)],
                ['General', total(general)],
              ]
              const section = (label: string, items: ScoredItem[], note?: string) =>
                items.length ? (
                  <div>
                    <div className="flex items-baseline justify-between gap-2 mb-1.5">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] opacity-60">
                        {label}
                        {note ? <span className="normal-case tracking-normal opacity-80"> · {note}</span> : null}
                      </p>
                      <p className="text-[11px] font-semibold opacity-70">{total(items)} pts</p>
                    </div>
                    <div className="space-y-1.5">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className={cn(
                            'flex items-center gap-2.5 rounded-lg border px-2.5 py-1.5',
                            light ? 'border-[#0D0D0D]/10' : 'border-white/10'
                          )}
                        >
                          <span className={cn('shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold tabular-nums', soft)}>
                            {item.code}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold">{item.title}</span>
                            <span className="block text-[10px] uppercase tracking-wider opacity-55">
                              {item.place ? `${item.place === 1 ? '1st' : item.place === 2 ? '2nd' : '3rd'} place` : 'No place'}
                              {item.grade ? ` · grade ${item.grade}` : ''}
                            </span>
                          </span>
                          <span className="font-heading text-sm font-bold tabular-nums">
                            {item.points}
                            <span className="text-[9px] font-semibold uppercase opacity-55 ml-1">pts</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null

              if (!list.length) {
                return <p className="py-6 text-center text-xs opacity-60">No published items for this college yet.</p>
              }

              return (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {chips.map(([label, value]) => (
                      <div key={label} className={cn('rounded-xl border p-2.5', soft)}>
                        <p className="text-[9px] font-semibold uppercase tracking-[0.16em] opacity-60">{label}</p>
                        <p className="font-heading text-xl font-black leading-tight tabular-nums">{value}</p>
                      </div>
                    ))}
                  </div>
                  {section('Senior items', senior)}
                  {section('Junior items', junior)}
                  {section('General items', general, 'not counted towards the Senior or Junior champion')}
                </>
              )
            })()}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
