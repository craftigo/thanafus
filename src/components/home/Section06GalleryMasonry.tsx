import React, { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useFestStore } from '@/store/useFestStore'

gsap.registerPlugin(ScrollTrigger)

interface Props {
  intensity: number
  reducedMotion: boolean
}

export const Section06GalleryMasonry: React.FC<Props> = ({ intensity, reducedMotion }) => {
  const sectionRef = useRef<HTMLElement>(null)
  const col1Ref = useRef<HTMLDivElement>(null)
  const col2Ref = useRef<HTMLDivElement>(null)
  const albums = useFestStore((s) => s.albums)

  useLayoutEffect(() => {
    if (reducedMotion || !sectionRef.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        col1Ref.current,
        { y: 40 * intensity },
        {
          y: -45 * intensity,
          ease: 'none',
          scrollTrigger: { trigger: sectionRef.current, start: 'top bottom', end: 'bottom top', scrub: true },
        }
      )
      gsap.fromTo(
        col2Ref.current,
        { y: -30 * intensity },
        {
          y: 50 * intensity,
          ease: 'none',
          scrollTrigger: { trigger: sectionRef.current, start: 'top bottom', end: 'bottom top', scrub: true },
        }
      )
      gsap.fromTo(
        sectionRef.current?.querySelectorAll('[data-gallery-card]') ?? [],
        { clipPath: 'inset(18% 0 18% 0)', opacity: 0.4 },
        {
          clipPath: 'inset(0% 0 0% 0)',
          opacity: 1,
          stagger: 0.12,
          scrollTrigger: { trigger: sectionRef.current, start: 'top 75%', end: 'center center', scrub: 0.5 },
        }
      )
    }, sectionRef)

    return () => ctx.revert()
  }, [intensity, reducedMotion])

  return (
    <section
      id="sec-06"
      ref={sectionRef}
      className="relative overflow-hidden bg-[#231F20] text-white px-4 sm:px-8 py-24 sm:py-32"
    >
      <div className="max-w-[1280px] mx-auto space-y-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-[0.25em] text-[#25A6CD]">
              06 — Festival Gallery
            </span>
            <h2 className="font-heading text-3xl sm:text-5xl font-black mt-1">
              Masonry Archives &amp; Moments
            </h2>
          </div>
          <Link to="/gallery" className="text-xs font-bold text-[#F4A629] hover:underline">
            Open Full Gallery ({albums.length} Albums) →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Column 1 */}
          <div ref={col1Ref} className="space-y-6">
            <div
              data-gallery-card
              className="rounded-3xl overflow-hidden border border-white/10 bg-[#33359B]/20 shadow-xl"
            >
              <img
                src="/thanafus-banner.jpg"
                alt="TANAFUS 7.0 Official Identity Banner"
                loading="lazy"
                className="w-full h-64 object-cover"
              />
              <div className="p-4 text-xs flex justify-between">
                <span className="font-bold">Official Identity Banner</span>
                <span className="text-[#25A6CD]">Official Asset</span>
              </div>
            </div>

            <div
              data-gallery-card
              className="rounded-3xl border border-dashed border-white/20 bg-white/[0.03] p-8 text-center space-y-2"
            >
              <div className="text-xs font-mono uppercase text-[#F4A629]">Placeholder — Gateway 1</div>
              <div className="text-sm font-bold">Azhiyur Pre-Finale Stage Photography</div>
              <p className="text-xs text-slate-400">Official photos will appear here once uploaded by Media Team.</p>
            </div>
          </div>

          {/* Column 2 (different parallax speed) */}
          <div ref={col2Ref} className="space-y-6 md:mt-12">
            <div
              data-gallery-card
              className="rounded-3xl overflow-hidden border border-white/10 bg-white p-6 shadow-xl"
            >
              <img
                src="/thanafus-logo.png"
                alt="TANAFUS 7.0 Official Emblem"
                loading="lazy"
                className="w-full h-44 object-contain"
              />
              <div className="pt-4 text-xs text-[#231F20] flex justify-between border-t border-slate-200 mt-4">
                <span className="font-bold">TANAFUS 7.0 Emblem</span>
                <span className="text-[#E45231] font-bold">2026–27</span>
              </div>
            </div>

            <div
              data-gallery-card
              className="rounded-3xl border border-dashed border-white/20 bg-white/[0.03] p-8 text-center space-y-2"
            >
              <div className="text-xs font-mono uppercase text-[#25A6CD]">Placeholder — Gateways 2 &amp; 3</div>
              <div className="text-sm font-bold">Athinhal &amp; Alakkode Stage Highlights</div>
              <p className="text-xs text-slate-400">Upload live event photos via Media Dashboard.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
