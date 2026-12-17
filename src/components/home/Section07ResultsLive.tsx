import React, { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Trophy } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { collegeGateway, gatewayShort } from '@/utils/gateways'

gsap.registerPlugin(ScrollTrigger)

interface Props {
  intensity: number
  reducedMotion: boolean
}

export const Section07ResultsLive: React.FC<Props> = ({ reducedMotion }) => {
  const sectionRef = useRef<HTMLElement>(null)
  const colleges = useFestStore((s) => s.colleges)
  const events = useFestStore((s) => s.events)
  const registrations = useFestStore((s) => s.registrations)

  const publishedCount = events.filter((e) => e.resultsPublished).length
  const scoredTeams = colleges.filter((c) => c.totalPoints > 0).slice(0, 5)

  useLayoutEffect(() => {
    if (reducedMotion || !sectionRef.current) return
    const ctx = gsap.context(() => {
      gsap.from(sectionRef.current?.querySelectorAll('[data-stat-card]') ?? [], {
        y: 30,
        opacity: 0,
        stagger: 0.1,
        duration: 0.6,
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 75%',
          toggleActions: 'play none none reverse',
        },
      })
    }, sectionRef)

    return () => ctx.revert()
  }, [reducedMotion])

  return (
    <section
      id="sec-07"
      ref={sectionRef}
      className="relative overflow-hidden bg-white text-[#231F20] px-4 sm:px-8 py-24 sm:py-32"
    >
      <div className="max-w-[1280px] mx-auto space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-[0.25em] text-[#E45231]">
              07 — Results &amp; Leaderboard
            </span>
            <h2 className="font-heading text-3xl sm:text-5xl font-black text-[#33359B] mt-1">
              Live Official Standings
            </h2>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/leaderboard"
              className="px-5 py-2.5 rounded-full bg-[#33359B] text-white text-xs font-bold"
            >
              Open Leaderboard
            </Link>
            <Link
              to="/results"
              className="px-5 py-2.5 rounded-full bg-[#E45231] text-white text-xs font-bold"
            >
              View Results
            </Link>
          </div>
        </div>

        {/* Real festival data counters — never fabricated */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Affiliated Colleges', val: colleges.length, color: '#33359B' },
            { label: 'Official Programs', val: events.length, color: '#25A6CD' },
            { label: 'Registered Entries', val: registrations.length, color: '#E45231' },
            { label: 'Published Results', val: publishedCount, color: '#F4A629' },
          ].map((item) => (
            <div
              key={item.label}
              data-stat-card
              className="rounded-3xl bg-[#231F20] text-white p-6 space-y-2 shadow-lg"
            >
              <div className="text-xs text-slate-400 font-semibold">{item.label}</div>
              <div className="font-display text-4xl font-black" style={{ color: item.color }}>
                {item.val}
              </div>
            </div>
          ))}
        </div>

        {scoredTeams.length === 0 ? (
          <div className="rounded-3xl border-2 border-[#33359B]/15 bg-slate-50 p-8 text-center space-y-2">
            <Trophy className="w-8 h-8 mx-auto text-[#F4A629]" />
            <div className="text-base font-extrabold text-[#33359B]">Results Pending Declaration</div>
            <p className="text-xs text-slate-600 max-w-lg mx-auto">
              Real scores and standings will appear here automatically as judges submit marks and administrators publish
              official event results.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {scoredTeams.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl bg-[#231F20] text-white px-5 py-4 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <span className="font-display font-black text-[#F4A629]">#{c.rank}</span>
                  <span className="font-bold text-sm">{c.name}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {gatewayShort(collegeGateway(c))}
                  </span>
                </div>
                <span className="font-display font-black text-lg text-[#25A6CD]">{c.totalPoints} pts</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
