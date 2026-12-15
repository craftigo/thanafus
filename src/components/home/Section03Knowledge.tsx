import React, { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

interface Props {
  intensity: number
  reducedMotion: boolean
}

export const Section03Knowledge: React.FC<Props> = ({ intensity, reducedMotion }) => {
  const sectionRef = useRef<HTMLElement>(null)
  const leftColRef = useRef<HTMLDivElement>(null)
  const rightColRef = useRef<HTMLDivElement>(null)
  const leftPageRef = useRef<SVGPathElement>(null)
  const rightPageRef = useRef<SVGPathElement>(null)
  const starRef = useRef<SVGPolygonElement>(null)

  useLayoutEffect(() => {
    if (reducedMotion || !sectionRef.current) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 75%',
          end: 'bottom 25%',
          scrub: 0.6,
        },
      })

      // Opposing split-screen movement + book opening
      tl.fromTo(leftColRef.current, { y: 60 * intensity }, { y: -40 * intensity, ease: 'none' }, 0)
        .fromTo(rightColRef.current, { y: -60 * intensity }, { y: 40 * intensity, ease: 'none' }, 0)
        .fromTo(leftPageRef.current, { scaleX: 0.35, transformOrigin: '100% 50%' }, { scaleX: 1, ease: 'none' }, 0)
        .fromTo(rightPageRef.current, { scaleX: 0.35, transformOrigin: '0% 50%' }, { scaleX: 1, ease: 'none' }, 0)
        .fromTo(starRef.current, { y: 20, scale: 0.6, rotate: -30, transformOrigin: '50% 50%' }, { y: -12, scale: 1.1, rotate: 0, ease: 'none' }, 0)
    }, sectionRef)

    return () => ctx.revert()
  }, [intensity, reducedMotion])

  return (
    <section
      id="sec-03"
      ref={sectionRef}
      className="relative overflow-hidden bg-white text-[#231F20] px-4 sm:px-8 py-24 sm:py-32"
    >
      <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Left: Custom Open-Book Illustration with Scroll-Controlled Opening */}
        <div ref={leftColRef} className="lg:col-span-6 flex justify-center">
          <div className="relative rounded-3xl bg-[#231F20] p-8 sm:p-12 shadow-[0_30px_70px_rgba(35,31,32,0.2)] w-full max-w-lg">
            <svg viewBox="0 0 320 220" className="w-full h-auto">
              {/* 4-point Knowledge Star */}
              <polygon
                ref={starRef}
                points="160,18 171,44 198,55 171,66 160,92 149,66 122,55 149,44"
                fill="#F4A629"
              />
              {/* Left open page */}
              <path
                ref={leftPageRef}
                d="M160,115 C120,96 72,96 36,112 L36,188 C74,174 120,174 160,192 Z"
                fill="#25A6CD"
              />
              {/* Right open page */}
              <path
                ref={rightPageRef}
                d="M160,115 C200,96 248,96 284,112 L284,188 C246,174 200,174 160,192 Z"
                fill="#25A6CD"
              />
              <line x1="160" y1="115" x2="160" y2="192" stroke="#FFFFFF" strokeWidth="3" />
            </svg>
            <p className="text-center text-xs font-mono uppercase tracking-[0.22em] text-[#F4A629] mt-2">
              Open Book &amp; Ilm Emblem
            </p>
          </div>
        </div>

        {/* Right: Opposing Text Movement */}
        <div ref={rightColRef} className="lg:col-span-6 space-y-5">
          <span className="text-xs font-mono font-bold uppercase tracking-[0.25em] text-[#E45231]">
            03 — Knowledge
          </span>
          <h2 className="font-heading text-3xl sm:text-5xl font-black text-[#33359B] leading-tight">
            Where Sacred Memory Meets Living Expression.
          </h2>
          <p className="text-base text-[#231F20]/80 leading-relaxed">
            Rooted in the open-book mark of the TANAFUS 7.0 emblem, every competition — from Qiraath and 30-Juz Hifz
            to Rasmul Quran and Malayalam Oratory — turns deep study into luminous stagecraft.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="rounded-2xl border-2 border-[#33359B]/20 p-4">
              <div className="text-2xl font-black text-[#33359B]">Junior &amp; Senior</div>
              <div className="text-xs text-[#231F20]/70 mt-1">Under-12 &amp; Under-15 Hifz Categories</div>
            </div>
            <div className="rounded-2xl border-2 border-[#E45231]/25 p-4">
              <div className="text-2xl font-black text-[#E45231]">3 Gateways</div>
              <div className="text-xs text-[#231F20]/70 mt-1">Azhiyur • Athinhal • Alakkode</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
