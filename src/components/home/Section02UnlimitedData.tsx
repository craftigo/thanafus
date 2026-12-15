import React, { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

interface Props {
  intensity: number
  reducedMotion: boolean
}

export const Section02UnlimitedData: React.FC<Props> = ({ intensity, reducedMotion }) => {
  const sectionRef = useRef<HTMLElement>(null)
  const artworkRef = useRef<HTMLDivElement>(null)
  const kineticRef = useRef<HTMLDivElement>(null)
  const waveRef = useRef<SVGPathElement>(null)

  useLayoutEffect(() => {
    if (reducedMotion || !sectionRef.current) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: '+=130%',
          pin: true,
          scrub: 0.7,
        },
      })

      tl.fromTo(
        artworkRef.current,
        { scale: 0.65, borderRadius: '48px', opacity: 0.5 },
        { scale: 1 + 0.08 * intensity, borderRadius: '20px', opacity: 1, ease: 'none' },
        0
      )
        .fromTo(
          kineticRef.current,
          { xPercent: 18 * intensity },
          { xPercent: -18 * intensity, ease: 'none' },
          0
        )
        .fromTo(
          waveRef.current,
          { strokeDashoffset: 600 },
          { strokeDashoffset: 0, ease: 'none' },
          0
        )
    }, sectionRef)

    return () => ctx.revert()
  }, [intensity, reducedMotion])

  return (
    <section
      id="sec-02"
      ref={sectionRef}
      className="relative min-h-screen flex flex-col justify-center overflow-hidden bg-[#33359B] text-white px-4 sm:px-8 py-16"
    >
      {/* Animated digital signal wave */}
      <svg
        viewBox="0 0 1200 220"
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 w-full opacity-30"
      >
        <path
          ref={waveRef}
          d="M0,110 Q150,20 300,110 T600,110 T900,110 T1200,110"
          fill="none"
          stroke="#25A6CD"
          strokeWidth="5"
          strokeDasharray="600"
        />
      </svg>

      {/* Data particle dots */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {[12, 26, 44, 61, 78, 90].map((left, i) => (
          <span
            key={left}
            className="absolute w-2.5 h-2.5 rounded-full animate-pulse"
            style={{
              left: `${left}%`,
              top: `${20 + (i % 3) * 25}%`,
              backgroundColor: i % 2 === 0 ? '#F4A629' : '#25A6CD',
            }}
          />
        ))}
      </div>

      <div className="relative z-10 max-w-[1280px] mx-auto w-full space-y-8">
        <div className="flex items-center justify-between text-xs font-mono uppercase tracking-[0.25em]">
          <span className="text-[#F4A629] font-bold">02 — Unlimited Data</span>
          <span className="text-[#25A6CD]">Pinned Storytelling</span>
        </div>

        {/* Scroll-scrubbed artwork expansion */}
        <div
          ref={artworkRef}
          className="rounded-3xl bg-[#231F20]/90 border border-white/15 p-8 sm:p-14 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-heading text-3xl sm:text-5xl font-black leading-tight">
              No Bandwidth Cap on <span className="text-[#25A6CD]">Talent</span> &amp;{' '}
              <span className="text-[#F4A623]">Scholarship</span>.
            </h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
              Across 40 affiliated Hifz &amp; Dawa campuses and 28 official programs, ideas stream without throttling —
              uniting sacred memory, eloquence, and creative arts.
            </p>
          </div>
          <div className="lg:col-span-5 grid grid-cols-3 gap-3 text-center">
            {[
              { code: '∞', label: 'Creativity', clr: '#25A6CD' },
              { code: '40', label: 'Colleges', clr: '#F4A629' },
              { code: '28', label: 'Events', clr: '#E45231' },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl bg-white/5 border border-white/10 p-4">
                <div className="text-3xl sm:text-4xl font-black" style={{ color: item.clr }}>
                  {item.code}
                </div>
                <div className="text-[11px] uppercase tracking-wider text-slate-300 mt-1">{item.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Large kinetic typography */}
        <div
          ref={kineticRef}
          className="font-heading text-4xl sm:text-7xl font-black uppercase tracking-tighter text-white/15 whitespace-nowrap select-none"
        >
          UNLIMITED DATA • ZERO LATENCY • TANAFUS 7.0 •
        </div>
      </div>
    </section>
  )
}
