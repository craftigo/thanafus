import React, { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDownRight, Radio } from 'lucide-react'

gsap.registerPlugin(ScrollTrigger)

interface Props {
  intensity: number
  reducedMotion: boolean
}

export const Section01Hero: React.FC<Props> = ({ intensity, reducedMotion }) => {
  const sectionRef = useRef<HTMLElement>(null)
  const logoWrapRef = useRef<HTMLDivElement>(null)
  const titleMaskRef = useRef<HTMLHeadingElement>(null)
  const bgLayer1Ref = useRef<HTMLDivElement>(null)
  const bgLayer2Ref = useRef<HTMLDivElement>(null)
  const geoRef1 = useRef<SVGSVGElement>(null)
  const geoRef2 = useRef<SVGSVGElement>(null)

  useLayoutEffect(() => {
    if (reducedMotion || !sectionRef.current) return
    const ctx = gsap.context(() => {
      // Initial cinematic reveal
      gsap.from(logoWrapRef.current, {
        scale: 0.72,
        opacity: 0,
        duration: 1.1 / intensity,
        ease: 'power4.out',
      })
      gsap.from(titleMaskRef.current, {
        clipPath: 'inset(0 0 100% 0)',
        y: 40,
        duration: 1.0 / intensity,
        delay: 0.2,
        ease: 'power3.out',
      })

      // Scroll-controlled logo scaling + multi-layer parallax
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      })

      tl.to(logoWrapRef.current, { scale: 1 + 0.25 * intensity, y: -60 * intensity }, 0)
        .to(titleMaskRef.current, { y: -90 * intensity, opacity: 0.25 }, 0)
        .to(bgLayer1Ref.current, { y: -140 * intensity }, 0)
        .to(bgLayer2Ref.current, { y: 110 * intensity }, 0)
        .to(geoRef1.current, { rotation: 65 * intensity, y: -110 * intensity }, 0)
        .to(geoRef2.current, { rotation: -45 * intensity, y: 90 * intensity }, 0)
    }, sectionRef)

    return () => ctx.revert()
  }, [intensity, reducedMotion])

  return (
    <section
      id="sec-01"
      ref={sectionRef}
      className="relative min-h-[100svh] flex flex-col justify-between overflow-hidden bg-[#231F20] text-white px-4 sm:px-8 pt-12 pb-16"
    >
      {/* Multi-layer parallax backgrounds */}
      <div
        ref={bgLayer1Ref}
        className="pointer-events-none absolute -top-32 left-1/4 w-[32rem] h-[32rem] rounded-full bg-[#33359B]/45 blur-[130px]"
      />
      <div
        ref={bgLayer2Ref}
        className="pointer-events-none absolute bottom-0 right-1/5 w-[28rem] h-[28rem] rounded-full bg-[#E45231]/25 blur-[130px]"
      />

      {/* Floating geometric transparent SVG elements */}
      <svg
        ref={geoRef1}
        viewBox="0 0 120 120"
        className="pointer-events-none absolute top-20 right-10 w-24 h-24 opacity-30"
      >
        <polygon points="60,8 112,98 8,98" fill="none" stroke="#25A6CD" strokeWidth="3" />
      </svg>
      <svg
        ref={geoRef2}
        viewBox="0 0 120 120"
        className="pointer-events-none absolute bottom-24 left-8 w-28 h-28 opacity-25"
      >
        <rect x="18" y="18" width="84" height="84" rx="14" fill="none" stroke="#F4A629" strokeWidth="3" />
      </svg>

      <div className="relative z-10 max-w-[1320px] w-full mx-auto flex flex-wrap items-center justify-between gap-4 text-xs font-mono uppercase tracking-[0.22em]">
        <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/15 text-[#25A6CD]">
          <Radio className="w-3.5 h-3.5 text-[#E45231] animate-pulse" />
          CDIC Inter-Collegiate Fest 2026–27
        </span>
        <span className="text-[#F4A629] font-bold">Theme: Unlimited Data : 1G Support</span>
      </div>

      <div className="relative z-10 max-w-[1200px] w-full mx-auto my-auto py-12 flex flex-col items-center text-center gap-8">
        {/* Original festival logo — tight transparent PNG */}
        <div
          ref={logoWrapRef}
          className="rounded-2xl bg-white/95 px-6 py-4 sm:px-9 sm:py-5 shadow-[0_24px_70px_rgba(37,166,205,0.32)] border border-white/30"
        >
          <img
            src="/thanafus-logo.png"
            alt="TANAFUS 7.0 — Unlimited Data : 1G Support"
            className="h-24 sm:h-32 md:h-36 w-auto object-contain"
          />
        </div>

        <h1
          ref={titleMaskRef}
          className="font-heading text-3xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[1.08]"
        >
          TANAFUS 7.0 <span className="text-[#F4A629]">2026–27</span>
          <span className="block text-lg sm:text-2xl font-bold text-[#25A6CD] mt-2">
            Unlimited Data : <span className="text-[#E45231]">1G Support</span>
          </span>
        </h1>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/leaderboard"
            className="px-6 py-3 rounded-full bg-[#E45231] hover:bg-[#cc4526] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-lg transition"
          >
            Live Leaderboard <ArrowDownRight className="w-4 h-4" />
          </Link>
          <Link
            to="/events"
            className="px-6 py-3 rounded-full bg-[#33359B] hover:bg-[#282a82] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 border border-white/15 transition"
          >
            Explore 28 Programs
          </Link>
        </div>
      </div>

      <div className="relative z-10 max-w-[1320px] w-full mx-auto flex items-center justify-between text-[11px] text-slate-400 uppercase tracking-[0.2em]">
        <span>Jamia Darussalam Al Islamiyya, Nandi</span>
        <span className="text-[#F4A629]">Scroll to Experience ↓</span>
      </div>
    </section>
  )
}
