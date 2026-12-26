import React, { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  BarChart3,
  Crown,
  Download,
  Medal,
  Minus,
  Search,
  Star,
  Table2,
  Trophy,
  Zap,
} from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useFestStore } from '@/store/useFestStore'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { GATEWAYS, collegeGateway, gatewayOrder, gatewayShort } from '@/utils/gateways'
import { codeLabel } from '@/utils/participantCodes'
import { downloadWinnerPoster, type WinnerPlace } from '@/utils/winnerPoster'

export const ResultsListPage: React.FC = () => {
  const events = useFestStore((s) => s.events)
  const scores = useFestStore((s) => s.scores)
  const colleges = useFestStore((s) => s.colleges)
  const registrations = useFestStore((s) => s.registrations)
  const participants = useFestStore((s) => s.participants)
  const showToast = useFestStore((s) => s.showToast)
  const [gatewayFilter, setGatewayFilter] = useState<string>('all')
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const published = events.filter((e) => e.resultsPublished)
  const resolveGw = (s: (typeof scores)[number]) =>
    s.gateway || colleges.find((c) => c.id === s.collegeId)?.district || 'Gateway 1 · Azhiyur'

  const handlePosterDownload = async (
    e: React.MouseEvent,
    evTitle: string,
    sc: (typeof scores)[number]
  ) => {
    e.preventDefault()
    e.stopPropagation()
    if (sc.position !== 1 && sc.position !== 2 && sc.position !== 3) return
    setDownloadingId(sc.id)
    try {
      const reg = registrations.find((r) => r.id === sc.registrationId)
      const col = colleges.find((c) => c.id === sc.collegeId)
      const firstPid = reg?.participantIds?.[0]
      const part = firstPid ? participants.find((p) => p.id === firstPid) : undefined
      const studentName =
        (reg?.participantIds || [])
          .map((pid) => participants.find((p) => p.id === pid)?.fullName)
          .filter(Boolean)
          .join(', ') ||
        reg?.teamName ||
        col?.shortName ||
        'Winner'
      await downloadWinnerPoster({
        place: sc.position as WinnerPlace,
        studentName,
        programName: evTitle,
        collegeName: col?.shortName || col?.name,
        participantId: firstPid,
        photoUrl: part?.photoUrl,
      })
      showToast(`Downloaded #${sc.position} Winner Poster for ${studentName}`)
    } catch {
      showToast('Could not generate winner poster')
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <section className="mx-auto max-w-[1400px] px-4 sm:px-8 py-14 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-[#38BDF8]">THANAFUS 7.0 Official Outcomes</p>
          <h1 className="font-heading text-3xl sm:text-5xl font-black mt-1">Festival Results</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {['all', 'Gateway 1 · Azhiyur', 'Gateway 2 · Athinhal', 'Gateway 3 · Alakkode'].map((gw) => (
            <button
              key={gw}
              type="button"
              onClick={() => setGatewayFilter(gw)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition ${
                gatewayFilter === gw
                  ? 'bg-[#38BDF8] text-[#111015]'
                  : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {gw === 'all' ? 'All Gateways' : gw}
            </button>
          ))}
        </div>
      </div>

      {published.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-[#17161B]/90 p-10 text-center space-y-2">
          <Trophy className="w-10 h-10 mx-auto text-[#F5A623]" />
          <h2 className="font-heading text-xl font-bold">No Results Published Yet</h2>
          <p className="text-xs text-slate-400">
            Official event outcomes will appear here as soon as judges submit scores and admins publish results.
          </p>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {published.map((ev, idx) => {
          const evScores = scores
            .filter((s) => s.eventId === ev.id && (gatewayFilter === 'all' || resolveGw(s) === gatewayFilter))
            .sort((a, b) => (a.position ?? 99) - (b.position ?? 99))
          return (
            <motion.div
              key={ev.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              whileHover={{ y: -4 }}
            >
              <Link
                to={`/results/${ev.id}`}
                className="block rounded-3xl border border-white/10 bg-[#17161B]/90 p-6 space-y-4 hover:border-[#F5A623] transition shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#1E2A78] text-[#F5A623] text-xs font-mono font-bold">
                    {ev.code}
                  </span>
                  <StatusBadge label="Published" variant="green" />
                </div>
                <h2 className="font-heading text-2xl font-extrabold text-white">{ev.title}</h2>
                <div className="space-y-2 pt-2">
                  {evScores.slice(0, 3).map((s) => {
                    const col = colleges.find((c) => c.id === s.collegeId)
                    const isPodium = s.position === 1 || s.position === 2 || s.position === 3
                    return (
                      <div key={s.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#131216] px-4 py-2.5 text-sm">
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="font-display font-black text-[#F5A623]">#{s.position ?? '-'}</span>
                          <span className="font-semibold truncate">{col?.shortName ?? s.collegeId}</span>
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-slate-400">
                            {codeLabel(s.codeLetter)} • {s.totalScore} pts • Grade {s.grade ?? '-'}
                          </span>
                          {isPodium && (
                            <button
                              type="button"
                              disabled={downloadingId === s.id}
                              onClick={(e) => handlePosterDownload(e, ev.title, s)}
                              title={`Download #${s.position} Winner Poster`}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#F4A629]/20 border border-[#F4A629]/40 px-2 py-1 text-[10px] font-bold text-[#F4A629] hover:bg-[#F4A629]/30 cursor-pointer disabled:opacity-50"
                            >
                              <Download className="w-3 h-3" />
                              Poster
                            </button>
                          )}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </Link>
            </motion.div>
          )
        })}
      </div>
      )}
    </section>
  )
}

export const EventResultDetailPage: React.FC = () => {
  const { eventId } = useParams()
  const events = useFestStore((s) => s.events)
  const scores = useFestStore((s) => s.scores)
  const colleges = useFestStore((s) => s.colleges)
  const registrations = useFestStore((s) => s.registrations)
  const participants = useFestStore((s) => s.participants)
  const showToast = useFestStore((s) => s.showToast)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const event = events.find((e) => e.id === eventId) ?? events[0]
  if (!event) {
    return (
      <section className="mx-auto max-w-[1100px] px-4 sm:px-8 py-14 text-sm text-slate-400">
        No event results available yet.
      </section>
    )
  }
  const evScores = scores.filter((s) => s.eventId === event.id).sort((a, b) => (a.position ?? 99) - (b.position ?? 99) || b.totalScore - a.totalScore)

  const handleDownloadOne = async (sc: (typeof scores)[number]) => {
    if (sc.position !== 1 && sc.position !== 2 && sc.position !== 3) return
    setDownloadingId(sc.id)
    try {
      const reg = registrations.find((r) => r.id === sc.registrationId)
      const col = colleges.find((c) => c.id === sc.collegeId)
      const firstPid = reg?.participantIds?.[0]
      const part = firstPid ? participants.find((p) => p.id === firstPid) : undefined
      const studentName =
        (reg?.participantIds || [])
          .map((pid) => participants.find((p) => p.id === pid)?.fullName)
          .filter(Boolean)
          .join(', ') ||
        reg?.teamName ||
        col?.shortName ||
        'Winner'
      await downloadWinnerPoster({
        place: sc.position as WinnerPlace,
        studentName,
        programName: event.title,
        collegeName: col?.shortName || col?.name,
        participantId: firstPid,
        photoUrl: part?.photoUrl,
      })
      showToast(`Downloaded #${sc.position} Winner Poster for ${studentName}`)
    } catch {
      showToast('Could not generate winner poster')
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <section className="mx-auto max-w-[1100px] px-4 sm:px-8 py-14 space-y-8">
      <Link to="/results" className="text-xs font-bold text-[#38BDF8] hover:underline">
        ← Back to Results
      </Link>
      <div className="rounded-3xl border border-white/10 bg-[#17161B]/90 p-6 sm:p-10 space-y-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="px-3 py-1 rounded-lg bg-[#1E2A78] text-[#F5A623] text-xs font-mono font-bold">{event.code}</span>
          <StatusBadge label={event.resultsPublished ? 'Official Result' : 'Pending Publication'} variant={event.resultsPublished ? 'green' : 'gold'} />
        </div>
        <h1 className="font-heading text-3xl sm:text-4xl font-black">{event.title}</h1>
        <div className="space-y-3">
          {evScores.map((s) => {
            const col = colleges.find((c) => c.id === s.collegeId)
            return (
              <div key={s.id} className="rounded-2xl bg-[#131216] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-[#1E2A78] text-[#F5A623] flex items-center justify-center font-display font-black">
                    {s.position ? `#${s.position}` : <Award className="w-4 h-4" />}
                  </div>
                  <div>
                    <p className="font-heading font-bold text-lg">{col?.name ?? s.collegeId}</p>
                    <p className="text-xs text-slate-400">
                      {codeLabel(s.codeLetter)} • {s.remarks}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="font-display text-2xl font-black text-[#38BDF8]">{s.totalScore} / 100</p>
                    <p className="text-xs text-slate-400">
                      Grade {s.grade ?? '-'} • +{s.pointsAwarded} College Pts
                    </p>
                  </div>
                  {(s.position === 1 || s.position === 2 || s.position === 3) && event.resultsPublished && (
                    <button
                      type="button"
                      disabled={downloadingId === s.id}
                      onClick={() => handleDownloadOne(s)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F4A629] to-[#FCD34D] text-[#111015] px-3.5 py-2 text-xs font-extrabold cursor-pointer shadow hover:brightness-105 disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Poster
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export const LeaderboardPage: React.FC = () => {
  const colleges = useFestStore((s) => s.colleges)
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const lockedCollegeSession = useFestStore((s) => s.lockedCollegeSession)
  const zones = useMemo(
    () =>
      Array.from(new Set([...GATEWAYS, ...colleges.map((c) => collegeGateway(c))])).filter((gw) =>
        colleges.some((c) => collegeGateway(c) === gw)
      ),
    [colleges]
  )

  // A signed-in leader lands on their own gateway; otherwise default to the first gateway (never show all together).
  const [zone, setZone] = useState(() => {
    if (lockedCollegeSession) {
      const own = colleges.find((c) => c.id === currentCollegeId)
      if (own) return collegeGateway(own)
    }
    return zones[0] ?? 'Gateway 1 · Azhiyur'
  })

  const activeZone = zones.includes(zone) ? zone : (zones[0] ?? '')
  const [query, setQuery] = useState('')
  const [viewMode, setViewMode] = useState<'table' | 'chart'>('table')
  const [sortBy, setSortBy] = useState<'rank' | 'totalPoints' | 'goldMedals'>('rank')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = colleges.filter((c) => {
      if (activeZone && collegeGateway(c) !== activeZone) return false
      if (q && !c.name.toLowerCase().includes(q) && !c.city.toLowerCase().includes(q)) return false
      return true
    })
    const mul = sortDir === 'asc' ? 1 : -1
    return [...list].sort((a, b) => (a[sortBy] - b[sortBy]) * mul)
  }, [colleges, activeZone, query, sortBy, sortDir])

  const podium = useMemo(() => {
    return [...colleges]
      .filter((c) => !activeZone || collegeGateway(c) === activeZone)
      .sort((a, b) => b.totalPoints - a.totalPoints || a.rank - b.rank)
      .slice(0, 3)
      .map((college, idx) => ({ college, label: ['1st Place', '2nd Place', '3rd Place'][idx] }))
  }, [colleges, activeZone])

  const chartData = useMemo(() => {
    const pool = activeZone ? colleges.filter((c) => collegeGateway(c) === activeZone) : colleges
    return [...pool]
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, 10)
      .map((c) => ({ name: c.shortName, total: c.totalPoints, earned: c.earnedPoints }))
  }, [colleges, activeZone])

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortBy(col)
      setSortDir(col === 'rank' ? 'asc' : 'desc')
    }
  }

  return (
    <section className="mx-auto max-w-[1400px] px-4 sm:px-8 py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-[#38BDF8]">
            THANAFUS 7.0 • Live Standings
          </p>
          <h1 className="font-heading text-3xl sm:text-5xl font-black mt-1">Championship Leaderboard</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
              viewMode === 'table' ? 'bg-[#1D9FD8] text-white' : 'bg-white/5 border border-white/10 text-slate-300'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" /> Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('chart')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
              viewMode === 'chart' ? 'bg-[#E85432] text-white' : 'bg-white/5 border border-white/10 text-slate-300'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" /> Charts
          </button>
          <Link
            to="/leaderboard/analytics"
            className="rounded-xl bg-[#F5A623] text-[#111015] px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Trophy className="w-3.5 h-3.5" /> Deep Analytics
          </Link>
        </div>
      </div>

      {/* Gateway Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {zones.map((z) => (
          <button
            key={z}
            type="button"
            onClick={() => setZone(z)}
            className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition ${
              activeZone === z
                ? 'bg-[#38BDF8] text-[#111015]'
                : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {z} ({colleges.filter((c) => collegeGateway(c) === z).length})
          </button>
        ))}
      </div>

      {/* Podium: top 3 of the selected gateway */}
      <p className="text-xs text-slate-400">
        Points and ranks are counted inside each gateway. Showing <span className="text-white font-semibold">{activeZone}</span> only, ranked against the colleges in that gateway.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {podium.map(({ college: c, label }, idx) => {
          const accents = [
            { border: 'border-[#F5A623]', badge: 'bg-[#F5A623] text-[#111015]', icon: Crown, label },
            { border: 'border-[#1D9FD8]', badge: 'bg-[#1D9FD8] text-white', icon: Medal, label },
            { border: 'border-[#E85432]', badge: 'bg-[#E85432] text-white', icon: Star, label },
          ][idx]
          const Icon = accents.icon
          return (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.08 }}
              whileHover={{ y: -6 }}
              className={`rounded-3xl bg-[#17161B]/90 border-2 ${accents.border} p-6 space-y-4 shadow-xl`}
            >
              <div className="flex items-center justify-between">
                <span className={`px-3 py-1 rounded-full text-xs font-black inline-flex items-center gap-1.5 ${accents.badge}`}>
                  <Icon className="w-3.5 h-3.5" /> {accents.label}
                </span>
                <span className="text-xs font-mono text-slate-400">{c.district}</span>
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-white leading-snug">{c.name}</h2>
                <p className="text-xs text-slate-400 mt-1">
                  🥇 {c.goldMedals} • 🥈 {c.silverMedals} • 🥉 {c.bronzeMedals}
                </p>
              </div>
              <div className="flex items-end justify-between pt-2 border-t border-white/10">
                <span className="text-xs text-slate-400">Net Total</span>
                <span className="text-3xl font-black text-[#F5A623]">{c.totalPoints}</span>
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Search + Gateway Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search college or city..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#17161B] border border-white/15 text-xs text-white outline-none"
          />
        </div>
        <CustomSelect
          value={activeZone}
          onChange={setZone}
          ariaLabel="Filter by Gateway"
          className="w-60"
          options={zones.map((z) => ({
            value: z,
            label: `${z} (${colleges.filter((c) => collegeGateway(c) === z).length})`,
          }))}
        />
      </div>

      {viewMode === 'chart' ? (
        <div className="rounded-3xl border border-white/10 bg-[#17161B]/90 p-6">
          <h2 className="font-heading text-lg font-bold mb-4 flex items-center gap-2 text-[#38BDF8]">
            <Zap className="w-4 h-4 text-[#F5A623]" /> Top 10 Colleges — Live Points Comparison
          </h2>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#111015', borderColor: '#1D9FD8', borderRadius: 12 }} />
                <Bar dataKey="earned" name="Earned" fill="#1D9FD8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="total" name="Net Total" fill="#F5A623" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#17161B]/90 overflow-x-auto shadow-xl">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#111015] text-xs uppercase tracking-wider text-slate-400 border-b border-white/10">
              <tr>
                <th className="px-4 py-3.5 cursor-pointer" onClick={() => toggleSort('rank')}>
                  <span className="inline-flex items-center gap-1">Rank <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="px-4 py-3.5">Move</th>
                <th className="px-4 py-3.5">College</th>
                <th className="px-4 py-3.5">Gateway</th>
                <th className="px-4 py-3.5 cursor-pointer" onClick={() => toggleSort('goldMedals')}>
                  <span className="inline-flex items-center gap-1">Medals <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="px-4 py-3.5">Earned</th>
                <th className="px-4 py-3.5">Penalty</th>
                <th className="px-4 py-3.5 text-right cursor-pointer" onClick={() => toggleSort('totalPoints')}>
                  <span className="inline-flex items-center gap-1 justify-end">Total <ArrowUpDown className="w-3 h-3" /></span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((c) => {
                const delta = c.previousRank - c.rank
                return (
                  <tr key={c.id} className="hover:bg-white/[0.04] transition">
                    <td className="px-4 py-3 font-display font-black text-[#F5A623]">
                      {c.rank === 1 ? (
                        <span className="inline-flex items-center gap-1" title="Gateway champion">
                          <Crown className="w-3.5 h-3.5" />#{c.rank}
                        </span>
                      ) : (
                        `#${c.rank}`
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {delta > 0 ? (
                        <span className="inline-flex items-center text-emerald-400 text-xs">
                          <ArrowUp className="w-3.5 h-3.5" />
                          {delta}
                        </span>
                      ) : delta < 0 ? (
                        <span className="inline-flex items-center text-rose-400 text-xs">
                          <ArrowDown className="w-3.5 h-3.5" />
                          {Math.abs(delta)}
                        </span>
                      ) : (
                        <Minus className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Link to={`/colleges/${c.id}`} className="font-semibold hover:text-[#38BDF8]">
                        {c.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">{collegeGateway(c)}</td>
                    <td className="px-4 py-3 text-xs">
                      🥇{c.goldMedals} 🥈{c.silverMedals} 🥉{c.bronzeMedals}
                    </td>
                    <td className="px-4 py-3">{c.earnedPoints}</td>
                    <td className="px-4 py-3 text-[#E85432]">{c.penaltyPoints > 0 ? `-${c.penaltyPoints}` : '0'}</td>
                    <td className="px-4 py-3 text-right font-display font-black text-lg text-[#38BDF8]">{c.totalPoints}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export const LeaderboardAnalyticsPage: React.FC = () => {
  const colleges = useFestStore((s) => s.colleges)
  const [zone, setZone] = useState('all')
  const zones = useMemo(
    () =>
      Array.from(new Set(colleges.map((c) => collegeGateway(c)))).sort(
        (a, b) => gatewayOrder(a) - gatewayOrder(b),
      ),
    [colleges],
  )
  // Ranks only compare inside a gateway, so the chart follows the same rule.
  const pool = zone === 'all' ? colleges : colleges.filter((c) => collegeGateway(c) === zone)
  const topTen = [...pool]
    .sort((a, b) => b.totalPoints - a.totalPoints || a.rank - b.rank)
    .slice(0, 10)
    .map((c) => ({
      name: c.shortName,
      earned: c.earnedPoints,
      penalty: c.penaltyPoints,
      total: c.totalPoints,
      gateway: gatewayShort(collegeGateway(c)),
    }))

  return (
    <section className="mx-auto max-w-[1400px] px-4 sm:px-8 py-14 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-[#38BDF8]">Data Visualization</p>
          <h1 className="font-heading text-3xl sm:text-5xl font-black mt-1">Leaderboard Analytics</h1>
        </div>
        <Link to="/leaderboard" className="text-sm font-bold text-[#F5A623] hover:underline">
          ← Back to Standings
        </Link>
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#17161B]/90 p-6 sm:p-8 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h2 className="font-heading text-xl font-bold flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#F5A623]" /> Top 10{' '}
            {zone === 'all' ? 'Colleges' : `${gatewayShort(zone)} Colleges`} — Earned vs Net Points
          </h2>
          <div className="flex flex-wrap gap-2">
            {[{ key: 'all', label: 'All Gateways' }, ...zones.map((z) => ({ key: z, label: gatewayShort(z) }))].map(
              (tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setZone(tab.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition ${
                    zone === tab.key
                      ? 'bg-[#38BDF8] text-[#111015]'
                      : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              ),
            )}
          </div>
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Points and ranks are counted inside each gateway; the chart lists the top colleges of the selected gateway.
        </p>
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topTen}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={{ backgroundColor: '#111015', borderColor: '#1D9FD8', borderRadius: 12 }} />
              <Bar dataKey="earned" name="Earned Points" fill="#1D9FD8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="total" name="Net Points" fill="#F5A623" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  )
}
