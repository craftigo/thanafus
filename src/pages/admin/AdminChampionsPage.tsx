import React, { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Crown, Medal } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'
import { cn } from '@/utils/cn'

/**
 * Junior and Senior champions.
 *
 * The fest crowns a champion from the published points. This splits the same
 * points by the item's own category, so the Junior items crown a Junior champion
 * and the Senior items crown a Senior champion, each with its ranking underneath.
 *
 * Nothing is recalculated and no scheme is invented: a college's total is the
 * `pointsAwarded` already on its published rows, exactly the number the Results
 * page and the venue board add up. General-category items belong to neither
 * champion; their points are shown on the row so nothing is hidden.
 */

type Category = 'junior' | 'senior'

const LABEL: Record<Category, string> = { junior: 'Junior', senior: 'Senior' }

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

  const table = useMemo(() => {
    const byId = new Map(events.map((event) => [event.id, event]))
    const build = (category: Category): Row[] => {
      const rows = new Map<string, Row>()
      scores.forEach((score) => {
        if (score.status !== 'published') return
        const event = byId.get(score.eventId)
        const college = colleges.find((item) => item.id === score.collegeId)
        if (!event || !college) return
        const own = score.gateway || college.district || GATEWAYS[0]
        if (gateway !== 'all' && own !== gateway) return
        const categories = (event.ageCategories ?? []) as string[]
        if (!categories.includes(category) && !categories.includes('general')) return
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
        } else {
          row.general += points
        }
        rows.set(college.id, row)
      })
      const list = [...rows.values()].filter((row) => row.points > 0).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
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
    return { junior: build('junior'), senior: build('senior') }
  }, [colleges, events, gateway, scores])

  const card = cn('rounded-2xl border p-4 sm:p-5', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')

  const Panel: React.FC<{ category: Category; rows: Row[] }> = ({ category, rows }) => {
    const champion = rows[0]
    return (
      <section className={card}>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider border', light ? 'bg-[#0D0D0D]/5 border-[#0D0D0D]/12' : 'bg-white/[0.06] border-white/15')}>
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
          <div className={cn('rounded-xl border p-4', light ? 'bg-[#FFF6E6] border-[#0D0D0D]/15' : 'bg-[#FCE08B]/10 border-[#FCE08B]/30')}>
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
          </div>
        ) : (
          <p className={cn('rounded-xl border border-dashed p-4 text-center text-xs opacity-60', light ? 'border-[#0D0D0D]/20' : 'border-white/20')}>
            No {LABEL[category].toLowerCase()} points published yet.
          </p>
        )}

        <div className="mt-3 space-y-1.5">
          {rows.map((row) => (
            <div
              key={row.collegeId}
              className={cn(
                'flex items-center gap-2.5 rounded-lg border px-2.5 py-1.5',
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
            </div>
          ))}
        </div>
      </section>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Junior &amp; Senior Champions</h1>
          <p className="text-xs opacity-70 mt-1">
            The published points split by each item's category: junior items crown the Junior champion, senior items the
            Senior champion. General-category points are shown on the row but count for neither.
          </p>
        </div>
        <div className="flex items-center gap-2">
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

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel category="junior" rows={table.junior} />
        <Panel category="senior" rows={table.senior} />
      </div>

      <p className="text-[11px] opacity-55">
        Points are the pointsAwarded already recorded on published rows; nothing is recalculated here.
      </p>
    </div>
  )
}
