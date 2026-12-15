import React, { useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Check, Pencil } from 'lucide-react'

gsap.registerPlugin(ScrollTrigger)

const DEFAULT_THEME_COPY =
  '1G Support represents first-generation groundedness, direct human mentorship, and reliable campus connectivity — ensuring every student and institution receives clear guidance from registration to the Grand Finale.'

interface Props {
  intensity: number
  reducedMotion: boolean
}

export const Section04OneGSupport: React.FC<Props> = ({ intensity, reducedMotion }) => {
  const sectionRef = useRef<HTMLElement>(null)
  const orbitRef = useRef<SVGGElement>(null)
  const linesRef = useRef<SVGGElement>(null)
  const nodesRef = useRef<SVGGElement>(null)

  const [editing, setEditing] = useState(false)
  const [themeCopy, setThemeCopy] = useState<string>(() => {
    try {
      return localStorage.getItem('thanafus-1g-theme-copy') || DEFAULT_THEME_COPY
    } catch {
      return DEFAULT_THEME_COPY
    }
  })

  useLayoutEffect(() => {
    if (reducedMotion || !sectionRef.current) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 75%',
          end: 'bottom 30%',
          scrub: 0.6,
        },
      })

      tl.to(orbitRef.current, { rotation: 120 * intensity, transformOrigin: '160px 160px', ease: 'none' }, 0)
        .fromTo(
          linesRef.current?.querySelectorAll('line') ?? [],
          { strokeDashoffset: 160 },
          { strokeDashoffset: 0, stagger: 0.1, ease: 'none' },
          0
        )
        .fromTo(
          nodesRef.current?.querySelectorAll('circle') ?? [],
          { scale: 0, transformOrigin: '50% 50%' },
          { scale: 1, stagger: 0.12, ease: 'back.out(1.7)' },
          0
        )
    }, sectionRef)

    return () => ctx.revert()
  }, [intensity, reducedMotion])

  const saveCopy = () => {
    try {
      localStorage.setItem('thanafus-1g-theme-copy', themeCopy)
    } catch {}
    setEditing(false)
  }

  return (
    <section
      id="sec-04"
      ref={sectionRef}
      className="relative overflow-hidden bg-[#231F20] text-white px-4 sm:px-8 py-24 sm:py-32"
    >
      <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-5">
          <span className="text-xs font-mono font-bold uppercase tracking-[0.25em] text-[#F4A629]">
            04 — 1G Support
          </span>
          <h2 className="font-heading text-3xl sm:text-5xl font-black leading-tight">
            Human Guidance. <span className="text-[#E45231]">Connected</span>{' '}
            <span className="text-[#25A6CD]">Campuses</span>.
          </h2>

          {editing ? (
            <div className="space-y-3">
              <textarea
                rows={4}
                value={themeCopy}
                onChange={(e) => setThemeCopy(e.target.value)}
                className="w-full rounded-2xl bg-white/10 border border-[#25A6CD] p-4 text-sm text-white outline-none"
              />
              <button
                type="button"
                onClick={saveCopy}
                className="px-4 py-2 rounded-xl bg-[#25A6CD] text-[#231F20] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Save Official Explanation
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-base text-slate-200 leading-relaxed">{themeCopy}</p>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3 h-3 text-[#F4A629]" /> Edit Official Theme Explanation
              </button>
            </div>
          )}
        </div>

        {/* Right: Animated SVG Orbital Network */}
        <div className="lg:col-span-6 flex justify-center">
          <svg viewBox="0 0 320 320" className="w-full max-w-sm">
            <g ref={orbitRef}>
              <circle cx="160" cy="160" r="118" fill="none" stroke="#33359B" strokeWidth="2" strokeDasharray="8 6" />
              <circle cx="160" cy="160" r="74" fill="none" stroke="#25A6CD" strokeWidth="1.5" strokeDasharray="4 6" />
            </g>
            <g ref={linesRef}>
              <line x1="160" y1="160" x2="160" y2="42" stroke="#E45231" strokeWidth="2.5" strokeDasharray="160" />
              <line x1="160" y1="160" x2="264" y2="215" stroke="#25A6CD" strokeWidth="2.5" strokeDasharray="160" />
              <line x1="160" y1="160" x2="56" y2="215" stroke="#F4A629" strokeWidth="2.5" strokeDasharray="160" />
            </g>
            <g ref={nodesRef}>
              <circle cx="160" cy="160" r="24" fill="#33359B" stroke="#FFFFFF" strokeWidth="3" />
              <circle cx="160" cy="42" r="14" fill="#E45231" />
              <circle cx="264" cy="215" r="14" fill="#25A6CD" />
              <circle cx="56" cy="215" r="14" fill="#F4A629" />
            </g>
            <text x="160" y="165" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="900">
              1G
            </text>
          </svg>
        </div>
      </div>
    </section>
  )
}
