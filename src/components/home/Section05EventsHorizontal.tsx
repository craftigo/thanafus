import React, { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowUpRight } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'

gsap.registerPlugin(ScrollTrigger)

interface Props {
  intensity: number
  reducedMotion: boolean
}

export const Section05EventsHorizontal: React.FC<Props> = ({ intensity, reducedMotion }) => {
  const sectionRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const events = useFestStore((s) => s.events)

  const featured = events.slice(0, 10)
  const cardColors = ['#33359B', '#E45231', '#25A6CD', '#F4A629', '#231F20']

  useLayoutEffect(() => {
    if (reducedMotion || !sectionRef.current || !trackRef.current) return
    const ctx = gsap.context(() => {
      const track = trackRef.current!
      const totalScroll = Math.max(300, track.scrollWidth - window.innerWidth + 120)

      gsap.to(track, {
        x: -totalScroll,
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: () => `+=${totalScroll / Math.max(0.5, intensity)}`,
          pin: true,
          scrub: 0.7,
          invalidateOnRefresh: true,
        },
      })
    }, sectionRef)

    return () => ctx.revert()
  }, [intensity, reducedMotion, featured.length])

  return (
    <section
      id="sec-05"
      ref={sectionRef}
      className="relative min-h-screen flex flex-col justify-center overflow-hidden bg-white text-[#231F20] py-16"
    >
      <div className="max-w-[1320px] w-full mx-auto px-4 sm:px-8 mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-[0.25em] text-[#E45231]">
            05 — Events ({events.length} Official Programs)
          </span>
          <h2 className="font-heading text-3xl sm:text-5xl font-black text-[#33359B] mt-1">
            Horizontal Stage Showcase
          </h2>
        </div>
        <Link
          to="/events"
          className="px-5 py-2.5 rounded-full bg-[#231F20] text-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          View All {events.length} Programs <ArrowUpRight className="w-3.5 h-3.5 text-[#F4A629]" />
        </Link>
      </div>

      <div ref={trackRef} className="flex gap-6 px-6 sm:px-12 w-max will-change-transform">
        {featured.map((ev, idx) => {
          const accent = cardColors[idx % cardColors.length]
          return (
            <Link
              key={ev.id}
              to={`/events/${ev.id}`}
              className="group w-[300px] sm:w-[350px] shrink-0 rounded-3xl bg-[#231F20] text-white p-6 flex flex-col justify-between gap-6 border border-black/10 shadow-2xl hover:-translate-y-2 transition-transform"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span
                    className="px-3 py-1 rounded-full text-[11px] font-black text-white"
                    style={{ backgroundColor: accent }}
                  >
                    {ev.code}
                  </span>
                  <span className="text-[11px] font-mono uppercase text-[#25A6CD]">
                    {ev.ageCategories.join(' / ')}
                  </span>
                </div>
                <h3 className="font-heading text-xl font-extrabold leading-snug group-hover:text-[#F4A629] transition-colors">
                  {ev.title}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">{ev.rules[0] || 'Official CDIC Rules apply.'}</p>
              </div>

              <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
                <span>
                  {ev.stageType === 'stage' ? 'Stage' : 'Off-Stage'} • {ev.participationType}
                </span>
                <span className="font-bold text-[#F4A629]">{ev.timeSlot}</span>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
