import React, { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, Award, BarChart3, Minus, Trophy } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useFestStore } from '@/store/useFestStore'
import { StatusBadge } from '@/components/ui/StatusBadge'

export const ResultsListPage: React.FC = () => {
  const events = useFestStore((s) => s.events)
  const scores = useFestStore((s) => s.scores)
  const colleges = useFestStore((s) => s.colleges)
  const published = events.filter((e) => e.resultsPublished)

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#D9FF3F]">Published Outcomes (Demo)</p>
        <h1 className="font-heading text-3xl sm:text-5xl font-bold mt-1">Festival Results</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {published.map((ev) => {
          const evScores = scores
            .filter((s) => s.eventId === ev.id)
            .sort((a, b) => (a.position ?? 99) - (b.position ?? 99))
          return (
            <Link
              key={ev.id}
              to={`/results/${ev.id}`}
              className="rounded-3xl border border-[#D9FF3F]/20 bg-[#161616] p-6 space-y-4 hover:border-[#D9FF3F] transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-[#D9FF3F]">{ev.code}</span>
                <StatusBadge label="Published" variant="green" />
              </div>
              <h2 className="font-heading text-2xl font-bold">{ev.title}</h2>
              <div className="space-y-2 pt-2">
                {evScores.slice(0, 3).map((s) => {
                  const col = colleges.find((c) => c.id === s.collegeId)
                  return (
                    <div key={s.id} className="flex items-center justify-between rounded-xl bg-[#0D0D0D] px-4 py-2.5 text-sm">
                      <span className="flex items-center gap-2">
                        <span className="font-display font-bold text-[#D9FF3F]">#{s.position ?? '-'}</span>
                        <span>{col?.shortName ?? s.collegeId}</span>
                      </span>
                      <span className="text-xs text-[#8E8E86]">
                        Code {s.codeLetter} • {s.totalScore} pts • Grade {s.grade}
                      </span>
                    </div>
                  )
                })}
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

export const EventResultDetailPage: React.FC = () => {
  const { eventId } = useParams()
  const events = useFestStore((s) => s.events)
  const scores = useFestStore((s) => s.scores)
  const colleges = useFestStore((s) => s.colleges)
  const event = events.find((e) => e.id === eventId) ?? events[0]
  const evScores = scores
    .filter((s) => s.eventId === event.id)
    .sort((a, b) => b.totalScore - a.totalScore)

  return (
    <section className="mx-auto max-w-[1100px] px-4 sm:px-8 py-14 space-y-8">
      <Link to="/results" className="text-xs text-[#D9FF3F] hover:underline">← Back to Results</Link>
      <div className="rounded-3xl border border-[#D9FF3F]/20 bg-[#161616] p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-mono text-[#D9FF3F]">{event.code}</span>
          <StatusBadge label={event.resultsPublished ? 'Official Demo Result' : 'Pending Publication'} variant={event.resultsPublished ? 'green' : 'gold'} />
        </div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold">{event.title}</h1>
        <div className="space-y-3">
          {evScores.map((s) => {
            const col = colleges.find((c) => c.id === s.collegeId)
            return (
              <div key={s.id} className="rounded-2xl bg-[#0D0D0D] border border-[#D9FF3F]/15 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-[#D9FF3F]/15 text-[#D9FF3F] flex items-center justify-center font-display font-bold">
                    {s.position ? `#${s.position}` : <Award className="w-4 h-4" />}
                  </div>
                  <div>
                    <p className="font-heading font-semibold text-lg">{col?.name ?? s.collegeId}</p>
                    <p className="text-xs text-[#8E8E86]">Code {s.codeLetter} • {s.remarks}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-display text-2xl font-bold text-[#D9FF3F]">{s.totalScore} / 100</p>
                  <p className="text-xs text-[#8E8E86]">Grade {s.grade} • +{s.pointsAwarded} College Pts</p>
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
  const [district, setDistrict] = useState('all')
  const filtered = useMemo(
    () => (district === 'all' ? colleges : colleges.filter((c) => c.district === district)),
    [colleges, district]
  )
  const districts = useMemo(() => Array.from(new Set(colleges.map((c) => c.district))), [colleges])

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#D9FF3F]">50-College Championship</p>
          <h1 className="font-heading text-3xl sm:text-5xl font-bold mt-1">Overall Leaderboard</h1>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            aria-label="Filter by zone"
            className="rounded-full border border-[#D9FF3F]/25 bg-[#161616] px-4 py-2 text-xs outline-none"
          >
            <option value="all">All Zones</option>
            {districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <Link to="/leaderboard/analytics" className="rounded-full bg-[#D9FF3F] text-[#0D0D0D] px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5" /> Analytics
          </Link>
        </div>
      </div>

      <div className="rounded-2xl border border-[#D9FF3F]/20 bg-[#161616] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#0D0D0D] text-xs uppercase tracking-wider text-[#8E8E86] border-b border-[#D9FF3F]/15">
            <tr>
              <th className="px-4 py-3.5">Rank</th>
              <th className="px-4 py-3.5">Move</th>
              <th className="px-4 py-3.5">College</th>
              <th className="px-4 py-3.5">Zone</th>
              <th className="px-4 py-3.5">Medals (G/S/B)</th>
              <th className="px-4 py-3.5">Earned</th>
              <th className="px-4 py-3.5">Penalty</th>
              <th className="px-4 py-3.5 text-right">Total Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D9FF3F]/10">
            {filtered.map((c) => {
              const delta = c.previousRank - c.rank
              return (
                <tr key={c.id} className="hover:bg-[#1F1F1D]/35 transition">
                  <td className="px-4 py-3 font-display font-bold text-[#D9FF3F]">#{c.rank}</td>
                  <td className="px-4 py-3">
                    {delta > 0 ? (
                      <span className="inline-flex items-center text-emerald-400 text-xs"><ArrowUp className="w-3.5 h-3.5" />{delta}</span>
                    ) : delta < 0 ? (
                      <span className="inline-flex items-center text-rose-400 text-xs"><ArrowDown className="w-3.5 h-3.5" />{Math.abs(delta)}</span>
                    ) : (
                      <Minus className="w-3.5 h-3.5 text-[#8E8E86]" />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Link to={`/colleges/${c.id}`} className="font-medium hover:text-[#D9FF3F]">
                      {c.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[#8E8E86]">{c.district}</td>
                  <td className="px-4 py-3 text-xs">{c.goldMedals} / {c.silverMedals} / {c.bronzeMedals}</td>
                  <td className="px-4 py-3">{c.earnedPoints}</td>
                  <td className="px-4 py-3 text-rose-400">{c.penaltyPoints > 0 ? `-${c.penaltyPoints}` : '0'}</td>
                  <td className="px-4 py-3 text-right font-display font-bold text-lg text-[#D9FF3F]">{c.totalPoints}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export const LeaderboardAnalyticsPage: React.FC = () => {
  const colleges = useFestStore((s) => s.colleges)
  const topTen = colleges.slice(0, 10).map((c) => ({
    name: c.shortName,
    earned: c.earnedPoints,
    penalty: c.penaltyPoints,
    total: c.totalPoints,
  }))

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#D9FF3F]">Data Visualization</p>
          <h1 className="font-heading text-3xl sm:text-5xl font-bold mt-1">Leaderboard Analytics</h1>
        </div>
        <Link to="/leaderboard" className="text-sm text-[#D9FF3F] hover:underline">← Back to Standings</Link>
      </div>

      <div className="rounded-3xl border border-[#D9FF3F]/20 bg-[#161616] p-6 sm:p-8">
        <h2 className="font-heading text-xl font-semibold mb-6 flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#D9FF3F]" /> Top 10 Colleges — Earned vs Net Points
        </h2>
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topTen}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(211,174,114,0.12)" />
              <XAxis dataKey="name" stroke="#8E8E86" fontSize={12} />
              <YAxis stroke="#8E8E86" fontSize={12} />
              <Tooltip contentStyle={{ backgroundColor: '#0D0D0D', borderColor: '#D9FF3F', borderRadius: 12 }} />
              <Bar dataKey="earned" name="Earned Points" fill="#D9FF3F" radius={[6, 6, 0, 0]} />
              <Bar dataKey="total" name="Net Points" fill="#3E8E6E" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  )
}
